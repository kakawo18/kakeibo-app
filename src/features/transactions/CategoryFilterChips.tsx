'use client';

/**
 * 履歴の絞り込み。横に流れる1行のチップ
 *
 * SwipeArea の外に置くこと。中に入れると、チップを横に送る動きで一覧とカレンダーが切り替わる。
 */
import { useEffect, useMemo, useRef } from 'react';
import { Transaction, TransactionKind } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { TransactionRules } from '@/domain/transactionRules';

/** null は絞り込みなし */
export type TransactionFilter = { kind: TransactionKind } | { category: string } | null;

/** 絞り込みに当てはまる取引か */
export const matchesFilter = (transaction: Transaction, filter: TransactionFilter, rules: TransactionRules): boolean => {
  if (!filter) return true;
  return 'kind' in filter ? transaction.type === filter.kind : rules.chartKey(transaction) === filter.category;
};

interface CategoryFilterChipsProps {
  transactions: Transaction[];
  value: TransactionFilter;
  onChange: (filter: TransactionFilter) => void;
  /** 横に流さず、折り返して全部見せる（モバイルのシート用） */
  wrap?: boolean;
}

export const CategoryFilterChips = ({ transactions, value, onChange, wrap = false }: CategoryFilterChipsProps) => {
  const { rules } = useSettings();
  const rowRef = useRef<HTMLDivElement>(null);

  // 件数の多い順。改名前の名前で記録された取引も今の名前でまとめる（#97）
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach((t) => {
      const name = rules.chartKey(t);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return Array.from(counts).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [transactions, rules]);
  const hasBothKinds =
    transactions.some((t) => t.type === 'income') && transactions.some((t) => t.type === 'expense');

  const selectedCategory = value && 'category' in value ? value.category : null;
  const selectedKind = value && 'kind' in value ? value.kind : null;

  // 絞り込んだまま開き直したときなど、選ばれているチップが画面の外にあれば見える所まで送る
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [selectedCategory]);

  if (categories.length === 0) return null;

  const chip = (key: string, label: string, pressed: boolean, next: TransactionFilter) => (
    <button
      key={key}
      type="button"
      className="filter-chip"
      aria-pressed={pressed}
      // 選んでいるものをもう一度押すと、絞り込みを外す
      onClick={() => onChange(pressed ? null : next)}
    >
      {label}
    </button>
  );

  return (
    <div className="filter-chips" data-wrap={wrap || undefined} role="group" aria-label="絞り込み" ref={rowRef} style={{ position: 'relative' }}>
      {chip('all', 'すべて', value === null, null)}
      {hasBothKinds && chip('kind:expense', '支出', selectedKind === 'expense', { kind: 'expense' })}
      {hasBothKinds && chip('kind:income', '収入', selectedKind === 'income', { kind: 'income' })}
      {categories.map((name) => chip(`category:${name}`, name, name === selectedCategory, { category: name }))}
    </div>
  );
};
