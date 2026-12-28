'use client';

/**
 * 振り返り (/review)
 *
 * 選んだ1年の中身と、年をまたいだ推移の2つの見せ方を切り替える。
 * どちらを見ているか（?view=trends）と選んだ年（?year=YYYY）は URL に持つ。
 */
import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Box, Container, Group, SegmentedControl, Select, SimpleGrid, Stack, Text } from '@mantine/core';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import {
  calculateAnnualSummaries,
  calculateCategoryYoY,
  calculateCumulativeInvestment,
  calculateMonthlyDetail,
  getAvailableYears,
} from '@/domain/annualSummary';
import { calculateCategoryChartData } from '@/domain/calculations';
import { CategoryBreakdown, CategoryBreakdownItem } from '@/components/charts/CategoryBreakdown';
import { PageControls } from '@/components/nav/PageControls';
import { HistoryLoading, HistoryPartialNotice, useHistoryFor } from '@/components/ui/HistoryGate';
import { Section } from '@/components/ui/Section';
import { Transaction } from '@/types';
import { AnnualFlowChart } from './AnnualFlowChart';
import { AnnualIncomeChart } from './AnnualIncomeChart';
import { CategoryTrendChart } from './CategoryTrendChart';
import { CumulativeInvestmentChart } from './CumulativeInvestmentChart';
import { MonthlyBreakdown } from './MonthlyBreakdown';
import { SavingsRateTrendChart } from './SavingsRateTrendChart';
import { YearTotals } from './YearTotals';

/** 年ごとの集計。額面の推定は、設定の生まれた年と源泉徴収票の支払金額に合わせる */
const useAnnualSummaries = (transactions: Transaction[]) => {
  const { rules, settings } = useSettings();
  const grossEstimate = settings?.grossEstimate;
  return useMemo(
    () =>
      calculateAnnualSummaries(transactions, rules, {
        birthYear: grossEstimate?.birthYear,
        actualGrossByYear: grossEstimate?.actualGrossByYear,
      }),
    [transactions, rules, grossEstimate]
  );
};

/** 1年の中身。手取りの使い道、カテゴリ別の支出、月ごとの収支 */
const YearView = ({ transactions, year, hasPreviousYear }: {
  transactions: Transaction[];
  year: number;
  hasPreviousYear: boolean;
}) => {
  const { rules } = useSettings();
  const summary = useAnnualSummaries(transactions).find((entry) => entry.year === year);
  const monthlyDetails = useMemo(
    () => calculateMonthlyDetail(transactions, year, rules),
    [transactions, year, rules]
  );

  // カテゴリ別の支出は、ホームの月次の内訳と同じ集計（サブカテゴリ優先、投資などは除く）
  const categories = useMemo((): CategoryBreakdownItem[] => {
    const current = calculateCategoryChartData(
      transactions.filter((t) => t.date.getFullYear() === year),
      'expense',
      rules
    );
    if (!hasPreviousYear) return current.map(({ name, value }) => ({ name, amount: value }));
    // 前年と同じ額のカテゴリは calculateCategoryYoY に出てこない（差が 0）
    const changes = calculateCategoryYoY(transactions, year, rules);
    const diffOf = new Map(changes.map((entry) => [entry.name, entry.diff]));
    return [
      ...current.map(({ name, value }) => ({ name, amount: value, diff: diffOf.get(name) ?? 0 })),
      // 前年にだけ使ったカテゴリ
      ...changes
        .filter((entry) => entry.current === 0)
        .map(({ name, diff }) => ({ name, amount: 0, diff })),
    ];
  }, [transactions, year, rules, hasPreviousYear]);

  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={{ base: 0, sm: 40, md: 72 }} verticalSpacing="var(--section-gap)">
      <Stack gap="var(--section-gap)">
        {summary && <YearTotals summary={summary} />}
        <MonthlyBreakdown details={monthlyDetails} />
      </Stack>
      {categories.length > 0 && (
        <Section
          title="カテゴリ別の支出"
          aside={hasPreviousYear && `${year - 1}年との差`}
        >
          <CategoryBreakdown
            // 年を変えたら「残りも表示」を畳み直す
            key={year}
            items={categories}
          />
        </Section>
      )}
    </SimpleGrid>
  );
};

/** 年をまたいだ推移のグラフ */
const TrendsView = ({ transactions }: { transactions: Transaction[] }) => {
  const { rules } = useSettings();
  const summaries = useAnnualSummaries(transactions);
  const cumulativeInvestment = useMemo(
    () => calculateCumulativeInvestment(transactions, rules),
    [transactions, rules]
  );

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 0, md: 72 }} verticalSpacing="var(--section-gap)">
      <AnnualIncomeChart summaries={summaries} />
      <AnnualFlowChart summaries={summaries} />
      <SavingsRateTrendChart summaries={summaries} />
      <CumulativeInvestmentChart data={cumulativeInvestment} />
      <CategoryTrendChart transactions={transactions} />
    </SimpleGrid>
  );
};

export const ReviewContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { transactions } = useTransactions();
  // 前年との差・累計の投資は全期間を使うので、開いたら過去の取引も読む（#125）
  const history = useHistoryFor(true);
  const availableYears = useMemo(() => getAvailableYears(transactions), [transactions]);

  const isTrends = searchParams.get('view') === 'trends';
  // 不正な年や取引の無い年を指定された場合は、最新の年にフォールバックする
  const requestedYear = Number(searchParams.get('year'));
  const selectedYear = availableYears.includes(requestedYear)
    ? requestedYear
    : availableYears[0] ?? new Date().getFullYear();

  // 過去の分がそろうまでは集計を出さない（読めていない年を0円や「データなし」に見せない）
  if (!history.ready) {
    return (
      <Container size="lg">
        <HistoryLoading />
      </Container>
    );
  }

  if (transactions.length === 0) {
    return (
      <Container size="lg">
        <Text fz={15}>取引を記録すると、1年ごとの収入と支出をここで見返せます。</Text>
      </Container>
    );
  }

  const setParam = (name: string, value: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (value === null) params.delete(name);
    else params.set(name, value);
    return params.toString();
  };

  const switchView = (value: string) => {
    router.replace(`/review?${setParam('view', value === 'trends' ? 'trends' : null)}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // デスクトップは画面の上、モバイルは親指の届く画面の下（PageControls）に置く
  const controls = (position: 'top-start' | 'bottom-start') => (
    <>
      <SegmentedControl
        aria-label="振り返りの表示"
        data={[
          { label: '1年', value: 'year' },
          { label: '推移', value: 'trends' },
        ]}
        value={isTrends ? 'trends' : 'year'}
        onChange={switchView}
        w={168}
        styles={{ label: { minHeight: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' } }}
      />
      {!isTrends && (
        <Select
          data={availableYears.map((year) => ({ value: String(year), label: `${year}年` }))}
          value={String(selectedYear)}
          onChange={(value) => value && router.push(`?${setParam('year', value)}`, { scroll: false })}
          w={116}
          allowDeselect={false}
          aria-label="表示する年"
          comboboxProps={{ position, keepMounted: false }}
          styles={{ input: { height: 44, minHeight: 44, fontWeight: 600 } }}
        />
      )}
    </>
  );

  return (
    <Container size="lg">
      <Group visibleFrom="sm" gap="md" mb={32}>{controls('bottom-start')}</Group>
      {history.partial && (
        <Box mb={32}>
          <HistoryPartialNotice partial />
        </Box>
      )}
      {isTrends ? (
        <TrendsView transactions={transactions} />
      ) : (
        <YearView
          transactions={transactions}
          year={selectedYear}
          // 前の年の一部が欠けていると、差が実際より大きく出る
          hasPreviousYear={!history.partial && availableYears.includes(selectedYear - 1)}
        />
      )}
      <PageControls>{controls('top-start')}</PageControls>
    </Container>
  );
};
