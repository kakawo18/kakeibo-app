'use client';

/**
 * ホームに表示する数値を組み立てるフック（#124）
 *
 * 計算そのものは src/domain の純関数。ここは Context のデータと選択中の月を渡して
 * 画面に必要な形にまとめるだけで、表示（JSX）は持たない。
 */
import { useMemo } from 'react';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useRecurringTransactions } from '@/contexts/RecurringTransactionsContext';
import { calculateCategoryChartData } from '@/domain/calculations';
import { DEFAULT_MONTHLY_BUDGET } from '@/domain/budget';
import { calculateMonthOverview, calculateMonthPace, withoutComparison } from '@/domain/monthOverview';
import { calculateYearlySavings } from '@/domain/annualSummary';
import { calculateMonthlyCardRewards } from '@/domain/cardRewards';
import { shouldShowRecurring } from '@/domain/recurring';
import { formatMonthLocal } from '@/utils/dateUtils';

/** @param comparable 前月の取引がそろっているか。欠けているあいだは前月との差を出さない */
export const useDashboardData = (selectedMonth: string, selectedYear: number, comparable: boolean) => {
  const { transactions } = useTransactions();
  const { rules, settings, paymentMethods } = useSettings();
  const budget = settings?.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET;
  const { recurringTransactions } = useRecurringTransactions();

  // 予算の残りと支出のペース
  const pace = useMemo(
    () => calculateMonthPace(transactions, selectedMonth, budget, rules),
    [transactions, selectedMonth, budget, rules]
  );

  // 収入・支出・収支、カテゴリ別の支出と、前月との差
  const overview = useMemo(
    () => {
      const result = calculateMonthOverview(transactions, selectedMonth, rules);
      return comparable ? result : withoutComparison(result);
    },
    [transactions, selectedMonth, rules, comparable]
  );

  const selectedMonthTransactions = useMemo(() =>
    transactions.filter(t => formatMonthLocal(t.date) === selectedMonth),
    [transactions, selectedMonth]
  );

  const incomeChartData = useMemo(() =>
    calculateCategoryChartData(selectedMonthTransactions, 'income', rules),
    [selectedMonthTransactions, rules]
  );

  // 年間の投資額と貯蓄率（計算は domain/annualSummary.ts）
  const savingsData = useMemo(
    () => calculateYearlySavings(transactions, rules, selectedYear),
    [transactions, selectedYear, rules]
  );

  const monthlyCardPoints = useMemo(
    () => calculateMonthlyCardRewards(selectedMonthTransactions, paymentMethods).totalPoints,
    [selectedMonthTransactions, paymentMethods]
  );

  // 実行日を過ぎて、今月まだ記録していない定期取引
  const displayRecurringTransactions = useMemo(
    () => recurringTransactions.filter((item) => item.isEnabled && shouldShowRecurring(item, transactions)),
    [recurringTransactions, transactions]
  );

  return {
    transactions,
    budget,
    pace,
    overview,
    incomeChartData,
    savingsData,
    monthlyCardPoints,
    displayRecurringTransactions,
  };
};
