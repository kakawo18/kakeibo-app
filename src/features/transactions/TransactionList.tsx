'use client';

/**
 * 取引の一覧。通帳のように、日付の帯と行だけで並べる
 *
 * 絞り込みは CategoryFilterChips、行の描画は TransactionRow（カレンダーの日別内訳と共用）。
 */
import { useMemo, useState } from 'react';
import { Button, Group, Loader, Text } from '@mantine/core';
import dayjs from 'dayjs';
import { Transaction } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { WEEKDAYS } from '@/utils/dateUtils';
import { summarizeListTotals } from '@/domain/listTotals';
import { formatSignedYen, formatYen } from '@/utils/money';
import { TransactionRow } from './TransactionRow';
import { matchesFilter, type TransactionFilter } from './CategoryFilterChips';

interface TransactionListProps {
  transactions: Transaction[];
  onEditTransaction: (transaction: Transaction) => void;
  filter?: TransactionFilter;
  /** 件数の前に添える見出し（検索結果など）。件数はこれか絞り込みがあるときだけ出す */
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

/** 「今日」「昨日」「20日（日）」。showYear なら「2025年12月20日（土）」 */
const formatDayHeader = (date: Date, showYear: boolean): string => {
  const day = dayjs(date);
  if (day.isSame(dayjs(), 'day')) return '今日';
  if (day.isSame(dayjs().subtract(1, 'day'), 'day')) return '昨日';
  return `${day.format(showYear ? 'YYYY年M月D日' : 'D日')}（${WEEKDAYS[day.day()]}）`;
};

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
    () => transactions.filter((t) => matchesFilter(t, filter, rules)),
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
    return <Text ta="center" c="dimmed" py="xl" fz={14}>{emptyText}</Text>;
  }

  const totals = summarizeListTotals(filtered, rules);
  const hiddenCount = Math.max(0, filtered.length - visibleCount);

  return (
    <div>
      <Group justify="space-between" gap="xs" mih={32} mb={6}>
        {(title || filter) && (
          <Text fz={14} fw={600}>
            {title && `${title} `}
            {filtered.length.toLocaleString()}件
          </Text>
        )}
        {partial ? (
          <Group gap={6} role="status">
            <Loader size={14} />
            <Text fz={13} c="dimmed">古い取引も探しています…</Text>
          </Group>
        ) : (
          <Group gap="md">
            {totals.expense > 0 && (
              <Text fz={14}>支出 <Text component="span" fz={15} fw={700} className="tabular-nums">{formatYen(totals.expense)}</Text></Text>
            )}
            {totals.income > 0 && (
              <Text fz={14}>収入 <Text component="span" fz={15} fw={700} className="tabular-nums amount-income">{formatYen(totals.income)}</Text></Text>
            )}
            {totals.excluded > 0 && (
              <Text fz={14}>合計 <Text component="span" fz={15} fw={700} className="tabular-nums">{formatYen(totals.excluded)}</Text></Text>
            )}
          </Group>
        )}
      </Group>

      <div className="full-bleed">
        {days.map(({ key, date, items }) => {
          const day = summarizeListTotals(items, rules);
          return (
            <section key={key} aria-label={formatDayHeader(date, true)}>
              <div className="day-head">
                <span>{formatDayHeader(date, showYear)}</span>
                {/* 1件だけの日は、すぐ下の行と同じ額になるので出さない */}
                {items.length > 1 && (
                  <Group gap="sm" className="tabular-nums">
                    {day.income > 0 && <span className="amount-income">{formatSignedYen(day.income)}</span>}
                    {day.expense + day.excluded > 0 && <span>{formatYen(day.expense + day.excluded)}</span>}
                  </Group>
                )}
              </div>
              {items.map((transaction, index) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  onEdit={onEditTransaction}
                  highlightTerms={highlightTerms}
                  divided={index > 0}
                />
              ))}
            </section>
          );
        })}
      </div>

      {hiddenCount > 0 && pageSize && (
        <Button variant="default" fullWidth h={44} mt="md" onClick={() => setVisibleCount((count) => count + pageSize)}>
          さらに表示（残り{hiddenCount.toLocaleString()}件）
        </Button>
      )}
    </div>
  );
};
