/** 支出の内訳。カテゴリごとの額を面積で示す。押すと、その月のそのカテゴリの取引を下に出す */
import { Text } from '@mantine/core';
import { CategoryFigure } from '@/components/charts/CategoryBreakdown';
import { Section } from '@/components/ui/Section';
import { CategoryAmount } from '@/domain/monthOverview';

interface ExpenseBreakdownProps {
  categories: CategoryAmount[];
  onSelect: (name: string) => void;
}

export const ExpenseBreakdown = ({ categories, onSelect }: ExpenseBreakdownProps) => {
  // 家賃のような予算の外の支出を入れると、減らせる支出が小さくなって見えない
  const inFigure = categories.filter((category) => !category.outsideBudget && category.amount > 0);
  return (
    <Section
      title="支出の内訳"
      help={categories.some((category) => category.outsideBudget) && '予算の外の支出は入れていません。履歴で見られます。'}
    >
      {inFigure.length === 0 ? (
        <Text c="dimmed" fz={14} py="xs">
          {categories.length === 0 ? 'この月の支出はまだありません' : '予算の中の支出はまだありません'}
        </Text>
      ) : (
        <CategoryFigure items={inFigure} onSelect={onSelect} />
      )}
    </Section>
  );
};
