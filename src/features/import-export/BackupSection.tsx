'use client';

/**
 * まるごとバックアップ（JSON）の書き出しと復元
 *
 * 形式と復元の規則は data/backup.ts。CSV は取引だけなので、設定・定期取引も戻せる
 * こちらを主なバックアップにする（基本仕様書 15章 #5）。
 */
import { useState } from 'react';
import { Alert, Button, FileInput, Group, List, Stack, Text } from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { useNetwork } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDatabaseExport, IconDatabaseImport, IconFileText } from '@/components/icons';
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

export const BackupSection: React.FC<BackupSectionProps> = ({ historyReady, historyComplete, onDone }) => {
  const { transactions, addTransactions } = useTransactions();
  const { settings, updateSettings } = useSettings();
  const { recurringTransactions, restoreRecurringTransactions } = useRecurringTransactions();
  const { online } = useNetwork();
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pending, setPending] = useState<PendingRestore | null>(null);

  // 全期間がそろっていないと、書き出しが欠け、復元では今ある取引を見落として重複させる
  const canUseAllData = historyReady && historyComplete;

  const handleExport = () => {
    const backup = buildBackup(settings, recurringTransactions, transactions);
    downloadFile(JSON.stringify(backup), backupFileName(), 'application/json');
    notifications.show({
      title: 'バックアップを書き出しました',
      message: `取引${transactions.length.toLocaleString()}件・定期取引${recurringTransactions.length}件と設定を保存しました`,
      color: 'green',
    });
  };

  const handleRead = async () => {
    if (!file) return;
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      notifications.show({
        title: '読み込めません',
        message: `ファイルが大きすぎます（上限 ${MAX_BACKUP_FILE_BYTES / 1024 / 1024}MB）`,
        color: 'red',
      });
      return;
    }
    setReading(true);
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
    } finally {
      setReading(false);
    }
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
        title: '復元しました',
        message: `取引${added.toLocaleString()}件・定期取引${plan.recurringToRestore.length}件を戻しました${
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
        title: '復元が途中で止まりました',
        message:
          error instanceof ImportWriteError
            ? `取引${error.total.toLocaleString()}件のうち${error.written.toLocaleString()}件を保存したところで失敗しました。同じファイルでもう一度復元すると、保存済みの分は重複せずに残りを戻します。`
            : '保存に失敗しました。通信を確かめて、同じファイルでもう一度復元してください（重複はしません）。',
        color: 'red',
        autoClose: false,
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div>
      <Text size="lg" fw={600} mb="sm">まるごとバックアップ</Text>
      <Text size="sm" c="dimmed" mb="md">
        取引・定期取引・設定（カテゴリ・支払方法・予算）を1つのファイルに保存し、そこから戻せます。
        月に1回ほど書き出しておくと安心です。
      </Text>

      <Button
        leftSection={<IconDatabaseExport size={16} />}
        onClick={handleExport}
        loading={!historyReady}
        disabled={historyReady && !historyComplete}
        mb="xs"
      >
        バックアップを書き出す
      </Button>
      {historyReady && !historyComplete && (
        <Text size="xs" c="dimmed" mb="xs">
          オフラインのため、全期間がそろうまで書き出し・復元はできません
        </Text>
      )}

      <FileInput
        label="バックアップから戻す"
        placeholder="kakeibo-backup-….json を選択"
        accept=".json,application/json"
        value={file}
        onChange={setFile}
        leftSection={<IconFileText size={16} />}
        mt="md"
        mb="sm"
      />
      <Group justify="flex-end">
        <Button
          variant="light"
          leftSection={<IconDatabaseImport size={16} />}
          onClick={handleRead}
          disabled={!file || !canUseAllData || !online}
          loading={reading}
        >
          内容を確かめる
        </Button>
      </Group>
      {!online && (
        <Text size="xs" c="dimmed" ta="right" mt={4}>
          復元は通信できるときに行えます
        </Text>
      )}

      <AppModal
        opened={pending !== null}
        onClose={() => !restoring && setPending(null)}
        title="バックアップから戻す"
        size="md"
      >
        {pending && (
          <Stack>
            <Text size="sm">
              {pending.exportedAt.toLocaleString('ja-JP')} に書き出したバックアップです。次のように戻します。
            </Text>
            <List size="sm" spacing={6}>
              <List.Item>
                {pending.plan.settings
                  ? `設定（カテゴリ${pending.plan.settings.categories?.length ?? 0}件・支払方法${
                      pending.plan.settings.paymentMethods?.length ?? 0
                    }件・月間予算 ${formatYen(pending.plan.settings.monthlyBudget ?? 0)}）をバックアップの内容で上書きする`
                  : '設定はバックアップに無いので変えない'}
              </List.Item>
              <List.Item>
                定期取引を{pending.plan.recurringToRestore.length}件戻す
                {pending.plan.recurringSkipped > 0 && `（${pending.plan.recurringSkipped}件はすでにあるので飛ばす）`}
              </List.Item>
              <List.Item>
                取引を{pending.plan.transactionsToAdd.length.toLocaleString()}件足す
                {pending.plan.transactionsSkipped > 0 &&
                  `（今ある取引と同じ内容の${pending.plan.transactionsSkipped.toLocaleString()}件は飛ばす）`}
              </List.Item>
            </List>
            {pending.plan.settings && (
              <Alert color="yellow">
                <Text size="sm">
                  書き出した後に変えたカテゴリ・支払方法・予算は、バックアップの時点に戻ります。
                  取引と定期取引は消さずに足すだけです。
                </Text>
              </Alert>
            )}
            <Group justify="flex-end" className="modal-actions">
              <Button variant="default" onClick={() => setPending(null)} disabled={restoring}>
                やめる
              </Button>
              <Button onClick={handleRestore} loading={restoring}>
                戻す
              </Button>
            </Group>
          </Stack>
        )}
      </AppModal>
    </div>
  );
};
