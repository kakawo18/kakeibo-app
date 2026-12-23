'use client';

import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout, ReadoutItem } from '@/components/charts/ChartReadout';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { AnnualSummary } from '@/domain/annualSummary';
import { formatYen } from '@/utils/money';
import { AnnualValueColumn, AnnualValueTable } from './AnnualValueTable';
import { ReviewCard } from './ReviewCard';

interface AnnualFlowChartProps {
  summaries: AnnualSummary[];
}

/**
 * 支出と投資の推移
 *
 * 棒が「使った額 + 積んだ額」、線が「手取り収入」。
 * 線が棒より上にあれば、その差が手元に残った分。
 */
export const AnnualFlowChart: React.FC<AnnualFlowChartProps> = ({ summaries }) => {
  const { selected, setPicked } = useChartSelection(summaries.length);

  if (summaries.length === 0) {
    return <ReviewCard title="支出と投資の推移" />;
  }

  const columns: AnnualValueColumn[] = [
    { key: '手取り収入', label: '手取り収入', color: 'var(--income)' },
    { key: '支出', label: '支出', color: 'var(--expense)' },
    { key: '投資', label: '投資', color: 'var(--series-investment)' },
    { key: '残り', label: '手元に残った分', signed: true, emphasize: true },
  ];

  const current = summaries[selected];
  const readout: ReadoutItem[] = [
    { label: '手取り収入', color: 'var(--income)', shape: 'line', value: formatYen(current.netIncome) },
    { label: '支出', color: 'var(--expense)', value: formatYen(current.expense) },
    { label: '投資', color: 'var(--series-investment)', value: formatYen(current.investment) },
  ];

  return (
    <ReviewCard title="支出と投資の推移" description="線が棒より上にあれば、その差が手元に残った分">
      <ChartReadout title={`${current.year}年`} items={readout} />
      <ColumnChart
        labels={summaries.map((summary) => `${summary.year}年`)}
        stacks={[
          { label: '支出', color: 'var(--expense)', values: summaries.map((summary) => summary.expense) },
          { label: '投資', color: 'var(--series-investment)', values: summaries.map((summary) => summary.investment) },
        ]}
        line={{ label: '手取り収入', color: 'var(--income)', values: summaries.map((summary) => summary.netIncome) }}
        selected={selected}
        onSelect={setPicked}
        label="支出と投資の推移のグラフ"
        valueText={`${current.year}年 ${readout.map((item) => `${item.label} ${item.value}`).join('、')}`}
      />

      <AnnualValueTable
        columns={columns}
        rows={summaries.map((summary) => ({
          year: summary.year,
          values: {
            手取り収入: summary.netIncome,
            支出: summary.expense,
            投資: summary.investment,
            残り: summary.remaining,
          },
        }))}
        minWidth={520}
      />
    </ReviewCard>
  );
};
