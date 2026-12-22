'use client';

import { Group, Paper, Stack, Text } from '@mantine/core';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { AnnualSummary } from '@/domain/annualSummary';
import { AnnualValueColumn, AnnualValueTable } from './AnnualValueTable';

interface AnnualIncomeChartProps {
  summaries: AnnualSummary[];
}

const yen = (value: number) => `¥${value.toLocaleString()}`;

/**
 * 年収の推移
 *
 * 積み上げの合計:
 *   手取り(給与) + その他収入 + 社会保険料 + 所得税 + 住民税
 * 下2つが実際に受け取った額、上3つが引かれた額。
 * 額面（推定）は給与の分だけ（手取り(給与) + 控除）。その他収入（配当など）は
 * 受け取った額のまま積んでいるので、その他収入がある年は「合計」と「額面」を分けて出す。
 *
 * 記録が1年分そろっていない年（今年・記録を始めた年）は年の後ろに＊を付け、
 * 何か月分かを注記する（domain/annualSummary.ts の isPartialYear）。
 *
 * ※ 額面ベースの「収支」は作れない。収支 = 収入 − 支出 なので、額面を収入に
 *   すると控除を支出に数えることになり、結果は手取りベースの収支と必ず一致する。
 *   そのため額面は収支ではなく「年収」として手取りと並べている。
 */
export const AnnualIncomeChart: React.FC<AnnualIncomeChartProps> = ({ summaries }) => {
  const { selected, setPicked } = useChartSelection(summaries.length);

  if (summaries.length === 0) {
    return (
      <Paper className="ledger-card" p="lg">
        <Text className="section-title" mb="md">年収の推移</Text>
        <Text ta="center" c="dimmed" py="xl" size="sm">データがありません</Text>
      </Paper>
    );
  }

  // 給与以外の収入が1円も無いなら、常にゼロの系列を凡例に出しても紛らわしいだけなので隠す
  const hasOtherIncome = summaries.some((summary) => summary.otherIncome > 0);
  const partialYears = summaries.filter((summary) => summary.isPartialYear);
  const partialYearSet = new Set(partialYears.map((summary) => summary.year));
  const formatYear = (year: number): string =>
    `${year}年${partialYearSet.has(year) ? '＊' : ''}`;

  const valuesOf = (summary: AnnualSummary): Record<string, number> => ({
    手取り: summary.salaryIncome,
    その他収入: summary.otherIncome,
    社会保険料: summary.deductions.socialInsurance,
    所得税: summary.deductions.incomeTax,
    住民税: summary.deductions.residentTax,
    額面: summary.estimatedGross,
    合計: summary.estimatedGross + summary.otherIncome,
  });

  const columns: AnnualValueColumn[] = [
    { key: '手取り', label: '手取り', color: 'var(--income)' },
    ...(hasOtherIncome
      ? [{ key: 'その他収入', label: 'その他収入', color: 'var(--series-other-income)' }]
      : []),
    { key: '社会保険料', label: '社会保険料', color: 'var(--series-social-insurance)' },
    { key: '所得税', label: '所得税', color: 'var(--series-income-tax)' },
    { key: '住民税', label: '住民税', color: 'var(--series-resident-tax)' },
    ...(hasOtherIncome
      ? [
          { key: '額面', label: '額面(給与)', emphasize: true },
          { key: '合計', label: '合計' },
        ]
      : [{ key: '合計', label: '合計(額面)', emphasize: true }]),
  ];

  const allValues = summaries.map(valuesOf);
  const current = summaries[selected];
  const readout = columns.map((column) => ({
    label: column.label,
    color: column.color,
    value: yen(allValues[selected][column.key]),
  }));

  return (
    <Paper className="ledger-card" p="lg">
      <Group justify="space-between" mb="md">
        <Stack gap={2}>
          <Text className="section-title">年収の推移</Text>
          <Text size="xs" c="dimmed">
            {hasOtherIncome
              ? '給与の手取りと上3つ（税・社会保険料で引かれた分）を足すと給与の額面。棒全体はそれにその他収入を足した額'
              : '棒全体の高さが額面。上3つが税・社会保険料で引かれた分'}
          </Text>
        </Stack>
      </Group>

      <ChartReadout title={formatYear(current.year)} items={readout} />
      <ColumnChart
        labels={summaries.map((summary) => formatYear(summary.year))}
        stacks={columns
          .filter((column) => column.color !== undefined)
          .map((column) => ({
            label: column.label,
            color: column.color ?? '',
            values: allValues.map((values) => values[column.key]),
          }))}
        selected={selected}
        onSelect={setPicked}
        label="年収の推移のグラフ"
        valueText={`${formatYear(current.year)} ${readout.map((item) => `${item.label} ${item.value}`).join('、')}`}
      />

      {summaries.some((s) => s.grossSource !== 'estimate') && (
        <Text size="xs" c="dimmed" mt="xs">
          {summaries
            .filter((s) => s.grossSource !== 'estimate')
            .map((s) =>
              s.grossSource === 'actual'
                ? `${s.year}年は源泉徴収票の支払金額（内訳は推定の比率）`
                : `${s.year}年は支払金額が手取りより小さいため推定`
            )
            .join('、')}
        </Text>
      )}

      {partialYears.length > 0 && (
        <Text size="xs" c="dimmed" mt="xs">
          ＊{partialYears.map((summary) => `${summary.year}年は給与${summary.salaryMonths}か月分`).join('、')}
          （記録が1年分そろっていない年。控除は年額に換算した税率で見積もっています）
        </Text>
      )}

      <AnnualValueTable
        columns={columns}
        rows={summaries.map((summary) => ({
          year: summary.year,
          yearLabel: formatYear(summary.year),
          values: valuesOf(summary),
        }))}
        minWidth={hasOtherIncome ? 720 : 560}
      />
    </Paper>
  );
};
