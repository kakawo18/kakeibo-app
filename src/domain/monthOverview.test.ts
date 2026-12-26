import { describe, expect, it } from 'vitest';
import { testRules as rules, tx } from '@/test/fixtures';
import { calculateBudgetUsage } from '@/domain/budget';
import {
  calculateMonthOverview,
  calculateMonthPace,
  calculateRemainingAfter,
  expensesInCategory,
  paceOnDay,
  withoutComparison,
} from '@/domain/monthOverview';

const transactions = [
  tx('2026-11-10', 'expense', 8_000, '食費'),
  tx('2026-11-28', 'expense', 5_000, '食費'),
  tx('2026-11-27', 'expense', 62_000, '固定費', { subcategory: '家賃' }),
  tx('2026-11-25', 'income', 250_000, '給与'),
  tx('2026-12-02', 'expense', 9_000, '食費'),
  tx('2026-12-22', 'expense', 1_000, '食費', { subcategory: '外食' }),
  tx('2026-12-05', 'expense', 62_000, '固定費', { subcategory: '家賃' }),
  tx('2026-12-08', 'expense', 30_000, '投資'),
  tx('2026-12-30', 'expense', 700, '食費'),
];
const today = new Date(2026, 11, 22, 9);

describe('calculateMonthPace（今月あと使えるお金）', () => {
  it('今月は今日まで数え、残りを今日を含む日数で割る', () => {
    const pace = calculateMonthPace(transactions, '2026-12', 100_000, rules, today);
    // 家賃（「予算の外」の役割）と投資、先の日付の取引は数えない
    expect(pace).toMatchObject({ period: 'current', lastDay: 22, daysInMonth: 31, spent: 10_000, remaining: 90_000 });
    expect(pace.perDay).toBe(9_000); // 22〜31日の10日
    expect(pace.idealDiff).toBe(10_000 - 70_967);
    expect(pace.days[21]).toMatchObject({ day: 22, cumulative: 10_000 });
    expect(pace.days[22].cumulative).toBeNull();
    expect(pace.days[30].ideal).toBeCloseTo(100_000);
    expect(pace.spent).toBe(calculateBudgetUsage(transactions, '2026-12', 100_000, rules, today).paceExpense);
  });

  it('選んだ日までの額・その日の支出・その日までの理想との差を出す', () => {
    const pace = calculateMonthPace(transactions, '2026-12', 100_000, rules, today);
    expect(paceOnDay(pace, 100_000, 2)).toEqual({ day: 2, cumulative: 9_000, spentOnDay: 9_000, idealDiff: 9_000 - 6_451 });
    expect(paceOnDay(pace, 100_000, 21)).toMatchObject({ cumulative: 9_000, spentOnDay: 0 });
    // 今日を選んだときは、選んでいないときの表示と同じ差になる
    expect(paceOnDay(pace, 100_000, 22)?.idealDiff).toBe(pace.idealDiff);
    // まだ来ていない日は選べない。予算が無ければ理想との差は出さない
    expect(paceOnDay(pace, 100_000, 23)).toBeNull();
    expect(paceOnDay(pace, 0, 2)?.idealDiff).toBeNull();
  });

  it('予算を超えたら残りは負で、1日あたりは出さない', () => {
    const pace = calculateMonthPace(transactions, '2026-12', 8_000, rules, today);
    expect(pace.remaining).toBe(-2_000);
    expect(pace.perDay).toBeNull();
  });

  it('過去の月は月末まで数え、日割りとの比較は出さない。先の月は実績なし', () => {
    const past = calculateMonthPace(transactions, '2026-11', 100_000, rules, today);
    expect(past).toMatchObject({ period: 'past', spent: 13_000, remaining: 87_000, perDay: null, idealDiff: null });
    const future = calculateMonthPace(transactions, '2027-01', 100_000, rules, today);
    expect(future).toMatchObject({ period: 'future', lastDay: 0, spent: 0, remaining: 100_000 });
    expect(future.days.every((d) => d.cumulative === null)).toBe(true);
  });
});

describe('calculateMonthOverview（収支と前月との差）', () => {
  it('今月の途中は、前月の同じ日までと比べる', () => {
    const overview = calculateMonthOverview(transactions, '2026-12', rules, today);
    expect(overview.totals).toEqual({ income: 0, expense: 72_700, net: -72_700 });
    expect(overview.comparedUntilDay).toBe(22);
    // 12/22 まで 72,000 − 11/22 まで 8,000。25日の給与・27日の家賃は比べる範囲に入らない
    expect(overview.diff).toEqual({ income: 0, expense: 64_000, net: -64_000 });
  });

  it('カテゴリは額の大きい順で、予算の外は後ろ。差もカテゴリごとに出す', () => {
    const { categories } = calculateMonthOverview(transactions, '2026-12', rules, today);
    expect(categories).toEqual([
      { name: '食費', amount: 9_700, diff: 1_000, outsideBudget: false },
      { name: '外食', amount: 1_000, diff: 1_000, outsideBudget: false },
      { name: '家賃', amount: 62_000, diff: 62_000, outsideBudget: true },
    ]);
  });

  it('過ぎた月と月末日は、1か月分どうしを比べる', () => {
    const afterwards = calculateMonthOverview(transactions, '2026-12', rules, new Date(2027, 0, 5));
    expect(afterwards.comparedUntilDay).toBeNull();
    expect(afterwards.diff).toEqual({ income: -250_000, expense: -2_300, net: -247_700 });
    expect(calculateMonthOverview(transactions, '2026-12', rules, new Date(2026, 11, 31)).comparedUntilDay).toBeNull();
  });

  it('前月の記録が無いとき、先の月を見ているときは差を出さない', () => {
    expect(calculateMonthOverview(transactions, '2027-01', rules, today).diff).toBeNull();
    const overview = calculateMonthOverview(transactions, '2026-11', rules, today);
    expect(overview.diff).toBeNull();
    expect(overview.categories.every((c) => c.diff === null)).toBe(true);
  });

  it('前月の取引がそろっていないときは、額はそのままで差だけを除く', () => {
    const overview = calculateMonthOverview(transactions, '2026-12', rules, today);
    const partial = withoutComparison(overview);
    expect(partial).toMatchObject({ totals: overview.totals, diff: null, comparedUntilDay: null });
    expect(partial.categories.map(({ name, amount, diff }) => [name, amount, diff])).toEqual(
      overview.categories.map(({ name, amount }) => [name, amount, null])
    );
  });
});

describe('expensesInCategory（内訳から開く取引）', () => {
  it('合計が、内訳に出ている額と同じになる', () => {
    const { categories } = calculateMonthOverview(transactions, '2026-12', rules, today);
    categories.forEach(({ name, amount }) => {
      const list = expensesInCategory(transactions, '2026-12', name, rules);
      expect(list.reduce((sum, t) => sum + t.amount, 0)).toBe(amount);
    });
  });

  it('同じ名前でも、収入・ほかの月・支出に数えない取引は入れない', () => {
    const list = [
      tx('2026-12-02', 'expense', 100, '食費'),
      tx('2026-12-02', 'income', 200, '食費'),
      tx('2026-11-30', 'expense', 300, '食費'),
      tx('2026-12-02', 'expense', 400, '食費', { affectsExpense: false }),
      tx('2026-12-02', 'expense', 500, '食費', { subcategory: '外食' }),
    ];
    expect(expensesInCategory(list, '2026-12', '食費', rules).map((t) => t.amount)).toEqual([100]);
    expect(expensesInCategory(list, '2026-12', '外食', rules).map((t) => t.amount)).toEqual([500]);
  });
});

describe('calculateRemainingAfter（記録したあとの残り）', () => {
  const after = (draft: ReturnType<typeof tx>) =>
    calculateRemainingAfter(transactions, draft, 100_000, rules, today);

  it('予算の対象になる今月の支出だけ、残りから引く', () => {
    expect(after(tx('2026-12-22', 'expense', 1_280, '食費'))).toBe(88_720);
    expect(after(tx('2026-12-01', 'expense', 95_000, '食費'))).toBe(-5_000);
  });

  it('予算に関わらない取引では出さない', () => {
    expect(after(tx('2026-12-22', 'income', 1_280, '給与'))).toBeNull();
    expect(after(tx('2026-12-22', 'expense', 1_280, '投資'))).toBeNull();
    expect(after(tx('2026-12-22', 'expense', 1_280, '固定費', { subcategory: '家賃' }))).toBeNull();
    expect(after(tx('2026-11-30', 'expense', 1_280, '食費'))).toBeNull();
    expect(after(tx('2026-12-23', 'expense', 1_280, '食費'))).toBeNull();
  });
});
