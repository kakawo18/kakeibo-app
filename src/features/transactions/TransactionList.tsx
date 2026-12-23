'use client';

/**
 * 取引履歴 — 日ごとにカードへまとめたリスト
 *
 * 絞り込みは CategoryFilterChips、行の描画は TransactionRow（カレンダーの日別内訳と共用）。
 */
import { useMemo, useState } from 'react';
import { Box, Button, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import dayjs from 'dayjs';
import { Transaction } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { TransactionRow } from './TransactionRow';
import type { TransactionFilter } from './CategoryFilterChips';

interface TransactionListProps {
  transactions: Transaction[];
  onEditTransaction: (transaction: Transaction) => void;
  filter?: TransactionFilter;
  /** 件数の前に添える見出し（検索結果など） */
  title?: string;
  /** 取引が無いときの文言 */
  emptyText?: string;
  /** 日付の見出しに年と月も出す（複数の年にまたがる検索結果など） */
  showYear?: boolean;
  /**
   * 一度に描く件数。超えた分は「さらに表示」で足す。
   * 全期間の検索では数千件になりうるので、描画を軽くする。合計は全件で計算する
   */
  pageSize?: number;
  /** まだ探している途中か。そろうまで合計は出さず、続きを探していることを示す（途中の額を全体と見せない） */
  partial?: boolean;
  /** 検索語（正規化済み）。行のメモ・支払方法の一致した部分を強調する */
  highlightTerms?: string[];
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** 「今日」「昨日」「20日（日）」。showYear なら「2025年12月20日（土）」 */
const formatDayHeader = (date: Date, showYear: boolean): string => {
  const day = dayjs(date);
  if (day.isSame(dayjs(), 'day')) return '今日';
  if (day.isSame(dayjs().subtract(1, 'day'), 'day')) return '昨日';
  return `${day.format(showYear ? 'YYYY年M月D日' : 'D日')}（${WEEKDAYS[day.day()]}）`;
};

const sumOf = (transactions: Transaction[], type: Transaction['type']) =>
  transactions.filter((t) => t.type === type).reduce((sum, t) => sum + t.amount, 0);

export const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  onEditTransaction,
  filter = null,
  title,
  emptyText = '取引がありません',
  showYear = false,
  pageSize,
  partial = false,
  highlightTerms,
}) => {
  const [visibleCount, setVisibleCount] = useState(pageSize ?? Infinity);
  const { rules } = useSettings();

  const filtered = useMemo(
    () =>
      transactions.filter((t) => {
        if (!filter) return true;
        return 'kind' in filter ? t.type === filter.kind : rules.chartKey(t) === filter.category;
      }),
    [transactions, filter, rules]
  );

  // 日付ごとにまとめる（新しい日付順、同日内は渡された順を保つ）
  const days = useMemo(() => {
    const groups = new Map<string, { date: Date; items: Transaction[] }>();
    [...filtered]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, visibleCount)
      .forEach((t) => {
        const key = dayjs(t.date).format('YYYY-MM-DD');
        const group = groups.get(key) ?? { date: t.date, items: [] };
        group.items.push(t);
        groups.set(key, group);
      });
    return Array.from(groups, ([key, group]) => ({ key, ...group }));
  }, [filtered, visibleCount]);

  if (filtered.length === 0 && !partial) {
    return (
      <Paper className="ledger-card">
        <Text ta="center" c="dimmed" py="xl" px="md" fz={14}>{emptyText}</Text>
      </Paper>
    );
  }

  const income = sumOf(filtered, 'income');
  const expense = sumOf(filtered, 'expense');
  const hiddenCount = Math.max(0, filtered.length - visibleCount);

  return (
    <Stack gap={10}>
      {/* 件数と合計。収入と支出が混ざるときは、足し合わせずに分けて出す */}
      <Group justify="space-between" px={4} gap="xs">
        <Text fz={14} c="dimmed">
          {title && `${title} `}
          {filtered.length.toLocaleString()}件
        </Text>
        {partial && (
          <Group gap={6} role="status">
            <Loader size={14} color="indigo" />
            <Text fz={13} c="dimmed">古い取引も探しています…</Text>
          </Group>
        )}
        <Group gap="sm">
          {!partial && income > 0 && (
            <Text fz={14} c="dimmed">
              収入 <Text component="span" fz={15} fw={700} className="tabular-nums amount-income">¥{income.toLocaleString()}</Text>
            </Text>
          )}
          {!partial && expense > 0 && (
            <Text fz={14} c="dimmed">
              {income > 0 ? '支出' : '合計'}{' '}
              <Text component="span" fz={15} fw={700} c="var(--ink-1)" className="tabular-nums">¥{expense.toLocaleString()}</Text>
            </Text>
          )}
        </Group>
      </Group>

      {days.map(({ key, date, items }) => {
        const dayIncome = sumOf(items, 'income');
        const dayExpense = sumOf(items, 'expense');
        return (
          <Box key={key} component="section" aria-label={formatDayHeader(date, true)}>
            <Group justify="space-between" px={4} mb={6}>
              <Text fz={13} fw={600} c="dimmed">{formatDayHeader(date, showYear)}</Text>
              <Group gap="sm">
                {dayIncome > 0 && (
                  <Text fz={13} className="tabular-nums amount-income">+¥{dayIncome.toLocaleString()}</Text>
                )}
                {dayExpense > 0 && (
                  <Text fz={13} c="dimmed" className="tabular-nums">¥{dayExpense.toLocaleString()}</Text>
                )}
              </Group>
            </Group>
            <Paper className="ledger-card" style={{ overflow: 'hidden' }}>
              {items.map((transaction, index) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  onEdit={onEditTransaction}
                  highlightTerms={highlightTerms}
                  divided={index > 0}
                />
              ))}
            </Paper>
          </Box>
        );
      })}

      {hiddenCount > 0 && pageSize && (
        <Button variant="subtle" h={44} c="var(--accent)" onClick={() => setVisibleCount((count) => count + pageSize)}>
          さらに表示（残り{hiddenCount.toLocaleString()}件）
        </Button>
      )}
    </Stack>
  );
};
