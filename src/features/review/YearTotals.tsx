'use client';

/**
 * その年の収入と支出
 *
 * 残りを帯の主役にし、手取り・支出・投資などを、手取りに占める割合と一緒にパネルに並べる。
 */
import { Figure, Figures } from '@/components/ui/Figures';
import { Hero, HeroFigure } from '@/components/ui/Hero';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { AnnualSummary } from '@/domain/annualSummary';
import { formatYen } from '@/utils/money';

export const YearTotals = ({ summary }: { summary: AnnualSummary }) => {
  const { year, netIncome, expense, investment, remaining, estimatedGross, savingsRate, salaryIncome } = summary;
  const shareOf = (amount: number) =>
    netIncome > 0 && amount >= 0 ? `${Math.round((amount / netIncome) * 100)}%` : undefined;

  const panel = (
    <section aria-label="収入と支出">
      <Figures>
        <Figure label="手取り" value={formatYen(netIncome)} color="var(--income)" />
        <Figure label="支出" value={formatYen(expense)} sub={shareOf(expense)} />
        {investment > 0 && <Figure label="投資" value={formatYen(investment)} sub={shareOf(investment)} />}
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
      {netIncome > 0 && <div className="hero-caption">％は手取りに占める割合</div>}
    </section>
  );

  return (
    <Hero over={remaining < 0} panel={panel}>
      <HeroFigure
        label={`${year}年の残り`}
        value={<RollingNumber text={formatYen(remaining)} memoryKey={`year:${year}`} />}
        notes={[shareOf(remaining) && `手取りの ${shareOf(remaining)}`]}
      />
    </Hero>
  );
};
