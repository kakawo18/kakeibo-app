'use client';

import { Group, Paper, Stack, Text } from '@mantine/core';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { LineChart } from '@/components/charts/LineChart';
import { getMonthName } from '@/utils/dateUtils';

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

  if (data.length === 0) {
    return (
      <Paper className="ledger-card" p="lg">
        <Text className="section-title" mb="md">累計投資額の推移</Text>
        <Text ta="center" c="dimmed" py="xl" size="sm">データがありません</Text>
      </Paper>
    );
  }

  const labels = data.map((entry) => getMonthName(entry.month).replace('年', '/').replace('月', ''));
  const amount = `¥${data[selected].cumulative.toLocaleString()}`;

  return (
    <Paper className="ledger-card" p="lg">
      <Group justify="space-between" mb="md">
        <Stack gap={2}>
          <Text className="section-title">累計投資額の推移</Text>
          <Text size="xs" c="dimmed">投資した元本の積み上げ（時価ではありません）</Text>
        </Stack>
      </Group>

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
    </Paper>
  );
};
