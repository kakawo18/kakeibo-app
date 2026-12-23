/** 支出の内訳。カテゴリごとの額と前月との差。押すと、その月のそのカテゴリの取引を開く */
import { Group, Paper, Text } from '@mantine/core';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { CategoryAmount } from '@/domain/monthOverview';

/** 列の幅が狭いので ¥ は付けない */
const formatDiff = (diff: number) =>
  diff === 0 ? '同じ' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('ja-JP')}`;

interface ExpenseBreakdownCardProps {
  categories: CategoryAmount[];
  comparedUntilDay: number | null;
  onSelect: (name: string) => void;
}

export const ExpenseBreakdownCard = ({ categories, comparedUntilDay, onSelect }: ExpenseBreakdownCardProps) => (
  <Paper className="ledger-card" p="lg" component="section" aria-label="支出の内訳">
    <Group justify="space-between" align="baseline" mb={4}>
      <Text className="section-title">支出の内訳</Text>
      {categories.some((category) => category.diff !== null) && (
        <Text fz={13} c="dimmed">
          {comparedUntilDay === null ? '前月との差' : `前月との差（${comparedUntilDay}日まで）`}
        </Text>
      )}
    </Group>
    {categories.length === 0 ? (
      <Text c="dimmed" fz={14} py="lg" ta="center">この月の支出はまだありません</Text>
    ) : (
      <CategoryBars
        items={categories.map(({ name, amount, diff, outsideBudget }) => ({
          name,
          amount,
          detail: diff === null ? undefined : formatDiff(diff),
          note: outsideBudget ? '予算の外' : undefined,
        }))}
        onSelect={onSelect}
      />
    )}
  </Paper>
);
