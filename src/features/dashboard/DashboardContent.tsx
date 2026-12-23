'use client';

/**
 * ホームタブの中身 — 選択中の月を見る画面
 *
 * 上から、今月あと使えるお金（予算の残りとペース）→ まだ記録していない定期取引 →
 * 収入・支出・収支 → 支出の内訳 → 貯蓄率などの入り口、の順に並べる。
 * 「今日いくら使ってよいか」がいちばん上で分かるようにするため。
 *
 * 表示する数値は useDashboardData、見た目は各カードのコンポーネントが持つ（#124）。
 * タブ・追加ボタン・認証ガードと、デスクトップの月の切り替えは (tabs)/layout.tsx と AppHeader が持つ。
 * 取引の一覧とカレンダーは履歴タブ (/history) にある。
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Container, Grid, Paper, Stack, Text } from '@mantine/core';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import {
  RecurringTransactionNotice,
  RecurringTransactionConfirm,
  useRecurringSummary,
} from '@/features/recurring';
import { PageControls } from '@/components/nav/PageControls';
import { DetailModal } from '@/components/ui/DetailModal';
import { MonthNav } from '@/components/ui/MonthNav';
import { SwipeArea } from '@/components/ui/SwipeArea';
import { VersionDisplay } from '@/components/ui/VersionDisplay';
import { formatMonthLocal, getCurrentMonth } from '@/utils/dateUtils';
import { formatYen } from '@/utils/money';
import { recurringRecordId } from '@/domain/recurring';
import { RecurringTransaction } from '@/types';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { WriteResult } from '@/data/pendingWrite';
import { monthNeedsHistory, yearNeedsHistory } from '@/data/transactionWindow';
import { HistoryLoading, HistoryPartialNotice, useHistoryFor } from '@/components/ui/HistoryGate';
import { useDashboardData } from './useDashboardData';
import { BudgetCard } from './BudgetCard';
import { MonthTotalsCard } from './MonthTotalsCard';
import { ExpenseBreakdownCard } from './ExpenseBreakdownCard';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { StatLinksCard } from './StatLinksCard';
import { CardRewardsDisplay } from './CardRewardsDisplay';
import { InvestmentHistoryModal } from './InvestmentHistoryModal';
import { SavingsRateDetailModal } from './SavingsRateDetailModal';

// ============================================================
// メインコンポーネント
// ============================================================
export function DashboardContent() {
  const { addTransaction, recentFrom } = useTransactions();
  const { rules } = useSettings();

  const [incomeOpened, setIncomeOpened] = useState(false);
  const [recurringConfirmOpened, setRecurringConfirmOpened] = useState(false);
  const [selectedRecurringTransaction, setSelectedRecurringTransaction] = useState<RecurringTransaction | null>(null);
  const [cardRewardsOpened, setCardRewardsOpened] = useState(false);
  const [investmentHistoryOpened, setInvestmentHistoryOpened] = useState(false);
  const [savingsRateDetailOpened, setSavingsRateDetailOpened] = useState(false);

  const isMobile = useIsMobile();
  const router = useRouter();
  const { selectedMonth, selectedYear, setMonth, goPreviousMonth, goNextMonth } = useSelectedMonth();
  const recurring = useRecurringSummary();

  // ------------------------------------------------------------
  // データ計算
  // ------------------------------------------------------------
  // 表示する数値の組み立ては useDashboardData（計算は src/domain）
  const {
    transactions,
    budget,
    pace,
    overview,
    incomeChartData,
    savingsData,
    monthlyCardPoints,
    displayRecurringTransactions,
  } = useDashboardData(selectedMonth, selectedYear);

  // 直近13か月より前の月・年を見るときは過去の取引を読み、そろうまで金額を出さない（#125）
  const history = useHistoryFor(
    monthNeedsHistory(selectedMonth, recentFrom) || yearNeedsHistory(selectedYear, recentFrom)
  );

  // ------------------------------------------------------------
  // ハンドラー
  // ------------------------------------------------------------
  const handleRecordRecurringTransaction = (transaction: RecurringTransaction) => {
    setSelectedRecurringTransaction(transaction);
    setRecurringConfirmOpened(true);
  };

  const handleConfirmRecurringTransaction = async (data: {
    amount: number;
    category: string;
    subcategory?: string;
    paymentMethod?: string;
    date: Date;
    description?: string;
  }): Promise<WriteResult> => {
    if (!selectedRecurringTransaction) throw new Error('No recurring transaction selected');
    // どの定期取引の、どの月の分かを取引に残す。記録済みの判定はこの2つで行い、
    // ID もこの2つから決めるので、複数端末から同じ月を記録しても1件になる（#101）
    const recurringMonth = formatMonthLocal(data.date);
    return addTransaction(
      {
        type: 'expense',
        ...data,
        ...rules.deriveTransactionFlags(data.category, data.paymentMethod),
        recurringTransactionId: selectedRecurringTransaction.id,
        recurringMonth,
      },
      { id: recurringRecordId(selectedRecurringTransaction.id, recurringMonth) }
    );
  };

  /** その月の、そのカテゴリの取引を履歴で開く */
  const openCategory = (name: string) =>
    router.push(`/history?${new URLSearchParams({ month: selectedMonth, category: name })}`);

  const yearLabel = selectedYear === Number(getCurrentMonth().slice(0, 4)) ? '今年' : `${selectedYear}年`;
  const monthLabel =
    selectedMonth === getCurrentMonth() ? '今月' : `${Number(selectedMonth.split('-')[1])}月`;

  const statLinks = [
    {
      label: '貯蓄率',
      period: yearLabel,
      value: `${savingsData.savingsRate.toFixed(1)}%`,
      onOpen: () => setSavingsRateDetailOpened(true),
    },
    {
      label: '投資',
      period: yearLabel,
      value: formatYen(savingsData.investment),
      onOpen: () => setInvestmentHistoryOpened(true),
    },
    // 読み込み中・失敗・未登録のときは出さない（設定タブで案内する）
    ...(recurring.loading || recurring.error || recurring.summary.count === 0
      ? []
      : [{
          label: '定期取引',
          period: '毎月',
          value: formatYen(recurring.summary.total),
          onOpen: () => router.push('/settings'),
        }]),
    {
      label: 'カードのポイント',
      period: monthLabel,
      value: `${monthlyCardPoints.toLocaleString()}pt`,
      onOpen: () => setCardRewardsOpened(true),
    },
  ];

  // 記録するのは今月の分なので、ほかの月を見ているときは出さない
  const notice = selectedMonth === getCurrentMonth() && displayRecurringTransactions.length > 0 && (
    <RecurringTransactionNotice
      recurringTransactions={displayRecurringTransactions}
      onRecord={handleRecordRecurringTransaction}
    />
  );

  const renderCards = () => {
    // 過去の分がそろうまでは金額を出さない（未取得を0円に見せない。#125）
    if (!history.ready) {
      return (
        <>
          <Paper className="ledger-card">
            <HistoryLoading />
          </Paper>
          {notice}
        </>
      );
    }
    // 使い始め。0円のカードを並べても読むものが無いので、次にすることを案内する
    if (transactions.length === 0 && history.complete) {
      return (
        <>
          <BudgetCard month={selectedMonth} pace={pace} budget={budget} />
          {notice}
          <Paper className="ledger-card" p="lg">
            <Text className="section-title" mb={6}>最初の取引を記録しましょう</Text>
            <Text fz={14} c="dimmed">
              「＋」（パソコンでは右上の「追加」）から、使ったお金を1件入れてみてください。
              上の「あと使えるお金」が減り、ここに収支と内訳が出ます。月の予算とカテゴリは設定で変えられます。
            </Text>
          </Paper>
        </>
      );
    }
    return (
      <Grid gutter="md">
        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Stack gap="md">
            <BudgetCard month={selectedMonth} pace={pace} budget={budget} />
            {notice}
            <MonthTotalsCard
              month={selectedMonth}
              overview={overview}
              onOpenIncome={incomeChartData.length > 0 ? () => setIncomeOpened(true) : undefined}
            />
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Stack gap="md">
            <ExpenseBreakdownCard
              // 月を変えたら「残りも表示」を畳み直す
              key={selectedMonth}
              categories={overview.categories}
              comparedUntilDay={overview.comparedUntilDay}
              onSelect={openCategory}
            />
            <StatLinksCard items={statLinks} />
          </Stack>
        </Grid.Col>
      </Grid>
    );
  };

  return (
    <Container size="lg">
      {/* 画面のどこを左右にスワイプしても月が変わる（カレンダーと同じ操作感） */}
      <SwipeArea enabled={isMobile} onPrevious={goPreviousMonth} onNext={goNextMonth}>
        <Stack gap="md">
          {renderCards()}
          <HistoryPartialNotice complete={history.complete} />
          <VersionDisplay />
        </Stack>
      </SwipeArea>

      <PageControls>
        <MonthNav />
        {selectedMonth !== getCurrentMonth() && (
          <Button variant="subtle" h={44} px="sm" onClick={() => setMonth(getCurrentMonth())}>
            今月に戻る
          </Button>
        )}
      </PageControls>

      {/* ============================================================
          各種モーダル
          ============================================================ */}
      <DetailModal opened={incomeOpened} onClose={() => setIncomeOpened(false)} title={`${monthLabel}の収入の内訳`}>
        <CategoryBars items={incomeChartData.map(({ name, value }) => ({ name, amount: value }))} />
      </DetailModal>

      <RecurringTransactionConfirm
        opened={recurringConfirmOpened}
        onClose={() => {
          setRecurringConfirmOpened(false);
          setSelectedRecurringTransaction(null);
        }}
        transaction={selectedRecurringTransaction}
        onConfirm={handleConfirmRecurringTransaction}
      />

      <CardRewardsDisplay
        transactions={transactions}
        selectedMonth={selectedMonth}
        opened={cardRewardsOpened}
        onClose={() => setCardRewardsOpened(false)}
      />

      <InvestmentHistoryModal
        opened={investmentHistoryOpened}
        onClose={() => setInvestmentHistoryOpened(false)}
        transactions={transactions}
        year={selectedYear}
      />

      <SavingsRateDetailModal
        opened={savingsRateDetailOpened}
        onClose={() => setSavingsRateDetailOpened(false)}
        transactions={transactions}
        year={selectedYear}
      />
    </Container>
  );
}
