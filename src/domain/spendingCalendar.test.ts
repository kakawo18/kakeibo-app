import { describe, expect, it } from 'vitest';
import { testRules as rules, tx } from '@/test/fixtures';
import { calculateSpendingCalendar } from './spendingCalendar';

const today = new Date(2026, 11, 18, 9);
const calendar = (list: Parameters<typeof calculateSpendingCalendar>[0], month = '2026-12', budget = 100_000) =>
  calculateSpendingCalendar(list, month, budget, rules, today);

describe('calculateSpendingCalendar', () => {
  it('棒は予算に入る支出だけで、家賃・投資・収入は入れない', () => {
    const { days, max } = calendar([
      tx('2026-12-01', 'expense', 78_000, '固定費', { subcategory: '家賃' }),
      tx('2026-12-01', 'expense', 500, '食費'),
      tx('2026-12-03', 'expense', 30_000, '投資'),
      tx('2026-12-10', 'income', 285_000, '給与'),
    ]);
    expect(days[0]).toMatchObject({ day: 1, spent: 500, expense: 78_500, income: 0, future: false });
    expect(days[2]).toMatchObject({ spent: 0, expense: 0 });
    expect(days[2].transactions).toHaveLength(1);
    expect(days[9]).toMatchObject({ spent: 0, income: 285_000 });
    // 先の日の目安（99,500円を14日で割った額）のほうが高い
    expect(max).toBe(7_107);
  });

  it('使える目安は今月の明日からの日だけに付け、ホームの「1日あたり」と同じ額にする', () => {
    const { days, pace } = calendar([tx('2026-12-02', 'expense', 44_000, '食費')]);
    expect(pace.perDay).toBe(4_000);
    expect(days[17]).toMatchObject({ day: 18, future: false, allowance: null });
    expect(days[18]).toMatchObject({ day: 19, future: true, allowance: 4_000 });
  });

  it('予算を超えた月・終わった月・先の月には目安を付けない', () => {
    const over = [tx('2026-12-02', 'expense', 120_000, '食費')];
    expect(calendar(over).days.every((day) => day.allowance === null)).toBe(true);
    expect(calendar([], '2026-11').days.some((day) => day.future || day.allowance !== null)).toBe(false);
    expect(calendar([], '2027-01').days.every((day) => day.future && day.allowance === null)).toBe(true);
    expect(calendar([], '2026-11').max).toBe(0);
  });

  it('ほかの月の取引を入れず、日数と1日の曜日をそろえる', () => {
    const { days, leadingBlanks } = calendar([tx('2026-11-30', 'expense', 900, '食費')]);
    expect(days).toHaveLength(31);
    expect(days.every((day) => day.transactions.length === 0)).toBe(true);
    expect(leadingBlanks).toBe(2); // 2026年12月1日は火曜
    expect(calendar([], '2026-02').leadingBlanks).toBe(0); // 日曜
  });

  it('先の日付で記録した取引は、その日の棒に出す', () => {
    const { days } = calendar([tx('2026-12-24', 'expense', 6_000, '食費')]);
    expect(days[23]).toMatchObject({ future: true, spent: 6_000 });
  });
});
