'use client';

import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { Section } from '@/components/ui/Section';
import { formatMonthSlash, getMonthName } from '@/utils/dateUtils';
import { formatYen } from '@/utils/money';

interface CumulativeInvestmentChartProps {
  data: { month: string; cumulative: number }[];
}

/**
 * 累計投資額（元本）の推移
 *
 * 記録した投資の積み上げであり、時価評価額ではない。
 */
export const CumulativeInvestmentChart: React.FC<CumulativeInvestmentChartProps> = ({ data }) => {
  const { selected, setPicked } = useChartSelection(data.length);

  if (data.length === 0) return null;

  const labels = data.map((entry) => formatMonthSlash(entry.month));
  const amount = formatYen(data[selected].cumulative);

  return (
    <Section title="累計投資額の推移" help="投資に入れた元本を足していったものです。今の時価ではありません。">
      <ChartReadout title={getMonthName(data[selected].month)} items={[{ label: '累計', value: amount }]} />
      {/* 月ごとに連続した点を直線で結ぶ。投資しない月は横ばいになる（#118） */}
      <LineChart
        area
        labels={labels}
        series={[{ label: '累計', color: 'var(--series-investment)', values: data.map((entry) => entry.cumulative) }]}
        selected={selected}
        onSelect={setPicked}
        label="累計投資額の推移のグラフ"
        valueText={`${getMonthName(data[selected].month)} ${amount}`}
      />
    </Section>
  );
};
