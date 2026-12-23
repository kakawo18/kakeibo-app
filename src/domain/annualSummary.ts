/**
 * 年次集計
 *
 * 年単位の数字（年収・年間支出・投資額・貯蓄率）はこれまで各コンポーネントの
 * useMemo に散らばっていたため、純関数としてここに集約する。
 *
 * 【重要】投資・立替金などの除外判定は必ず rules（transactionRules.ts）
 * を通すこと。カテゴリ名で分岐すると、ユーザーがリネームした瞬間に壊れる。
 *
 * 【年間支出の定義】投資は「支出」に含めない。資産が現金から証券に移っただけで
 * 消費ではないため。投資額は investment として常に別枠で返す。
 */
import { Transaction } from '@/types';
import { formatMonthLocal, getCurrentMonth, monthRange } from '@/utils/dateUtils';
import { TransactionRules } from './transactionRules';
import { GrossEstimateOptions, estimateGrossFromNet } from './tax/estimateGross';

/** 介護保険料がかかる年齢（40〜64歳。65歳からは年金からの天引きなどに変わる） */
const LONG_TERM_CARE_AGES = { from: 40, to: 64 };

/** 年額で求めた控除の合計を、推定の内訳の比率で分ける（実額の額面に合わせるとき） */
const splitDeductions = (total: number, ratio: AnnualDeductions): AnnualDeductions => {
  const base = ratio.socialInsurance + ratio.incomeTax + ratio.residentTax;
  if (base <= 0) return { socialInsurance: total, incomeTax: 0, residentTax: 0 };
  const socialInsurance = Math.round((total * ratio.socialInsurance) / base);
  const incomeTax = Math.round((total * ratio.incomeTax) / base);
  return { socialInsurance, incomeTax, residentTax: total - socialInsurance - incomeTax };
};

export interface AnnualDeductions {
  socialInsurance: number;
  incomeTax: number;
  residentTax: number;
}

export interface AnnualSummary {
  year: number;
  /** 給与収入(salary_income役割)の手取り合計 */
  salaryIncome: number;
  /** 給与以外の収入（立替回収は除く） */
  otherIncome: number;
  /** 手取り収入の合計 */
  netIncome: number;
  /** 給与の推定額面（= salaryIncome + 控除合計）。その他収入は含まない */
  estimatedGross: number;
  /** 給与収入を記録した月の数 */
  salaryMonths: number;
  /**
   * 記録が1年分そろっていない年（今年と、記録を始めた年が1月からでない場合）。
   * 額面の推定では、給与のあった月数から年額に換算した税率で控除を見積もる
   */
  isPartialYear: boolean;
  /**
   * 額面の出どころ。actual = 源泉徴収票の支払金額（記録の途中の年は月数分）。
   * actual_below_net = 支払金額が手取りより小さく使えなかった（通勤手当など課税されない分が
   * 手取りに入っていると起きる）ので推定にした
   */
  grossSource: 'estimate' | 'actual' | 'actual_below_net';
  /** 介護保険料を含めて推定した年か（生まれた年から40〜64歳） */
  includesLongTermCare: boolean;
  /** 額面推定の内訳。すべて概算（domain/tax/estimateGross.ts 参照） */
  deductions: AnnualDeductions;
  /** 年間支出（投資・立替金などを除く） */
  expense: number;
  /** 年間投資額 */
  investment: number;
  /** 手元に残った額 = 手取り − 支出 − 投資（以前の名前は balance。口座残高ではない。#123） */
  remaining: number;
  /** 貯蓄率(%) = 投資額 ÷ 給与収入。給与収入が無い年は 0 */
  savingsRate: number;
}

export interface MonthlyDetail {
  /** YYYY-MM */
  month: string;
  income: number;
  expense: number;
  investment: number;
  /** 収入 − 支出 − 投資（以前の名前は balance） */
  remaining: number;
}

export interface CategoryYoY {
  /** サブカテゴリがあればサブカテゴリ名（内訳と同じ粒度） */
  name: string;
  current: number;
  previous: number;
  /** 増減額（正 = 増えた） */
  diff: number;
  /** 増減率(%)。前年が0なら null */
  rate: number | null;
}

/** 取引のある年を新しい順に返す */
export const getAvailableYears = (transactions: Transaction[]): number[] => {
  const years = new Set<number>();
  transactions.forEach((t) => years.add(t.date.getFullYear()));
  return Array.from(years).sort((a, b) => b - a);
};

export interface AnnualSummaryOptions {
  /** 生まれた年。その年の年末に40〜64歳なら介護保険料を含める（設定の grossEstimate.birthYear） */
  birthYear?: number;
  /** 源泉徴収票の支払金額（キーは年）。設定の grossEstimate.actualGrossByYear */
  actualGrossByYear?: Record<string, number>;
  /** 今月（YYYY-MM）。テストで固定できるよう引数で受け取る */
  currentMonth?: string;
  /**
   * 記録を始めた月（YYYY-MM）。省略すると渡した取引の最も古い月。
   * 一部の期間の取引だけを渡すとき（Claude 連携）は、全期間の最初の月を渡す
   */
  recordStartMonth?: string;
}

interface YearBucket {
  salaryIncome: number;
  otherIncome: number;
  expense: number;
  investment: number;
  salaryMonths: Set<number>;
}

/**
 * 年ごとの収支サマリーを古い順に返す
 *
 * 【額面の推定】税と社会保険料は年額で累進するため、次の2点を補正する。
 * - 記録が1年分そろっていない年（今年・記録を始めた年）は、給与の手取りを
 *   給与のあった月数で年額に換算して控除の率を求め、月数分に戻す。
 *   そのまま推定すると、数か月分の手取りを「その額の年収」とみなして
 *   税率を低く見積もり、額面が実際より小さく出る。
 *   ※ 換算する月に賞与が入っていると、年額を多めに見積もる（概算）
 * - 住民税は前年・2年前の所得で決まるので、記録のある年はその年の推定額面を使う
 *   （estimateGross.ts の priorGross）。過去の年の額面はその年だけから推定した値
 *   （住民税を定常状態とみなしたもの）を使い、推定の誤差が年をまたいで積み重ならないようにする。
 *
 * 【自分に合わせる設定】（設定の grossEstimate）
 * - 生まれた年があれば、年末に40〜64歳の年は介護保険料を含める（実際は40歳になる月から）
 * - 源泉徴収票の支払金額を入力した年は、それを額面にする（記録の途中の年は月数分に按分）。
 *   内訳（社会保険料・所得税・住民税）は推定の比率で分ける。翌年・翌々年の住民税の推定にも使う
 */
export const calculateAnnualSummaries = (
  transactions: Transaction[],
  rules: TransactionRules,
  options: AnnualSummaryOptions = {}
): AnnualSummary[] => {
  const { currentMonth = getCurrentMonth(), recordStartMonth, birthYear, actualGrossByYear } = options;

  const includesLongTermCare = (year: number): boolean => {
    if (birthYear === undefined) return false;
    const age = year - birthYear;
    return age >= LONG_TERM_CARE_AGES.from && age <= LONG_TERM_CARE_AGES.to;
  };
  const taxOptionsFor = (year: number): GrossEstimateOptions => ({
    includeLongTermCare: includesLongTermCare(year),
  });
  const actualGrossOf = (year: number): number | undefined => {
    const value = actualGrossByYear?.[String(year)];
    return typeof value === 'number' && value > 0 ? value : undefined;
  };
  const byYear = new Map<number, YearBucket>();
  let earliestMonth: string | undefined;

  transactions.forEach((t) => {
    const month = formatMonthLocal(t.date);
    if (earliestMonth === undefined || month < earliestMonth) earliestMonth = month;

    const year = t.date.getFullYear();
    if (!byYear.has(year)) {
      byYear.set(year, {
        salaryIncome: 0,
        otherIncome: 0,
        expense: 0,
        investment: 0,
        salaryMonths: new Set(),
      });
    }
    const bucket = byYear.get(year)!;

    if (t.type === 'income') {
      if (rules.isExcludedFromIncome(t)) return;
      if (rules.isSalaryIncome(t)) {
        bucket.salaryIncome += t.amount;
        bucket.salaryMonths.add(t.date.getMonth());
      } else {
        bucket.otherIncome += t.amount;
      }
      return;
    }

    // 投資は支出ではなく資産移動として別枠で集計する
    if (rules.isInvestment(t)) {
      bucket.investment += t.amount;
      return;
    }
    if (!rules.isExcludedFromExpense(t)) {
      bucket.expense += t.amount;
    }
  });

  const startMonth = recordStartMonth ?? earliestMonth ?? currentMonth;
  const currentYear = Number(currentMonth.slice(0, 4));

  const isPartialYear = (year: number): boolean =>
    year >= currentYear || `${year}-01` < startMonth;

  /** 年額に換算した給与の手取り（記録が1年分そろっていない年だけ換算する） */
  const annualizedSalary = (year: number, bucket: YearBucket): number => {
    const months = bucket.salaryMonths.size;
    return isPartialYear(year) && months > 0 && months < 12
      ? (bucket.salaryIncome * 12) / months
      : bucket.salaryIncome;
  };

  // 住民税の元にする、各年の額面（年額）。源泉徴収票の支払金額があればそれ、
  // 無ければその年の手取りだけから推定する
  const standaloneGross = new Map<number, number>();
  byYear.forEach((bucket, year) => {
    standaloneGross.set(
      year,
      actualGrossOf(year) ??
        estimateGrossFromNet(annualizedSalary(year, bucket), year, taxOptionsFor(year)).gross
    );
  });
  // 記録の無い年でも、支払金額を入力していれば住民税の元に使う
  Object.keys(actualGrossByYear ?? {}).forEach((key) => {
    const year = Number(key);
    const actual = actualGrossOf(year);
    if (actual !== undefined && !standaloneGross.has(year)) standaloneGross.set(year, actual);
  });

  return Array.from(byYear.entries())
    .map(([year, bucket]) => {
      const annualNet = annualizedSalary(year, bucket);
      const annual = estimateGrossFromNet(annualNet, year, {
        ...taxOptionsFor(year),
        priorGross: {
          oneYearBefore: standaloneGross.get(year - 1),
          twoYearsBefore: standaloneGross.get(year - 2),
        },
      });
      // 年額で求めた控除を、記録のある月の分に戻す
      const share = annualNet > 0 ? bucket.salaryIncome / annualNet : 0;
      let deductions: AnnualDeductions = {
        socialInsurance: Math.round(annual.socialInsurance * share),
        incomeTax: Math.round(annual.incomeTax * share),
        residentTax: Math.round(annual.residentTax * share),
      };
      let grossSource: AnnualSummary['grossSource'] = 'estimate';

      // 源泉徴収票の支払金額があれば、それを額面にする（記録の途中の年は月数分）
      const actual = actualGrossOf(year);
      if (actual !== undefined && bucket.salaryIncome > 0) {
        const actualTotal = Math.round(actual * share) - bucket.salaryIncome;
        if (actualTotal >= 0) {
          deductions = splitDeductions(actualTotal, deductions);
          grossSource = 'actual';
        } else {
          grossSource = 'actual_below_net';
        }
      }
      const netIncome = bucket.salaryIncome + bucket.otherIncome;

      return {
        year,
        salaryIncome: bucket.salaryIncome,
        otherIncome: bucket.otherIncome,
        netIncome,
        estimatedGross:
          bucket.salaryIncome +
          deductions.socialInsurance +
          deductions.incomeTax +
          deductions.residentTax,
        salaryMonths: bucket.salaryMonths.size,
        isPartialYear: isPartialYear(year),
        grossSource,
        includesLongTermCare: includesLongTermCare(year),
        deductions,
        expense: bucket.expense,
        investment: bucket.investment,
        remaining: netIncome - bucket.expense - bucket.investment,
        savingsRate:
          bucket.salaryIncome > 0 ? (bucket.investment / bucket.salaryIncome) * 100 : 0,
      };
    })
    .sort((a, b) => a.year - b.year);
};

/** 指定年の投資額・給与収入・貯蓄率 */
export interface YearlySavings {
  investment: number;
  salaryIncome: number;
  /** 投資 ÷ 給与収入 × 100。給与収入が0なら0 */
  savingsRate: number;
}

/**
 * 指定年の投資額と貯蓄率（ホームのタイル用）
 *
 * 定義は calculateAnnualSummaries と同じ（貯蓄率 = 投資 ÷ 給与収入）。
 * 額面の推定などをしない分、軽い。以前はホームの画面の中で計算していた（#123）
 */
export const calculateYearlySavings = (
  transactions: Transaction[],
  rules: TransactionRules,
  year: number
): YearlySavings => {
  let investment = 0;
  let salaryIncome = 0;
  for (const t of transactions) {
    if (t.date.getFullYear() !== year) continue;
    if (t.type === 'expense' && rules.isInvestment(t)) investment += t.amount;
    if (t.type === 'income' && !rules.isExcludedFromIncome(t) && rules.isSalaryIncome(t)) {
      salaryIncome += t.amount;
    }
  }
  return {
    investment,
    salaryIncome,
    savingsRate: salaryIncome > 0 ? (investment / salaryIncome) * 100 : 0,
  };
};

export interface SavingsDetail extends YearlySavings {
  /** 給与収入の内訳（サブカテゴリごと） */
  salaryBreakdown: { name: string; amount: number }[];
  /** 給与か投資のある月（新しい順）。給与の無い月は率を計算できないので null */
  months: { month: string; salaryIncome: number; investment: number; savingsRate: number | null }[];
}

/**
 * 指定年の貯蓄率の内訳（ホームの詳細画面用）
 *
 * 合計は calculateYearlySavings と同じ定義。
 * @param subcategoryOrder 給与の内訳を並べる順。ここに無い名前は「その他」にまとめて最後に置く
 */
export const calculateSavingsDetail = (
  transactions: Transaction[],
  rules: TransactionRules,
  year: number,
  subcategoryOrder: string[]
): SavingsDetail => {
  const ofYear = transactions.filter((t) => t.date.getFullYear() === year);
  const breakdown = new Map(subcategoryOrder.map((name) => [name, 0]));
  const byMonth = new Map<string, { salaryIncome: number; investment: number }>();

  ofYear.forEach((t) => {
    const isSalary = t.type === 'income' && !rules.isExcludedFromIncome(t) && rules.isSalaryIncome(t);
    const isInvestment = t.type === 'expense' && rules.isInvestment(t);
    if (!isSalary && !isInvestment) return;

    const month = formatMonthLocal(t.date);
    const totals = byMonth.get(month) ?? { salaryIncome: 0, investment: 0 };
    if (isSalary) {
      totals.salaryIncome += t.amount;
      // 改名前の名前で記録された取引も今の名前で数える（#97）
      const name = rules.subcategoryName(t);
      const key = name && subcategoryOrder.includes(name) ? name : 'その他';
      breakdown.set(key, (breakdown.get(key) ?? 0) + t.amount);
    } else {
      totals.investment += t.amount;
    }
    byMonth.set(month, totals);
  });

  return {
    ...calculateYearlySavings(ofYear, rules, year),
    salaryBreakdown: Array.from(breakdown, ([name, amount]) => ({ name, amount })).filter(({ amount }) => amount > 0),
    months: Array.from(byMonth, ([month, totals]) => ({
      month,
      ...totals,
      savingsRate: totals.salaryIncome > 0 ? (totals.investment / totals.salaryIncome) * 100 : null,
    })).sort((a, b) => b.month.localeCompare(a.month)),
  };
};

export interface YearlyInvestment {
  total: number;
  /** カテゴリ（サブカテゴリがあればサブカテゴリ）ごとの額。大きい順 */
  byCategory: { name: string; amount: number }[];
  /** 投資した月（新しい順）と、その月の取引（新しい順） */
  months: { month: string; total: number; transactions: Transaction[] }[];
}

/** 指定年の投資の合計・内訳・月ごとの記録（ホームの詳細画面用） */
export const calculateYearlyInvestment = (
  transactions: Transaction[],
  rules: TransactionRules,
  year: number
): YearlyInvestment => {
  const byCategory = new Map<string, number>();
  const byMonth = new Map<string, Transaction[]>();
  let total = 0;

  transactions
    .filter((t) => t.date.getFullYear() === year && t.type === 'expense' && rules.isInvestment(t))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .forEach((t) => {
      total += t.amount;
      const name = rules.chartKey(t);
      byCategory.set(name, (byCategory.get(name) ?? 0) + t.amount);
      const month = formatMonthLocal(t.date);
      byMonth.set(month, [...(byMonth.get(month) ?? []), t]);
    });

  return {
    total,
    byCategory: Array.from(byCategory, ([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
    // 取引を新しい順に見ているので、月も新しい順に並ぶ
    months: Array.from(byMonth, ([month, items]) => ({
      month,
      total: items.reduce((sum, t) => sum + t.amount, 0),
      transactions: items,
    })),
  };
};

/** 指定年の月別内訳を1〜12月ぶん返す（データの無い月も0で埋める） */
export const calculateMonthlyDetail = (
  transactions: Transaction[],
  year: number,
  rules: TransactionRules
): MonthlyDetail[] => {
  const months: MonthlyDetail[] = Array.from({ length: 12 }, (_, index) => ({
    month: `${year}-${String(index + 1).padStart(2, '0')}`,
    income: 0,
    expense: 0,
    investment: 0,
    remaining: 0,
  }));

  transactions.forEach((t) => {
    if (t.date.getFullYear() !== year) return;
    const detail = months[t.date.getMonth()];

    if (t.type === 'income') {
      if (!rules.isExcludedFromIncome(t)) detail.income += t.amount;
      return;
    }
    if (rules.isInvestment(t)) {
      detail.investment += t.amount;
      return;
    }
    if (!rules.isExcludedFromExpense(t)) detail.expense += t.amount;
  });

  months.forEach((detail) => {
    detail.remaining = detail.income - detail.expense - detail.investment;
  });

  return months;
};

/**
 * 記録開始からの投資額（元本）の累計を月次で返す
 *
 * 最初の投資の月から「最後の投資の月か今月の遅い方」までを連続で並べ、
 * 投資しなかった月は直前の累計を保つ（#118）。以前は投資した月だけを並べて
 * いたので、間隔が不均一でも等間隔に描かれ、投資していない期間にも
 * 増えているように見えていた。
 *
 * @param currentMonth 今月（YYYY-MM）。テストで固定できるよう引数で受け取る
 */
export const calculateCumulativeInvestment = (
  transactions: Transaction[],
  rules: TransactionRules,
  currentMonth: string = getCurrentMonth()
): { month: string; cumulative: number }[] => {
  const byMonth = new Map<string, number>();

  transactions.forEach((t) => {
    if (t.type !== 'expense' || !rules.isInvestment(t)) return;
    const month = formatMonthLocal(t.date);
    byMonth.set(month, (byMonth.get(month) ?? 0) + t.amount);
  });

  if (byMonth.size === 0) return [];

  const recorded = Array.from(byMonth.keys()).sort();
  const last = recorded[recorded.length - 1];
  const end = last > currentMonth ? last : currentMonth;

  let cumulative = 0;
  return monthRange(recorded[0], end).map((month) => {
    cumulative += byMonth.get(month) ?? 0;
    return { month, cumulative };
  });
};

/** 指定年とその前年のカテゴリ別支出を比較し、増減額の大きい順に返す */
export const calculateCategoryYoY = (
  transactions: Transaction[],
  year: number,
  rules: TransactionRules
): CategoryYoY[] => {
  const current = new Map<string, number>();
  const previous = new Map<string, number>();

  transactions.forEach((t) => {
    if (t.type !== 'expense' || rules.isExcludedFromExpense(t)) return;

    const transactionYear = t.date.getFullYear();
    const target =
      transactionYear === year ? current : transactionYear === year - 1 ? previous : null;
    if (!target) return;

    const key = rules.chartKey(t);
    target.set(key, (target.get(key) ?? 0) + t.amount);
  });

  const names = new Set([...current.keys(), ...previous.keys()]);

  return Array.from(names)
    .map((name) => {
      const currentAmount = current.get(name) ?? 0;
      const previousAmount = previous.get(name) ?? 0;
      return {
        name,
        current: currentAmount,
        previous: previousAmount,
        diff: currentAmount - previousAmount,
        rate:
          previousAmount > 0
            ? ((currentAmount - previousAmount) / previousAmount) * 100
            : null,
      };
    })
    .filter((entry) => entry.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
};
