'use client';

import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { AnnualSummary } from '@/domain/annualSummary';
import { ReviewCard } from './ReviewCard';

interface SavingsRateTrendChartProps {
  summaries: AnnualSummary[];
}

/** 貯蓄率(%) の年次推移。貯蓄率 = 年間投資額 ÷ 給与収入(手取り) */
export const SavingsRateTrendChart: React.FC<SavingsRateTrendChartProps> = ({ summaries }) => {
  // 給与収入が記録されていない年は貯蓄率を計算できないため対象外
  const chartData = summaries
    .filter((summary) => summary.salaryIncome > 0)
    .map((summary) => ({ year: summary.year, rate: summary.savingsRate }));
  const { selected, setPicked } = useChartSelection(chartData.length);

  if (chartData.length === 0) {
    return <ReviewCard title="貯蓄率の推移" />;
  }

  const current = chartData[selected];
  const rate = `${current.rate.toFixed(1)}%`;

  return (
    <ReviewCard title="貯蓄率の推移" description="年間投資額 ÷ 給与収入（手取り）">
      <ChartReadout title={`${current.year}年`} items={[{ label: '貯蓄率', value: rate }]} />
      <LineChart
        labels={chartData.map(({ year }) => `${year}年`)}
        series={[{ label: '貯蓄率', color: 'var(--accent)', values: chartData.map((entry) => entry.rate) }]}
        formatTick={(value) => `${value}%`}
        selected={selected}
        onSelect={setPicked}
        label="貯蓄率の推移のグラフ"
        valueText={`${current.year}年 ${rate}`}
      />
    </ReviewCard>
  );
};
