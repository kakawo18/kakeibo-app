'use client';

import { Group, Paper, Stack, Text } from '@mantine/core';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { AnnualSummary } from '@/domain/annualSummary';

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
    return (
      <Paper className="ledger-card" p="lg">
        <Text className="section-title" mb="md">貯蓄率の推移</Text>
        <Text ta="center" c="dimmed" py="xl" size="sm">データがありません</Text>
      </Paper>
    );
  }

  const current = chartData[selected];
  const rate = `${current.rate.toFixed(1)}%`;

  return (
    <Paper className="ledger-card" p="lg">
      <Group justify="space-between" mb="md">
        <Stack gap={2}>
          <Text className="section-title">貯蓄率の推移</Text>
          <Text size="xs" c="dimmed">年間投資額 ÷ 給与収入(手取り)</Text>
        </Stack>
      </Group>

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
    </Paper>
  );
};
