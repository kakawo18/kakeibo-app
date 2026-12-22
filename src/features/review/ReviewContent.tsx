'use client';

/**
 * 年間振り返り (/review)
 *
 * 上段が複数年の比較、下段が選択した1年の詳細。
 * 選択中の年は URL クエリ `?year=YYYY` に持つ（ダッシュボードの `?month=` と同じ方針）。
 */
import { useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Box, Button, Container, Grid, Group, Paper, Select, SimpleGrid, Spoiler, Stack, Text } from '@mantine/core';
import { IconArrowDown } from '@/components/icons';
import { useMediaQuery } from '@mantine/hooks';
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
import { AnnualIncomeChart } from './AnnualIncomeChart';
import { AnnualFlowChart } from './AnnualFlowChart';
import { SavingsRateTrendChart } from './SavingsRateTrendChart';
import { CumulativeInvestmentChart } from './CumulativeInvestmentChart';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { CategoryTrendChart } from './CategoryTrendChart';
import { NetIncomeAllocation } from './NetIncomeAllocation';
import { CategoryYoYChart } from './CategoryYoYChart';
import { MonthlyBreakdown } from './MonthlyBreakdown';
import { PageControls } from '@/components/nav/PageControls';
import { HistoryLoading, HistoryPartialNotice, useHistoryFor } from '@/components/ui/HistoryGate';

interface ReviewTileProps {
  label: string;
  value: string;
  note?: string;
  color?: string;
}

/** 選択年のサマリータイル */
const ReviewTile: React.FC<ReviewTileProps> = ({ label, value, note, color }) => (
  <Box
    p="md"
    style={{
      background: 'var(--app-surface-2)',
      borderRadius: 'var(--radius-tile)',
      border: '1px solid var(--hairline)',
    }}
  >
    <Text className="overline-label" mb={4}>{label}</Text>
    <Text size="lg" fw={700} className="tabular-nums" style={color ? { color } : undefined}>
      {value}
    </Text>
    {note && <Text size="xs" c="dimmed" mt={2}>{note}</Text>}
  </Box>
);

const formatYen = (amount: number): string =>
  `${amount < 0 ? '−' : ''}¥${Math.abs(amount).toLocaleString()}`;

export const ReviewContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { transactions } = useTransactions();
  const { rules, settings } = useSettings();
  const grossEstimate = settings?.grossEstimate;
  // 年ごとの比較・累計投資は全期間を使うので、開いたら過去の取引も読む（#125）
  const history = useHistoryFor(true);

  const availableYears = useMemo(() => getAvailableYears(transactions), [transactions]);
  const summaries = useMemo(
    // 額面推定は設定の生まれた年・源泉徴収票の支払金額に合わせる
    () =>
      calculateAnnualSummaries(transactions, rules, {
        birthYear: grossEstimate?.birthYear,
        actualGrossByYear: grossEstimate?.actualGrossByYear,
      }),
    [transactions, rules, grossEstimate]
  );
  const cumulativeInvestment = useMemo(
    () => calculateCumulativeInvestment(transactions, rules),
    [transactions, rules]
  );

  // 不正な年や取引の無い年を指定された場合は、最新の年にフォールバックする
  const requestedYear = Number(searchParams.get('year'));
  const selectedYear = availableYears.includes(requestedYear)
    ? requestedYear
    : availableYears[0] ?? new Date().getFullYear();

  const selectedSummary = summaries.find((summary) => summary.year === selectedYear);
  const monthlyDetails = useMemo(
    () => calculateMonthlyDetail(transactions, selectedYear, rules),
    [transactions, selectedYear, rules]
  );
  const categoryYoY = useMemo(
    () => calculateCategoryYoY(transactions, selectedYear, rules),
    [transactions, selectedYear, rules]
  );
  // 年間のカテゴリ別支出。ホームの月次内訳と同じ集計（サブカテゴリ優先・投資などは除外）
  const categoryExpense = useMemo(
    () =>
      calculateCategoryChartData(
        transactions.filter((t) => t.date.getFullYear() === selectedYear),
        'expense',
        rules
      ),
    [transactions, selectedYear, rules]
  );

  const handleYearChange = (value: string | null) => {
    if (!value) return;
    const params = new URLSearchParams(searchParams);
    params.set('year', value);
    router.push(`?${params.toString()}`, { scroll: false });
  };

  // 「1年を詳しく見る」は比較グラフの下にあり、スマホでは2画面以上スクロールが要った（#113）。
  // ページの先頭から年を選んで、そのまま詳細へ移れるようにする
  const detailRef = useRef<HTMLDivElement>(null);
  const scrollToDetail = () =>
    detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const yearOptions = availableYears.map((year) => ({ value: String(year), label: `${year}年` }));

  // 過去の分がそろうまでは集計を出さない（読めていない年を0円や「データなし」に見せない）
  if (!history.ready) {
    return (
      <Container size="lg">
        <Paper className="ledger-card">
          <HistoryLoading />
        </Paper>
      </Container>
    );
  }

  if (transactions.length === 0) {
    return (
      <Container size="lg">
        <Paper className="ledger-card" p="xl">
          <Stack align="center" gap="xs">
            <Text fw={700}>まだ振り返るデータがありません</Text>
            <Text size="sm" c="dimmed" ta="center">
              取引を記録すると、年ごとの収入・支出・投資の推移をここで見返せます。
            </Text>
          </Stack>
        </Paper>
      </Container>
    );
  }

  return (
    <Container size="lg">
      <Stack gap="md">
        <HistoryPartialNotice complete={history.complete} />
        {/* ページの先頭から、詳しく見たい年を選んで下の詳細へ移れる（モバイルは画面の下の PageControls） */}
        <Paper className="ledger-card" px="md" py="sm" visibleFrom="sm">
          <Group wrap="nowrap" gap="xs">
            <Select
              data={yearOptions}
              value={String(selectedYear)}
              onChange={(value) => {
                handleYearChange(value);
                scrollToDetail();
              }}
              size="sm"
              w={112}
              allowDeselect={false}
              aria-label="詳しく見る年"
            />
            <Button
              size="sm"
              variant="light"
              onClick={scrollToDetail}
              rightSection={<IconArrowDown size={14} />}
              style={{ flex: 1 }}
            >
              この年を詳しく見る
            </Button>
          </Group>
        </Paper>

        {/* ここから複数年の比較 */}
        <Text className="section-title" mt="xs">年ごとの比較</Text>
        <AnnualIncomeChart summaries={summaries} />

        <Paper className="ledger-card" p="lg">
          <Text className="section-title" mb={6}>額面の推定について</Text>
          {/* 長い説明は畳んでおく（振り返りの本題はグラフなので） */}
          <Spoiler maxHeight={51} showLabel="続きを読む" hideLabel="閉じる">
            <Text size="xs" c="dimmed">
              このアプリが記録しているのは口座に入った金額（手取り）だけなので、額面は税と社会保険料から
              逆算した概算です。協会けんぽ・一般の事業・40歳未満・扶養なしを前提に、健康保険・厚生年金・
              雇用保険・所得税・住民税を年分ごとの料率で計算しています。住民税は前年と2年前の所得で
              決まるため、記録のある年はその年の推定額面から計算します。今年や記録を始めた年など、1年分の
              記録がそろっていない年は、給与のあった月数で年額に換算した税率で控除を見積もります。介護保険料、扶養控除、生命保険料控除、
              住宅ローン控除、iDeCo、ふるさと納税、財形貯蓄や社宅費などの天引きは含みません。
              対象は「給与収入」の役割を付けたカテゴリの収入だけです。
              設定の「額面の推定」で生まれた年を入れると、40〜64歳の年は介護保険料を含めます。
              源泉徴収票の「支払金額」を入れた年は、推定の代わりにその額を額面にします（内訳は推定の比率で分けます）。
            </Text>
          </Spoiler>
        </Paper>

        <AnnualFlowChart summaries={summaries} />

        <Grid gutter="md">
          <Grid.Col span={{ base: 12, lg: 6 }}>
            <SavingsRateTrendChart summaries={summaries} />
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 6 }}>
            <CumulativeInvestmentChart data={cumulativeInvestment} />
          </Grid.Col>
        </Grid>

        <CategoryTrendChart title="カテゴリ別支出推移" transactions={transactions} />

        {/* ここから選択した1年の詳細。固定ヘッダーの下に隠れないよう余白を取って止める */}
        <Group
          ref={detailRef}
          justify="space-between"
          align="center"
          mt="xs"
          style={{ scrollMarginTop: isMobile ? 'calc(8px + env(safe-area-inset-top))' : 72 }}
        >
          <Text className="section-title">{selectedYear}年を詳しく見る</Text>
          <Select
            data={yearOptions}
            value={String(selectedYear)}
            onChange={handleYearChange}
            size="sm"
            w={120}
            visibleFrom="sm"
            allowDeselect={false}
            searchable
            aria-label="表示する年"
          />
        </Group>

        {selectedSummary && (
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="sm">
            <ReviewTile
              label={
                selectedSummary.grossSource === 'actual' ? '年収(額面・源泉徴収票)' : '年収(額面・推定)'
              }
              value={formatYen(selectedSummary.estimatedGross)}
              note={
                selectedSummary.isPartialYear
                  ? `給与のみ・${selectedSummary.salaryMonths}か月分`
                  : '給与のみ'
              }
            />
            <ReviewTile
              label="年収(手取り)"
              value={formatYen(selectedSummary.netIncome)}
              color="var(--income)"
            />
            <ReviewTile
              label="年間支出"
              value={formatYen(selectedSummary.expense)}
              note="投資を除く"
              color="var(--expense)"
            />
            <ReviewTile
              label="年間投資額"
              value={formatYen(selectedSummary.investment)}
              color="var(--series-investment)"
            />
            <ReviewTile
              label="貯蓄率"
              value={`${selectedSummary.savingsRate.toFixed(1)}%`}
              note="投資 ÷ 給与収入"
              color="var(--accent)"
            />
          </SimpleGrid>
        )}

        {selectedSummary && <NetIncomeAllocation summary={selectedSummary} />}

        <Paper className="ledger-card" p="lg">
          <Text className="section-title" mb="xs">{selectedYear}年 カテゴリ別支出の内訳</Text>
          {categoryExpense.length === 0 ? (
            <Text fz={14} c="dimmed" ta="center" py="lg">この年の支出はありません</Text>
          ) : (
            <CategoryBars
              // 年を変えたら「残りも表示」を畳み直す
              key={selectedYear}
              items={categoryExpense.map(({ name, value, percentage }) => ({
                name,
                amount: value,
                detail: `${percentage.toFixed(1)}%`,
              }))}
            />
          )}
        </Paper>

        <CategoryYoYChart
          year={selectedYear}
          entries={categoryYoY}
          hasPreviousYear={availableYears.includes(selectedYear - 1)}
        />

        <MonthlyBreakdown year={selectedYear} details={monthlyDetails} />
      </Stack>

      <PageControls>
        <Select
          data={yearOptions}
          value={String(selectedYear)}
          onChange={(value) => {
            handleYearChange(value);
            scrollToDetail();
          }}
          w="clamp(104px, 30vw, 116px)"
          allowDeselect={false}
          aria-label="詳しく見る年"
          comboboxProps={{ position: 'top-start', keepMounted: false }}
          styles={{ input: { height: 44, minHeight: 44, fontWeight: 700 } }}
        />
        <Button
          variant="light"
          h={44}
          onClick={scrollToDetail}
          px={8}
          rightSection={<IconArrowDown size={16} />}
          style={{ flex: 1 }}
        >
          この年を詳しく見る
        </Button>
      </PageControls>
    </Container>
  );
};
