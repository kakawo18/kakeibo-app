/** 支出の内訳。カテゴリごとの額と前月との差。押すと、その月のそのカテゴリの取引を開く */
import { Text } from '@mantine/core';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { Section } from '@/components/ui/Section';
import { CategoryAmount } from '@/domain/monthOverview';

interface ExpenseBreakdownProps {
  categories: CategoryAmount[];
  onSelect: (name: string) => void;
}

export const ExpenseBreakdown = ({ categories, onSelect }: ExpenseBreakdownProps) => (
  <Section
    title="支出の内訳"
    aside={categories.some((category) => category.diff !== null) && '前月との差'}
  >
    {categories.length === 0 ? (
      <Text c="dimmed" fz={14} py="xs">この月の支出はまだありません</Text>
    ) : (
      <CategoryBars
        items={categories.map(({ name, amount, diff, outsideBudget }) => ({
          name,
          amount,
          diff,
          note: outsideBudget ? '予算の外' : undefined,
        }))}
        onSelect={onSelect}
      />
    )}
  </Section>
);
