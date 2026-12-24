'use client';

import { Section } from '@/components/ui/Section';
import { MonthlyDetail } from '@/domain/annualSummary';

type Totals = Pick<MonthlyDetail, 'income' | 'expense' | 'investment' | 'remaining'>;

const KEYS = ['income', 'expense', 'investment', 'remaining'] as const;
const LABELS: Record<keyof Totals, string> = {
  income: '収入',
  expense: '支出',
  investment: '投資',
  remaining: '残り',
};

/** 5列をスマホの幅に収めるため、¥ は付けない */
const format = (amount: number) => `${amount < 0 ? '−' : ''}${Math.abs(amount).toLocaleString('ja-JP')}`;

/** 指定した年の月ごとの表。残り = 収入 − 支出 − 投資。記録のある月だけを出す */
export const MonthlyBreakdown = ({ details }: { details: MonthlyDetail[] }) => {
  const recorded = details.filter(
    (detail) => detail.income > 0 || detail.expense > 0 || detail.investment > 0
  );
  if (recorded.length === 0) return null;

  const keys = KEYS.filter((key) => key !== 'investment' || recorded.some((detail) => detail.investment > 0));
  const averageOf = (key: keyof Totals) =>
    Math.round(recorded.reduce((sum, detail) => sum + detail[key], 0) / recorded.length);

  const cells = (valueOf: (key: keyof Totals) => number) =>
    keys.map((key) => {
      const value = valueOf(key);
      return (
        <td
          key={key}
          style={{
            fontWeight: key === 'remaining' ? 700 : undefined,
            color: key === 'remaining' && value < 0 ? 'var(--expense)' : undefined,
          }}
        >
          {format(value)}
        </td>
      );
    });

  return (
    <Section title="月ごとの収支" aside="単位：円">
      <table className="ledger-table">
        <thead>
          <tr>
            <th scope="col">月</th>
            {keys.map((key) => <th key={key} scope="col">{LABELS[key]}</th>)}
          </tr>
        </thead>
        <tbody>
          {recorded.map((detail) => (
            <tr key={detail.month}>
              <td>{Number(detail.month.slice(5))}月</td>
              {cells((key) => detail[key])}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>平均</td>
            {cells(averageOf)}
          </tr>
        </tfoot>
      </table>
    </Section>
  );
};
