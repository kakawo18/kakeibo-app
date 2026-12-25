'use client';

/**
 * その年の収入と支出
 *
 * 手取りが「支出・投資・残り」にどう分かれたかを、手取りに占める割合と一緒に並べる。
 */
import { Figure, Figures } from '@/components/ui/Figures';
import { Section } from '@/components/ui/Section';
import { AnnualSummary } from '@/domain/annualSummary';
import { formatYen } from '@/utils/money';

export const YearTotals = ({ summary }: { summary: AnnualSummary }) => {
  const { netIncome, expense, investment, remaining, estimatedGross, savingsRate, salaryIncome } = summary;
  const shareOf = (amount: number) =>
    netIncome > 0 && amount >= 0 ? `${Math.round((amount / netIncome) * 100)}%` : undefined;

  return (
    <Section title="収入と支出" aside={netIncome > 0 && '手取りに占める割合'}>
      <Figures>
        <Figure label="手取り" value={formatYen(netIncome)} color="var(--income)" />
        <Figure label="支出" value={formatYen(expense)} sub={shareOf(expense)} />
        {investment > 0 && <Figure label="投資" value={formatYen(investment)} sub={shareOf(investment)} />}
        <Figure
          label="残り"
          value={formatYen(remaining)}
          sub={shareOf(remaining)}
          color={remaining < 0 ? 'var(--expense)' : undefined}
        />
        {/* 額面と貯蓄率は給与から計算するので、給与の無い年は出さない */}
        {salaryIncome > 0 && (
          <Figure
            label="額面"
            note={summary.grossSource === 'actual' ? undefined : '推定'}
            value={formatYen(estimatedGross)}
            help={
              summary.isPartialYear
                ? `給与だけの額です。給与のあった${summary.salaryMonths}か月分を足しています。計算のしかたは「推移」の年収の推移にあります。`
                : '給与だけの額です。計算のしかたは「推移」の年収の推移にあります。'
            }
          />
        )}
        {salaryIncome > 0 && investment > 0 && (
          <Figure label="貯蓄率" value={`${savingsRate.toFixed(1)}%`} help="投資した額を、給与の手取りで割った割合です。" />
        )}
      </Figures>
    </Section>
  );
};
