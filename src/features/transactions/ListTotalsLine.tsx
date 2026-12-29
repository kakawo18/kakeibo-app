/** 並べている取引の支出と収入の合計。数え方は domain/listTotals.ts */
import { Text } from '@mantine/core';
import type { ListTotals } from '@/domain/listTotals';
import { formatYen } from '@/utils/money';

const Total = ({ name, amount, income }: { name: string; amount: number; income?: boolean }) =>
  amount > 0 && (
    <Text fz={14}>
      {name}{' '}
      <Text component="span" fz={15} fw={600} className={`tabular-nums ${income ? 'amount-income' : ''}`}>
        {formatYen(amount)}
      </Text>
    </Text>
  );

export const ListTotalsLine = ({ totals }: { totals: ListTotals }) => (
  <>
    <Total name="支出" amount={totals.expense} />
    <Total name="収入" amount={totals.income} income />
    <Total name="合計" amount={totals.excluded} />
  </>
);
