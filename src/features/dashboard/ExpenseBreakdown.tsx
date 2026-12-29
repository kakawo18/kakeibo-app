/** 支出の内訳。カテゴリごとの額と前月との差。押すと、その月のそのカテゴリの取引を下に出す */
import { Text } from '@mantine/core';
import { CategoryBreakdown } from '@/components/charts/CategoryBreakdown';
import { Section } from '@/components/ui/Section';
import { CategoryAmount } from '@/domain/monthOverview';

interface ExpenseBreakdownProps {
  categories: CategoryAmount[];
  onSelect: (name: string) => void;
}

export const ExpenseBreakdown = ({ categories, onSelect }: ExpenseBreakdownProps) => (
  <Section
    title="支出の内訳"
    help={categories.some((category) => category.outsideBudget) && '図の割合は、予算の外を除いた支出に占める割合です。'}
    aside={categories.some((category) => category.diff !== null) && '前月との差'}
  >
    {categories.length === 0 ? (
      <Text c="dimmed" fz={14} py="xs">この月の支出はまだありません</Text>
    ) : (
      <CategoryBreakdown
        items={categories.map(({ name, amount, diff, outsideBudget }) => ({
          name,
          amount,
          diff,
          note: outsideBudget ? '予算の外' : undefined,
        }))}
        onSelect={onSelect}
        bars
      />
    )}
  </Section>
);
