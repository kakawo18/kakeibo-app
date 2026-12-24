'use client';

/**
 * まるごとバックアップ（JSON）の書き出しと、そこから戻す処理
 *
 * 形式と復元の規則は data/backup.ts。CSV は取引だけなので、設定・定期取引も戻せる
 * こちらを主なバックアップにする（基本仕様書 15章 #5）。
 */
import { useState } from 'react';
import { Button, FileInput, Group, List, Stack, Text } from '@mantine/core';
import { useNetwork } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { Section } from '@/components/ui/Section';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useRecurringTransactions } from '@/contexts/RecurringTransactionsContext';
import {
  BackupParseError,
  MAX_BACKUP_FILE_BYTES,
  RestorePlan,
  backupFileName,
  buildBackup,
  parseBackup,
  planRestore,
} from '@/data/backup';
import { ImportWriteError, importIdFromText } from '@/data/transactionImport';
import { downloadFile } from '@/data/csvUtils';
import { formatYen } from '@/utils/money';

interface BackupSectionProps {
  /** 過去の取引までそろったか（書き出しと重複の判定に全期間が要る） */
  historyReady: boolean;
  historyComplete: boolean;
  onDone: () => void;
}

interface PendingRestore {
  plan: RestorePlan;
  exportedAt: Date;
  importId: string;
}

/** 「取引を3件足す（1,002件はすでにある）」。足すものが無ければその旨、ファイルに1件も無ければ null */
const addingText = (label: string, adding: number, skipped: number): string | null => {
  if (adding > 0) {
    return `${label}を${adding.toLocaleString()}件足す${skipped > 0 ? `（${skipped.toLocaleString()}件はすでにある）` : ''}`;
  }
  return skipped > 0 ? `${label}は${skipped.toLocaleString()}件ともすでにあるので足さない` : null;
};

export const BackupSection: React.FC<BackupSectionProps> = ({ historyReady, historyComplete, onDone }) => {
  const { transactions, addTransactions } = useTransactions();
  const { settings, updateSettings } = useSettings();
  const { recurringTransactions, restoreRecurringTransactions } = useRecurringTransactions();
  const { online } = useNetwork();
  const [file, setFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [pending, setPending] = useState<PendingRestore | null>(null);

  // 全期間がそろっていないと、書き出しが欠け、復元では今ある取引を見落として重複させる
  const canUseAllData = historyReady && historyComplete;

  const handleExport = () => {
    const backup = buildBackup(settings, recurringTransactions, transactions);
    downloadFile(JSON.stringify(backup), backupFileName(), 'application/json');
    notifications.show({
      title: 'バックアップを書き出しました',
      message: `取引${transactions.length.toLocaleString()}件、定期取引${recurringTransactions.length}件、設定を保存しました`,
      color: 'green',
    });
  };

  /** 選んだファイルの中身を確かめ、何を戻すかを見せる（まだ何も書かない） */
  const handleSelect = async (file: File | null) => {
    setFile(file);
    setPending(null);
    if (!file) return;
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      notifications.show({
        title: '読み込めません',
        message: `ファイルが大きすぎます（上限 ${MAX_BACKUP_FILE_BYTES / 1024 / 1024}MB）`,
        color: 'red',
      });
      return;
    }
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      setPending({
        plan: planRestore(backup, { recurringTransactions, transactions }),
        exportedAt: backup.exportedAt,
        // 同じファイルの取引は同じ ID で書くので、途中で失敗して復元し直しても重複しない（#103）
        importId: await importIdFromText(text),
      });
    } catch (error) {
      notifications.show({
        title: '読み込めません',
        message: error instanceof BackupParseError ? error.message : 'ファイルの読み込みに失敗しました',
        color: 'red',
      });
    }
  };

  const cancelRestore = () => {
    setFile(null);
    setPending(null);
  };

  const handleRestore = async () => {
    if (!pending) return;
    const { plan, importId } = pending;
    setRestoring(true);
    try {
      if (plan.settings) await updateSettings(plan.settings);
      await restoreRecurringTransactions(plan.recurringToRestore);
      const added = await addTransactions(plan.transactionsToAdd, { importId: `backup-${importId}` });
      notifications.show({
        title: 'バックアップから戻しました',
        message: `取引${added.toLocaleString()}件、定期取引${plan.recurringToRestore.length}件を戻しました${
          plan.settings ? '。設定をバックアップの内容にしました' : ''
        }`,
        color: 'green',
      });
      setPending(null);
      setFile(null);
      onDone();
    } catch (error) {
      console.error('Error restoring backup:', error instanceof Error ? error.name : 'unknown');
      notifications.show({
        title: '途中で止まりました',
        message:
          error instanceof ImportWriteError
            ? `取引${error.total.toLocaleString()}件のうち${error.written.toLocaleString()}件を保存したところで失敗しました。同じファイルをもう一度選ぶと、保存済みの分は重複せずに残りを戻します。`
            : '保存に失敗しました。通信を確かめて、同じファイルをもう一度選んでください（重複はしません）。',
        color: 'red',
        autoClose: false,
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Section
      title="バックアップ"
      help="取引、定期取引、設定を1つのファイルに保存します。端末やアカウントを移るときや、間違って消したときに、そこから戻せます。"
    >
      <Stack gap="md">
        {/* 戻す内容を確かめているあいだは、主のボタンを「この内容で戻す」だけにする */}
        <Button variant={pending ? 'default' : 'filled'} h={44} onClick={handleExport} loading={!historyReady} disabled={historyReady && !historyComplete}>
          バックアップを書き出す
        </Button>

        <FileInput
          label="バックアップから戻す"
          placeholder="ファイルを選ぶ"
          accept=".json,application/json"
          value={file}
          onChange={(next) => void handleSelect(next)}
          disabled={!canUseAllData || !online || restoring}
          clearable={!restoring}
        />
        {!online && (
          <Text fz={13} c="dimmed">オフラインのあいだは、書き出しも戻すこともできません。</Text>
        )}

        {pending && (
          <div role="status">
            <Text fz={14} mb={8}>
              {dayjs(pending.exportedAt).format('YYYY年M月D日 H:mm')} のバックアップから、次のように戻します。
            </Text>
            <List fz={14} spacing={6}>
              {pending.plan.settings && (
                <List.Item>
                  設定をこの時点に戻す（カテゴリ{pending.plan.settings.categories?.length ?? 0}件、支払方法
                  {pending.plan.settings.paymentMethods?.length ?? 0}件、月間予算{' '}
                  {formatYen(pending.plan.settings.monthlyBudget ?? 0)}）
                </List.Item>
              )}
              {[
                addingText('定期取引', pending.plan.recurringToRestore.length, pending.plan.recurringSkipped),
                addingText('取引', pending.plan.transactionsToAdd.length, pending.plan.transactionsSkipped),
              ].map((text) => text && <List.Item key={text}>{text}</List.Item>)}
            </List>
            {pending.plan.settings && (
              <Text fz={14} fw={600} mt={8}>
                今のカテゴリ、支払方法、予算は上書きされます。今ある取引は消えません。
              </Text>
            )}
            <Group mt="md" gap="xs">
              <Button h={44} onClick={handleRestore} loading={restoring}>この内容で戻す</Button>
              <Button variant="subtle" h={44} onClick={cancelRestore} disabled={restoring}>やめる</Button>
            </Group>
          </div>
        )}
      </Stack>
    </Section>
  );
};
