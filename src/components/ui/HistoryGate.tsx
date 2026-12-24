'use client';

/**
 * 過去の取引（直近13か月より前）が要る画面のための部品（#125）
 *
 * 起動時には直近の取引だけを読む。過去の月・年を表示するときはこのフックで読み始め、
 * そろうまでは金額を出さずに「読み込み中」を出す（未取得の期間を0円に見せない）。
 * 通信できずにそろわないときは、端末に保存済みの分を注記つきで出す。
 */
import { useEffect } from 'react';
import { Loader, Stack, Text } from '@mantine/core';
import { useTransactions } from '@/contexts/TransactionsContext';

/**
 * needed が true なら過去の取引を読み始める
 *
 * @returns ready: 表示してよいか（要らない、読み込み済み、または端末の分だけでも出す）
 *          partial: 端末に保存済みの分だけで、欠けている分があり得るか。HistoryPartialNotice を出し、
 *                   前の年との差のように、欠けると間違う値は出さない
 *          complete: いまサーバーと同期できているか（最新でないと困る判断に使う）
 */
export const useHistoryFor = (needed: boolean) => {
  const { historyStatus, historyComplete, ensureHistory } = useTransactions();
  useEffect(() => {
    if (needed) ensureHistory();
  }, [needed, ensureHistory]);
  return {
    ready: !needed || historyStatus === 'loaded' || historyStatus === 'partial',
    partial: needed && historyStatus === 'partial',
    complete: !needed || historyComplete,
  };
};

export const HistoryLoading = ({ py = 'xl' }: { py?: string | number }) => (
  <Stack align="center" gap={6} py={py} role="status">
    <Loader size="sm" />
    <Text fz={13} c="dimmed">
      過去のデータを読み込み中…
    </Text>
  </Stack>
);

/** 過去の取引を、端末に保存済みの分だけで表示しているときの注記 */
export const HistoryPartialNotice = ({ partial }: { partial: boolean }) =>
  partial && (
    <Text fz={13} c="dimmed" role="status">
      過去のデータを読み込めていないため、この端末に保存済みの分だけを表示しています
    </Text>
  );
