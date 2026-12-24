'use client';

import { useMemo, useState } from 'react';
import { Button, FileInput, Stack, Text } from '@mantine/core';
import { Section } from '@/components/ui/Section';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import {
  exportToCSV,
  parseCSV,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from '@/data/csvUtils';
import { notifications } from '@mantine/notifications';
import { ImportWriteError, importIdFromText } from '@/data/transactionImport';
import { namesOf } from '@/domain/categorySettings';

interface CsvSectionProps {
  historyReady: boolean;
  historyComplete: boolean;
  onDone: () => void;
}

/** 取引だけの CSV の書き出しと読み込み */
export const CsvSection = ({ historyReady, historyComplete, onDone }: CsvSectionProps) => {
  const { transactions, addTransactions } = useTransactions();
  const { rules, settings } = useSettings();
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  // 設定に登録済みのカテゴリ/サブカテゴリ名（未登録カテゴリの警告用）
  const knownCategories = useMemo(() => {
    const names = new Set<string>();
    for (const category of settings?.categories ?? []) {
      // 改名前の名前も登録済みとして扱う（旧名のまま書き出した CSV を戻すときに警告しない。#97）
      namesOf(category).forEach((name) => names.add(name));
      for (const sub of category.subcategories) namesOf(sub).forEach((name) => names.add(name));
    }
    return names;
  }, [settings]);

  const handleExport = () => {
    exportToCSV(transactions);
    notifications.show(
      historyComplete
        ? { message: `取引${transactions.length.toLocaleString()}件を CSV に書き出しました`, color: 'green' }
        : {
            // サーバーに確かめられず、端末に保存済みの分だけを書き出したとき。全件そろっている保証が無い
            title: '一部だけの可能性があります',
            message: '通信できないため、この端末に保存されている分だけを書き出しました。通信できる状態で書き出し直すと全件になります',
            color: 'yellow',
          }
    );
  };

  const handleImport = async () => {
    if (!importFile) return;

    // 巨大なファイルを読み込む前に弾く（読み込み自体でブラウザが固まるため）
    if (importFile.size > MAX_IMPORT_FILE_BYTES) {
      notifications.show({
        title: '読み込めません',
        message: `ファイルが大きすぎます（上限 ${Math.floor(MAX_IMPORT_FILE_BYTES / 1024 / 1024)}MB）`,
        color: 'red',
      });
      return;
    }

    setImporting(true);
    try {
      const text = await importFile.text();
      const result = parseCSV(text, rules, { knownCategories });
      // 同じファイルは同じ ID で書くので、取り込み直しても重複しない（#103）
      const importId = await importIdFromText(text);

      if (result.transactions.length === 0) {
        notifications.show({
          title: '読み込めません',
          message: '取引として読める行がありませんでした',
          color: 'red',
        });
        return;
      }

      const importedCount = await addTransactions(result.transactions, { importId });

      // 結果の内訳（スキップ・打ち切り・未登録カテゴリ）を伝える
      const notes: string[] = [];
      if (result.skippedRows.length > 0) {
        const reasons = new Map<string, number>();
        result.skippedRows.forEach(({ reason }) =>
          reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
        );
        const breakdown = Array.from(reasons.entries())
          .map(([reason, count]) => `${reason}: ${count}件`)
          .join('、');
        notes.push(`${result.skippedRows.length}件は読めずに飛ばしました（${breakdown}）`);
      }
      if (result.truncated) {
        notes.push(`上限の${MAX_IMPORT_ROWS}行までを取り込みました`);
      }
      if (result.unknownCategories.length > 0) {
        notes.push(`設定に無いカテゴリ: ${result.unknownCategories.join('、')}`);
      }

      notifications.show({
        title: 'CSV を読み込みました',
        message: [`取引${importedCount.toLocaleString()}件を足しました`, ...notes].join('\n'),
        color: notes.length > 0 ? 'yellow' : 'green',
        autoClose: notes.length > 0 ? 10000 : undefined,
      });

      setImportFile(null);
      onDone();
    } catch (error) {
      console.error('Error importing CSV:', error);
      // 保存の途中で失敗した場合は、どこまで保存できたかと、取り込み直してよいことを伝える
      notifications.show(
        error instanceof ImportWriteError
          ? {
              title: '途中で止まりました',
              message: `${error.total}件のうち${error.written}件を保存したところで失敗しました。同じファイルをもう一度読み込むと、保存済みの分は重複せずに残りを保存します。`,
              color: 'red',
              autoClose: false,
            }
          : {
              title: '読み込めません',
              message: 'ファイルの読み込みに失敗しました',
              color: 'red',
            }
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <Section
      title="CSV"
      help={
        <>
          <Text fz={13} lh={1.7} mb={8}>
            取引だけを表計算ソフトなどで使える形で書き出します。設定と定期取引は入りません。
          </Text>
          <Text fz={13} lh={1.7}>
            {`読み込めるのは「日付, 種別, カテゴリ, サブカテゴリ, 金額, メモ, 支払方法」の順に並んだ CSV です（${
              MAX_IMPORT_FILE_BYTES / 1024 / 1024
            }MB、${MAX_IMPORT_ROWS.toLocaleString()}行まで）。同じファイルを2回読み込んでも、取引は重複しません。`}
          </Text>
        </>
      }
    >
      <Stack gap="md">
        <Button variant="default" h={44} onClick={handleExport} loading={!historyReady} disabled={historyReady && transactions.length === 0}>
          CSV を書き出す
        </Button>
        <FileInput
          label="CSV を読み込む"
          placeholder="ファイルを選ぶ"
          accept=".csv"
          value={importFile}
          onChange={setImportFile}
          clearable
        />
        {importFile && (
          <Button variant="default" h={44} onClick={handleImport} loading={importing}>
            取引に足す
          </Button>
        )}
      </Stack>
    </Section>
  );
};
