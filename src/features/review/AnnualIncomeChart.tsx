'use client';

import { Text } from '@mantine/core';
import { useChartSelection } from '@/components/charts/ChartFrame';
import { ChartReadout } from '@/components/charts/ChartReadout';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { Section } from '@/components/ui/Section';
import { AnnualSummary } from '@/domain/annualSummary';
import { formatYen } from '@/utils/money';
import { AnnualValueColumn, AnnualValueTable } from './AnnualValueTable';

interface AnnualIncomeChartProps {
  summaries: AnnualSummary[];
}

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

  if (summaries.length === 0) return null;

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
          { key: '額面', label: '給与の額面' },
          { key: '合計', label: '合計' },
        ]
      : [{ key: '合計', label: '額面' }]),
  ];

  const allValues = summaries.map(valuesOf);
  const current = summaries[selected];
  const readout = columns.map((column) => ({
    label: column.label,
    color: column.color,
    value: formatYen(allValues[selected][column.key]),
  }));

  return (
    <Section
      title="年収の推移"
      help={
        <>
          <Text fz={13} lh={1.7} mb={8}>
            {'記録しているのは口座に入った手取りだけなので、額面は税と社会保険料から逆算した目安です。' +
              '会社員で40歳未満、扶養なしとして計算します。扶養や生命保険料、住宅ローンの控除、iDeCo、ふるさと納税、' +
              '給与からの天引き（社宅費など）は含みません。'}
          </Text>
          <Text fz={13} lh={1.7}>
            設定の「額面の推定」に生まれた年と源泉徴収票の支払金額を入れると、実際の額に近づきます。
          </Text>
        </>
      }
    >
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
        <Text fz={13} c="dimmed" mt={4}>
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
        <Text fz={13} c="dimmed" mt={4} mb={10}>
          ＊{partialYears.map((summary) => `${summary.year}年は給与${summary.salaryMonths}か月分`).join('、')}
        </Text>
      )}

      <AnnualValueTable
        title="年収の推移"
        columns={columns}
        rows={summaries.map((summary) => ({
          year: summary.year,
          yearLabel: formatYear(summary.year),
          values: valuesOf(summary),
        }))}
      />
    </Section>
  );
};
