'use client';

/**
 * その年の収入と支出
 *
 * 手取りが「支出・投資・残り」にどう分かれたかを、手取りに占める割合と一緒に並べる。
 */
import { HelpTip } from '@/components/ui/HelpTip';
import { Section } from '@/components/ui/Section';
import { AnnualSummary } from '@/domain/annualSummary';
import { formatYen } from '@/utils/money';

interface RowProps {
  label: string;
  value: string;
  /** 手取りに占める割合(%) */
  share?: number | null;
  color?: string;
  help?: string;
}

const Row = ({ label, value, share, color, help }: RowProps) => (
  <div className="amount-row" style={{ padding: '7px 0', alignItems: 'center' }}>
    <span className="amount-name" style={help ? { display: 'flex', alignItems: 'center', overflow: 'visible' } : undefined}>
      {label}
      {help && <HelpTip label={label}>{help}</HelpTip>}
    </span>
    <span className="amount-value tabular-nums" style={{ color }}>{value}</span>
    <span className="amount-diff tabular-nums">{share === undefined || share === null ? '' : `${Math.round(share)}%`}</span>
  </div>
);

export const YearTotals = ({ summary }: { summary: AnnualSummary }) => {
  const { netIncome, expense, investment, remaining, estimatedGross, savingsRate, salaryIncome } = summary;
  const shareOf = (amount: number) => (netIncome > 0 ? (amount / netIncome) * 100 : null);

  return (
    <Section title="収入と支出" aside={netIncome > 0 && '手取りに占める割合'}>
      <Row label="手取り" value={formatYen(netIncome)} color="var(--income)" />
      <Row label="支出" value={formatYen(expense)} share={shareOf(expense)} />
      {investment > 0 && <Row label="投資" value={formatYen(investment)} share={shareOf(investment)} />}
      <Row
        label="残り"
        value={formatYen(remaining)}
        share={remaining < 0 ? null : shareOf(remaining)}
        color={remaining < 0 ? 'var(--expense)' : undefined}
      />
      {/* 額面と貯蓄率は給与から計算するので、給与の無い年は出さない */}
      {salaryIncome > 0 && (
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
          <Row
            label={summary.grossSource === 'actual' ? '額面' : '額面（推定）'}
            value={formatYen(estimatedGross)}
            help={
              summary.isPartialYear
                ? `給与だけの額です。給与のあった${summary.salaryMonths}か月分を足しています。計算のしかたは「推移」の年収の推移にあります。`
                : '給与だけの額です。計算のしかたは「推移」の年収の推移にあります。'
            }
          />
          {investment > 0 && (
            <Row label="貯蓄率" value={`${savingsRate.toFixed(1)}%`} help="投資した額を、給与の手取りで割った割合です。" />
          )}
        </div>
      )}
    </Section>
  );
};
