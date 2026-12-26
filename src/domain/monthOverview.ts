/**
 * ホームに出す「選んだ月」の集計
 *
 * - calculateMonthPace: 予算の残りと、日ごとの累計（支出ペースのグラフ）
 * - paceOnDay: グラフで選んだ日までの額と、その日の支出
 * - calculateRemainingAfter: 入力中の取引を記録したあとの予算の残り
 * - calculateMonthOverview: 収入・支出・収支とカテゴリ別の支出、前月との差
 * - expensesInCategory: カテゴリ別の支出の1つに入っている取引
 *
 * 前月との差は、今月なら「前月の同じ日まで」と比べる。月の途中の額を前月の1か月分と比べると、
 * 月末になるまで必ず「前月より少ない」と出てしまうため。過ぎた月は1か月分どうしを比べる。
 */
import { Transaction } from '@/types';
import { formatMonthLocal, getPreviousMonthFromCurrent } from '@/utils/dateUtils';
import { isCountedInBudget } from './budget';
import { TransactionRules } from './transactionRules';

export type MonthPeriod = 'past' | 'current' | 'future';

const daysIn = (month: string): number => {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber, 0).getDate();
};

const periodOf = (month: string, today: Date): MonthPeriod => {
  const current = formatMonthLocal(today);
  if (month === current) return 'current';
  return month < current ? 'past' : 'future';
};

export interface MonthPace {
  period: MonthPeriod;
  daysInMonth: number;
  /** 実績を描く最後の日（今月は今日、過去は月末、先の月は0） */
  lastDay: number;
  /** 予算の対象になる支出の合計（今月は今日まで。domain/budget.ts と同じ数え方） */
  spent: number;
  /** 予算 − 支出。超えていれば負 */
  remaining: number;
  /** 残りを、今日を含めた残り日数で割った額。今月で残りがあるときだけ */
  perDay: number | null;
  /** 支出 − 今日までの理想（予算を日割りした額）。今月だけ */
  idealDiff: number | null;
  days: { day: number; cumulative: number | null; ideal: number }[];
}

export const calculateMonthPace = (
  transactions: Transaction[],
  month: string,
  budget: number,
  rules: TransactionRules,
  today: Date = new Date()
): MonthPace => {
  const period = periodOf(month, today);
  const daysInMonth = daysIn(month);
  const lastDay = period === 'current' ? today.getDate() : period === 'past' ? daysInMonth : 0;

  const perDayTotals = new Map<number, number>();
  transactions.forEach((t) => {
    if (formatMonthLocal(t.date) !== month || !isCountedInBudget(t, rules)) return;
    const day = t.date.getDate();
    perDayTotals.set(day, (perDayTotals.get(day) ?? 0) + t.amount);
  });

  let spent = 0;
  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const actual = day <= lastDay;
    if (actual) spent += perDayTotals.get(day) ?? 0;
    return { day, cumulative: actual ? spent : null, ideal: (budget / daysInMonth) * day };
  });

  const remaining = budget - spent;
  const isCurrent = period === 'current';
  return {
    period,
    daysInMonth,
    lastDay,
    spent,
    remaining,
    perDay: isCurrent && remaining > 0 ? Math.floor(remaining / (daysInMonth - lastDay + 1)) : null,
    idealDiff: isCurrent && budget > 0 ? spent - Math.floor((budget / daysInMonth) * lastDay) : null,
    days,
  };
};

export interface DayPace {
  day: number;
  /** その日までの合計 */
  cumulative: number;
  /** その日だけの支出 */
  spentOnDay: number;
  /** その日までの合計 − その日までの理想。予算が無ければ null */
  idealDiff: number | null;
}

/** グラフで選んだ日の額。実績の無い日（まだ来ていない日）は null */
export const paceOnDay = (pace: MonthPace, budget: number, day: number): DayPace | null => {
  const cumulative = pace.days[day - 1]?.cumulative ?? null;
  if (cumulative === null) return null;
  return {
    day,
    cumulative,
    spentOnDay: cumulative - (pace.days[day - 2]?.cumulative ?? 0),
    idealDiff: budget > 0 ? cumulative - Math.floor((budget / pace.daysInMonth) * day) : null,
  };
};

/**
 * 入力中の取引を記録したあとの、今月の予算の残り
 *
 * 予算に関わらない取引（収入・投資・予算の外・今月の今日までではない日付）は null。
 * 編集のときは、直す前の取引を除いた一覧を渡す。
 */
export const calculateRemainingAfter = (
  transactions: Transaction[],
  draft: Transaction,
  budget: number,
  rules: TransactionRules,
  today: Date = new Date()
): number | null => {
  const month = formatMonthLocal(today);
  const counted =
    formatMonthLocal(draft.date) === month &&
    draft.date.getDate() <= today.getDate() &&
    isCountedInBudget(draft, rules);
  if (!counted) return null;
  return calculateMonthPace(transactions, month, budget, rules, today).remaining - draft.amount;
};

export interface MonthTotals {
  income: number;
  expense: number;
  net: number;
}

export interface CategoryAmount {
  /** 分類の名前（サブカテゴリ優先、今の名前） */
  name: string;
  amount: number;
  /** 前月との差。前月の記録が無ければ null */
  diff: number | null;
  /** 予算の対象にならない支出（家賃など「予算の外」の役割） */
  outsideBudget: boolean;
}

export interface MonthOverview {
  totals: MonthTotals;
  /** 前月との差。前月の記録が無いとき、先の月を見ているときは null */
  diff: MonthTotals | null;
  /** 前月の何日までと比べたか。1か月分どうしなら null */
  comparedUntilDay: number | null;
  /** 支出のカテゴリ別。額の大きい順で、予算の外は後ろにまとめる */
  categories: CategoryAmount[];
}

const summarize = (transactions: Transaction[], rules: TransactionRules) => {
  const totals: MonthTotals = { income: 0, expense: 0, net: 0 };
  const categories = new Map<string, { name: string; outsideBudget: boolean; amount: number }>();
  transactions.forEach((t) => {
    if (t.type === 'income') {
      if (!rules.isExcludedFromIncome(t)) totals.income += t.amount;
      return;
    }
    if (rules.isExcludedFromExpense(t)) return;
    totals.expense += t.amount;
    const name = rules.chartKey(t);
    const outsideBudget = rules.isExcludedFromPace(t);
    const key = `${outsideBudget}:${name}`;
    const entry = categories.get(key) ?? { name, outsideBudget, amount: 0 };
    entry.amount += t.amount;
    categories.set(key, entry);
  });
  totals.net = totals.income - totals.expense;
  return { totals, categories };
};

export const calculateMonthOverview = (
  transactions: Transaction[],
  month: string,
  rules: TransactionRules,
  today: Date = new Date()
): MonthOverview => {
  const previousMonth = getPreviousMonthFromCurrent(month);
  const ofMonth = (target: string) => transactions.filter((t) => formatMonthLocal(t.date) === target);
  const current = ofMonth(month);
  const previous = ofMonth(previousMonth);

  // 今月の途中だけ、日をそろえて比べる。月末日は1か月分どうしで比べる（前月のほうが長くても落とさない）
  const period = periodOf(month, today);
  const untilDay =
    period === 'current' && today.getDate() < daysIn(month) ? today.getDate() : null;
  const upTo = (list: Transaction[]) =>
    untilDay === null ? list : list.filter((t) => t.date.getDate() <= untilDay);

  const { totals, categories } = summarize(current, rules);
  // まだ来ていない月は記録が無くて当たり前なので、前月と比べない
  const comparable = previous.length > 0 && period !== 'future';
  const base = comparable ? summarize(upTo(previous), rules) : null;
  const compared = untilDay === null ? { totals, categories } : summarize(upTo(current), rules);

  return {
    totals,
    diff: base && {
      income: compared.totals.income - base.totals.income,
      expense: compared.totals.expense - base.totals.expense,
      net: compared.totals.net - base.totals.net,
    },
    comparedUntilDay: base ? untilDay : null,
    categories: Array.from(categories, ([key, entry]) => ({
      ...entry,
      diff: base
        ? (compared.categories.get(key)?.amount ?? 0) - (base.categories.get(key)?.amount ?? 0)
        : null,
    })).sort((a, b) => Number(a.outsideBudget) - Number(b.outsideBudget) || b.amount - a.amount),
  };
};

/** カテゴリ別の支出（categories）のうち、name の額に入っている取引 */
export const expensesInCategory = (
  transactions: Transaction[],
  month: string,
  name: string,
  rules: TransactionRules
): Transaction[] =>
  transactions.filter(
    (t) =>
      t.type === 'expense' &&
      formatMonthLocal(t.date) === month &&
      !rules.isExcludedFromExpense(t) &&
      rules.chartKey(t) === name
  );

/** 前月との差を除く。前月の取引がそろっていないときは、差が実際と違う額になるため */
export const withoutComparison = (overview: MonthOverview): MonthOverview => ({
  ...overview,
  diff: null,
  comparedUntilDay: null,
  categories: overview.categories.map((category) => ({ ...category, diff: null })),
});
