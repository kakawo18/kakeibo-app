'use client';

import { useMemo, useState } from 'react';
import {
  Text,
  Group,
  Stack,
  Paper,
  Box,
  Button,
  Chip,
  SegmentedControl,
} from '@mantine/core';
import { Transaction } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { TransactionRow } from './TransactionRow';

interface TransactionListProps {
  transactions: Transaction[];
  onEditTransaction: (transaction: Transaction) => void;
  /** 見出し（既定は「取引履歴」） */
  title?: string;
  /** 取引が無いときの文言 */
  emptyText?: string;
  /** 日付の見出しに年も出す（複数の年にまたがる検索結果など） */
  showYear?: boolean;
  /**
   * 一度に描く件数。超えた分は「さらに表示」で足す。
   * 全期間の検索では数千件になりうるので、描画を軽くする。合計は全件で計算する
   */
  pageSize?: number;
  /** 検索語（正規化済み）。行のメモ・支払方法の一致した部分を強調する */
  highlightTerms?: string[];
}

/** 日付を「7月2日（火）」（showYear なら「2025年7月2日（火）」）形式にフォーマット */
const formatDayHeader = (date: Date, showYear: boolean): string =>
  date.toLocaleDateString('ja-JP', {
    ...(showYear ? { year: 'numeric' as const } : {}),
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });

/**
 * 取引履歴 — 日付グループ型の台帳リスト
 *
 * 【デザイン方針】
 * - モバイル/デスクトップで同一のリストデザイン（テーブル廃止）
 * - 日付ごとにグループ化し、日次合計を右肩に表示
 * - 行の描画は TransactionRow（カレンダーの日別内訳と共用）
 */
export const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  onEditTransaction,
  title = '取引履歴',
  emptyText = '取引がありません',
  showYear = false,
  pageSize,
  highlightTerms,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(pageSize ?? Infinity);
  const { rules } = useSettings();

  // 利用可能なカテゴリ（表示中の月の取引から）
  const availableCategories = useMemo(
    () =>
      Array.from(
        // 改名前の名前で記録された取引も今の名前でまとめる（#97）
        new Set(transactions.map(t => rules.chartKey(t)).filter(Boolean))
      ).sort(),
    [transactions, rules]
  );

  // フィルター処理
  const filteredTransactions = useMemo(
    () =>
      transactions.filter((transaction) => {
        if (filterType !== 'all' && transaction.type !== filterType) return false;
        if (filterCategory !== 'all') {
          if (rules.chartKey(transaction) !== filterCategory) return false;
        }
        return true;
      }),
    [transactions, filterType, filterCategory, rules]
  );

  // 日付ごとにグループ化（新しい日付順、同日内は作成順を保持）
  const groupedByDay = useMemo(() => {
    const sorted = [...filteredTransactions]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, visibleCount);
    const groups = new Map<string, { date: Date; items: Transaction[] }>();
    sorted.forEach((t) => {
      const key = `${t.date.getFullYear()}-${t.date.getMonth()}-${t.date.getDate()}`;
      if (!groups.has(key)) {
        groups.set(key, { date: t.date, items: [] });
      }
      groups.get(key)!.items.push(t);
    });
    return Array.from(groups.values());
  }, [filteredTransactions, visibleCount]);

  const hiddenCount = Math.max(0, filteredTransactions.length - visibleCount);

  // フィルター後の合計
  const totals = useMemo(() => {
    const income = filteredTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = filteredTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);


  return (
    <Paper className="ledger-card" p="lg">
      <Stack gap="md">
        {/* ヘッダー */}
        <Group justify="space-between" align="center">
          <Text className="section-title">{title}</Text>
          <SegmentedControl
            value={filterType}
            onChange={(v) => setFilterType(v as 'all' | 'income' | 'expense')}
            data={[
              { label: 'すべて', value: 'all' },
              { label: '収入', value: 'income' },
              { label: '支出', value: 'expense' },
            ]}
            size="xs"
            radius={8}
          />
        </Group>

        {/* カテゴリフィルターチップ */}
        {availableCategories.length > 0 && (
          <Group gap={6}>
            <Chip
              checked={filterCategory === 'all'}
              onChange={() => setFilterCategory('all')}
              size="xs"
              radius="xl"
              variant="light"
            >
              全カテゴリ
            </Chip>
            {availableCategories.map((category) => (
              <Chip
                key={category}
                checked={filterCategory === category}
                onChange={() =>
                  setFilterCategory(filterCategory === category ? 'all' : category)
                }
                size="xs"
                radius="xl"
                variant="light"
              >
                {category}
              </Chip>
            ))}
          </Group>
        )}

        {/* 日付グループ */}
        {groupedByDay.length === 0 ? (
          <Text ta="center" c="dimmed" py="xl" size="sm">
            {emptyText}
          </Text>
        ) : (
          <Stack gap="sm">
            {groupedByDay.map(({ date, items }) => {
              const dayExpense = items
                .filter(t => t.type === 'expense')
                .reduce((s, t) => s + t.amount, 0);
              const dayIncome = items
                .filter(t => t.type === 'income')
                .reduce((s, t) => s + t.amount, 0);

              return (
                <Box key={date.toDateString()}>
                  {/* 日付ヘッダー */}
                  <Group
                    justify="space-between"
                    px={8}
                    pb={6}
                    style={{ borderBottom: '1px solid var(--hairline)' }}
                  >
                    <Text className="overline-label">
                      {formatDayHeader(date, showYear)}
                    </Text>
                    <Group gap="sm">
                      {dayIncome > 0 && (
                        <Text size="xs" className="tabular-nums amount-income" fw={600}>
                          +¥{dayIncome.toLocaleString()}
                        </Text>
                      )}
                      {dayExpense > 0 && (
                        <Text size="xs" className="tabular-nums" c="dimmed" fw={600}>
                          -¥{dayExpense.toLocaleString()}
                        </Text>
                      )}
                    </Group>
                  </Group>

                  {/* 取引行 */}
                  <Stack gap={0}>
                    {items.map((transaction) => (
                      <TransactionRow
                        key={transaction.id}
                        transaction={transaction}
                        onEdit={onEditTransaction}
                        highlightTerms={highlightTerms}
                      />
                    ))}
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}

        {hiddenCount > 0 && pageSize && (
          <Button
            variant="subtle"
            size="sm"
            onClick={() => setVisibleCount((count) => count + pageSize)}
          >
            さらに表示（残り{hiddenCount.toLocaleString()}件）
          </Button>
        )}

        {/* 合計フッター */}
        {filteredTransactions.length > 0 && (
          <Group justify="space-between" pt={4}>
            <Text size="xs" c="dimmed">
              {filteredTransactions.length.toLocaleString()}件
            </Text>
            <Group gap="md">
              <Text size="xs" c="dimmed">
                収入 <Text component="span" fw={700} className="tabular-nums amount-income">
                  ¥{totals.income.toLocaleString()}
                </Text>
              </Text>
              <Text size="xs" c="dimmed">
                支出 <Text component="span" fw={700} className="tabular-nums">
                  ¥{totals.expense.toLocaleString()}
                </Text>
              </Text>
            </Group>
          </Group>
        )}
      </Stack>
    </Paper>
  );
};
