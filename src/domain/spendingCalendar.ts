/**
 * 履歴のカレンダーに出す、日ごとの使った額
 *
 * 棒の高さにするのは予算に入る支出だけ（ホームの「今月あと使えるお金」と同じ数え方。domain/budget.ts）。
 * 家賃のような「予算の外」の支出を混ぜると、ほかの日の棒が見えないほど低くなるため。
 */
import { Transaction } from '@/types';
import { formatMonthLocal } from '@/utils/dateUtils';
import { isCountedInBudget } from './budget';
import { calculateMonthPace, MonthPace } from './monthOverview';
import { summarizeListTotals } from './listTotals';
import { TransactionRules } from './transactionRules';

export interface CalendarDay {
  day: number;
  /** その日の取引（渡された順） */
  transactions: Transaction[];
  /** 予算に入る支出 */
  spent: number;
  /** 支出と収入。ホームの月次集計と同じ除外ルール */
  expense: number;
  income: number;
  /** まだ来ていない日か */
  future: boolean;
  /** その日に使える目安（予算の残りを日割りした額）。今月の先の日だけ */
  allowance: number | null;
}

export interface SpendingCalendar {
  pace: MonthPace;
  /** 1日の前に空けるマスの数（日曜始まり） */
  leadingBlanks: number;
  days: CalendarDay[];
  /** いちばん高い棒の額。棒も目安も無ければ 0 */
  max: number;
}

export const calculateSpendingCalendar = (
  transactions: Transaction[],
  month: string,
  budget: number,
  rules: TransactionRules,
  today: Date = new Date()
): SpendingCalendar => {
  const pace = calculateMonthPace(transactions, month, budget, rules, today);
  const byDay = new Map<number, Transaction[]>();
  transactions.forEach((t) => {
    if (formatMonthLocal(t.date) !== month) return;
    const day = t.date.getDate();
    byDay.set(day, [...(byDay.get(day) ?? []), t]);
  });

  const days = pace.days.map(({ day }): CalendarDay => {
    const list = byDay.get(day) ?? [];
    const { expense, income } = summarizeListTotals(list, rules);
    const future = day > pace.lastDay;
    return {
      day,
      transactions: list,
      spent: list.reduce((sum, t) => (isCountedInBudget(t, rules) ? sum + t.amount : sum), 0),
      expense,
      income,
      future,
      allowance: future ? pace.perDay : null,
    };
  });

  const [year, monthNumber] = month.split('-').map(Number);
  return {
    pace,
    leadingBlanks: new Date(year, monthNumber - 1, 1).getDay(),
    days,
    max: Math.max(0, ...days.map((day) => Math.max(day.spent, day.allowance ?? 0))),
  };
};
