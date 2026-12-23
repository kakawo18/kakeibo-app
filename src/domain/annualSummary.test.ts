import { describe, expect, it } from 'vitest';
import { testRules as rules, tx } from '@/test/fixtures';
import {
  calculateAnnualSummaries,
  calculateCategoryYoY,
  calculateCumulativeInvestment,
  calculateMonthlyDetail,
  calculateSavingsDetail,
  calculateYearlyInvestment,
  calculateYearlySavings,
  getAvailableYears,
} from '@/domain/annualSummary';
import { estimateGrossFromNet } from '@/domain/tax/estimateGross';

const transactions = [
  tx('2025-06-25', 'income', 250_000, '給与', { subcategory: '給料' }),
  tx('2025-06-10', 'expense', 50_000, '食費'),
  tx('2026-01-25', 'income', 300_000, '給与', { subcategory: '給料' }),
  tx('2026-06-30', 'income', 500_000, '給与', { subcategory: '賞与' }),
  tx('2026-03-01', 'income', 20_000, 'その他', { subcategory: '配当収入' }),
  tx('2026-03-02', 'income', 8_000, '立替回収'),
  tx('2026-02-10', 'expense', 70_000, '食費'),
  tx('2026-02-11', 'expense', 100_000, '投資'),
  tx('2026-02-12', 'expense', 60_000, '固定費', { subcategory: '積立NISA' }),
  tx('2026-02-13', 'expense', 8_000, '立替'),
  tx('2026-02-14', 'expense', 9_999, '食費', { affectsExpense: false }),
];

describe('getAvailableYears', () => {
  it('取引のある年を新しい順に返す', () => {
    expect(getAvailableYears(transactions)).toEqual([2026, 2025]);
  });
});

describe('calculateAnnualSummaries', () => {
  const [y2025, y2026] = calculateAnnualSummaries(transactions, rules, { currentMonth: '2026-12' });

  it('給与とそれ以外の収入を分け、立替回収は収入に含めない', () => {
    expect(y2026.salaryIncome).toBe(800_000);
    expect(y2026.otherIncome).toBe(20_000);
    expect(y2026.netIncome).toBe(820_000);
  });

  it('投資は支出と別枠で集計する（カテゴリの役割でもサブカテゴリの役割でも）', () => {
    expect(y2026.investment).toBe(160_000);
    expect(y2026.expense).toBe(70_000);
  });

  it('手元に残った額 = 手取り − 支出 − 投資、貯蓄率 = 投資 ÷ 給与', () => {
    expect(y2026.remaining).toBe(820_000 - 70_000 - 160_000);
    expect(y2026.savingsRate).toBeCloseTo((160_000 / 800_000) * 100);
  });

  it('額面の内訳を足すと額面に一致する', () => {
    const { deductions, estimatedGross, salaryIncome } = y2026;
    expect(
      salaryIncome + deductions.socialInsurance + deductions.incomeTax + deductions.residentTax
    ).toBe(estimatedGross);
  });

  it('給与のあった月数と、記録が1年分そろっていない年かを返す', () => {
    // 2025年は6月から記録を始めた年、2026年は今年
    expect(y2025).toMatchObject({ salaryMonths: 1, isPartialYear: true });
    expect(y2026).toMatchObject({ salaryMonths: 2, isPartialYear: true });
  });

  it('古い年から順に返す', () => {
    expect(y2025.year).toBe(2025);
    expect(y2025.expense).toBe(50_000);
  });
});

describe('calculateAnnualSummaries の額面推定', () => {
  /** 毎月25日に同じ手取りの給与が入る */
  const monthlySalary = (year: number, net: number, months = 12) =>
    Array.from({ length: months }, (_, i) =>
      tx(`${year}-${String(i + 1).padStart(2, '0')}-25`, 'income', net, '給与', { subcategory: '給料' })
    );
  const fullYear = (summaries: ReturnType<typeof calculateAnnualSummaries>, year: number) =>
    summaries.find((s) => s.year === year)!;

  it('記録が1年分そろった年は、手取りの年額から推定する', () => {
    const [summary] = calculateAnnualSummaries(monthlySalary(2025, 300_000), rules, {
      currentMonth: '2026-12',
    });
    expect(summary.isPartialYear).toBe(false);
    expect(summary.salaryMonths).toBe(12);
    expect(summary.estimatedGross).toBe(estimateGrossFromNet(3_600_000, 2025).gross);
  });

  it('記録の途中の年は、年額に換算した率で控除を見積もる（数か月分を年収とみなして税を少なく見積もらない）', () => {
    // 2025年9月から記録を始めた。月の手取りは1年分そろった年と同じ
    const partial = fullYear(
      calculateAnnualSummaries(monthlySalary(2025, 300_000).slice(8), rules, { currentMonth: '2026-12' }),
      2025
    );
    const full = fullYear(
      calculateAnnualSummaries(monthlySalary(2025, 300_000), rules, { currentMonth: '2026-12' }),
      2025
    );
    expect(partial).toMatchObject({ isPartialYear: true, salaryMonths: 4, salaryIncome: 1_200_000 });
    // 4か月分の額面は、1年分の額面のほぼ 4/12（丸めの差だけ）
    expect(Math.abs(partial.estimatedGross - full.estimatedGross / 3)).toBeLessThan(10);
    // 120万円を年収とみなした推定（以前の計算）より大きい
    expect(partial.estimatedGross).toBeGreaterThan(estimateGrossFromNet(1_200_000, 2025).gross);
  });

  it('今年は、給与のあった月数で換算する（今月の給与がまだでも少なく見積もらない）', () => {
    const summaries = calculateAnnualSummaries(
      [...monthlySalary(2025, 300_000), ...monthlySalary(2026, 300_000, 11)],
      rules,
      { currentMonth: '2026-12' }
    );
    const current = fullYear(summaries, 2026);
    expect(current).toMatchObject({ isPartialYear: true, salaryMonths: 11 });
    expect(fullYear(summaries, 2025).isPartialYear).toBe(false);
    // 11か月分の控除の率は、12か月分と同じ年額で求めた率
    const annual = estimateGrossFromNet(3_600_000, 2026, {
      priorGross: { oneYearBefore: fullYear(summaries, 2025).estimatedGross },
    });
    expect(current.deductions.socialInsurance).toBe(Math.round((annual.socialInsurance * 11) / 12));
  });

  it('記録を始めた月を渡せば、取引の一部だけを渡しても同じ結果になる（Claude 連携）', () => {
    const all = [...monthlySalary(2024, 250_000).slice(3), ...monthlySalary(2025, 300_000)];
    const whole = fullYear(calculateAnnualSummaries(all, rules, { currentMonth: '2026-12' }), 2025);
    const partOnly = fullYear(
      calculateAnnualSummaries(all.filter((t) => t.date.getFullYear() >= 2025), rules, {
        currentMonth: '2026-12',
        recordStartMonth: '2024-04',
      }),
      2025
    );
    // 2024年が無いので住民税の元にする前年は分からず推定は変わるが、途中の年とはみなさない
    expect(partOnly.isPartialYear).toBe(false);
    expect(whole.isPartialYear).toBe(false);
  });

  it('住民税は前年の所得で決まる: 昇給した年は、同じ手取りでも前年が低いほど額面が小さい', () => {
    const steady = fullYear(
      calculateAnnualSummaries(
        [...monthlySalary(2024, 400_000), ...monthlySalary(2025, 400_000), ...monthlySalary(2026, 400_000)],
        rules,
        { currentMonth: '2027-01' }
      ),
      2026
    );
    const raised = fullYear(
      calculateAnnualSummaries(
        [...monthlySalary(2024, 250_000), ...monthlySalary(2025, 250_000), ...monthlySalary(2026, 400_000)],
        rules,
        { currentMonth: '2027-01' }
      ),
      2026
    );
    // 前年の住民税が少ない分、同じ手取りを得るのに必要な額面は小さい
    expect(raised.deductions.residentTax).toBeLessThan(steady.deductions.residentTax);
    expect(raised.estimatedGross).toBeLessThan(steady.estimatedGross);
    // 社会保険料と所得税はその年の額面で決まるので、額面の差の分しか変わらない
    expect(raised.estimatedGross - raised.deductions.residentTax).toBeCloseTo(
      steady.estimatedGross - steady.deductions.residentTax,
      -5
    );
  });

  it('前年に給与が無ければ、その分の住民税は0', () => {
    const summaries = calculateAnnualSummaries(
      [
        tx('2024-03-01', 'expense', 1_000, '食費'),
        tx('2025-03-01', 'expense', 1_000, '食費'),
        ...monthlySalary(2026, 300_000),
      ],
      rules,
      { currentMonth: '2027-01' }
    );
    expect(fullYear(summaries, 2026).deductions.residentTax).toBe(0);
  });

  it('額面の内訳を足すと額面に一致する（換算した年も）', () => {
    for (const summary of calculateAnnualSummaries(
      [...monthlySalary(2025, 333_333).slice(5), ...monthlySalary(2026, 345_678, 7)],
      rules,
      { currentMonth: '2026-08' }
    )) {
      const { socialInsurance, incomeTax, residentTax } = summary.deductions;
      expect(summary.salaryIncome + socialInsurance + incomeTax + residentTax).toBe(summary.estimatedGross);
    }
  });
});

describe('calculateAnnualSummaries の額面推定を自分に合わせる（設定の grossEstimate）', () => {
  const salaries = (year: number, net: number, months = 12) =>
    Array.from({ length: months }, (_, i) =>
      tx(`${year}-${String(i + 1).padStart(2, '0')}-25`, 'income', net, '給与', { subcategory: '給料' })
    );
  const yearOf = (summaries: ReturnType<typeof calculateAnnualSummaries>, year: number) =>
    summaries.find((s) => s.year === year)!;
  const base = { currentMonth: '2027-01' };
  const data = [...salaries(2024, 300_000), ...salaries(2025, 300_000), ...salaries(2026, 300_000)];

  it('生まれた年から40〜64歳の年だけ介護保険料を含める（同じ手取りなら額面が大きい）', () => {
    // 1985年生まれ: 2024年は39歳、2025年は40歳
    const plain = calculateAnnualSummaries(data, rules, base);
    const withAge = calculateAnnualSummaries(data, rules, { ...base, birthYear: 1985 });
    expect(yearOf(withAge, 2024).includesLongTermCare).toBe(false);
    expect(yearOf(withAge, 2025).includesLongTermCare).toBe(true);
    expect(yearOf(withAge, 2024).deductions.socialInsurance).toBe(yearOf(plain, 2024).deductions.socialInsurance);
    expect(yearOf(withAge, 2025).deductions.socialInsurance).toBeGreaterThan(yearOf(plain, 2025).deductions.socialInsurance);
    expect(yearOf(withAge, 2025).estimatedGross).toBeGreaterThan(yearOf(plain, 2025).estimatedGross);
    // 65歳以上は含めない
    expect(yearOf(calculateAnnualSummaries(data, rules, { ...base, birthYear: 1960 }), 2025).includesLongTermCare).toBe(false);
  });

  it('源泉徴収票の支払金額を入れた年は、その額を額面にし、内訳は推定の比率で分ける', () => {
    const estimated = yearOf(calculateAnnualSummaries(data, rules, base), 2025);
    const summary = yearOf(
      calculateAnnualSummaries(data, rules, { ...base, actualGrossByYear: { '2025': 4_700_000 } }),
      2025
    );
    expect(summary.grossSource).toBe('actual');
    expect(summary.estimatedGross).toBe(4_700_000);
    const { socialInsurance, incomeTax, residentTax } = summary.deductions;
    expect(summary.salaryIncome + socialInsurance + incomeTax + residentTax).toBe(4_700_000);
    const ratio = (d: typeof summary.deductions) => d.socialInsurance / (d.socialInsurance + d.incomeTax + d.residentTax);
    expect(ratio(summary.deductions)).toBeCloseTo(ratio(estimated.deductions), 3);
  });

  it('支払金額は翌年の住民税の推定にも使う', () => {
    const plain = yearOf(calculateAnnualSummaries(data, rules, base), 2026);
    const higherLastYear = yearOf(
      calculateAnnualSummaries(data, rules, { ...base, actualGrossByYear: { '2025': 6_000_000 } }),
      2026
    );
    expect(higherLastYear.grossSource).toBe('estimate');
    expect(higherLastYear.deductions.residentTax).toBeGreaterThan(plain.deductions.residentTax);
  });

  it('記録の途中の年は、支払金額を給与のあった月数分に按分する', () => {
    const summary = yearOf(
      calculateAnnualSummaries(salaries(2025, 300_000).slice(8), rules, {
        ...base,
        actualGrossByYear: { '2025': 4_800_000 },
      }),
      2025
    );
    expect(summary).toMatchObject({ isPartialYear: true, salaryMonths: 4, grossSource: 'actual' });
    expect(summary.estimatedGross).toBe(1_600_000);
  });

  it('支払金額が手取りより小さい（通勤手当などが手取りに入っている）ときは推定のまま', () => {
    const estimated = yearOf(calculateAnnualSummaries(data, rules, base), 2025);
    const summary = yearOf(
      calculateAnnualSummaries(data, rules, { ...base, actualGrossByYear: { '2025': 3_000_000 } }),
      2025
    );
    expect(summary.grossSource).toBe('actual_below_net');
    expect(summary.estimatedGross).toBe(estimated.estimatedGross);
  });
});

describe('calculateMonthlyDetail', () => {
  it('1〜12月を必ず返し、取引の無い月は0', () => {
    const detail = calculateMonthlyDetail(transactions, 2026, rules);
    expect(detail).toHaveLength(12);
    expect(detail[1]).toEqual({
      month: '2026-02', income: 0, expense: 70_000, investment: 160_000, remaining: -230_000,
    });
    expect(detail[11]).toEqual({ month: '2026-12', income: 0, expense: 0, investment: 0, remaining: 0 });
  });
});

describe('calculateCategoryYoY', () => {
  it('差の大きい順に並べ、前年0なら増減率は null', () => {
    const entries = calculateCategoryYoY(
      [
        tx('2025-05-01', 'expense', 100_000, '食費'),
        tx('2026-05-01', 'expense', 40_000, '食費'),
        tx('2026-05-02', 'expense', 10_000, '固定費', { subcategory: '家賃' }),
        tx('2026-05-03', 'expense', 999_999, '投資'),
      ],
      2026,
      rules
    );
    expect(entries).toEqual([
      { name: '食費', current: 40_000, previous: 100_000, diff: -60_000, rate: -60 },
      { name: '家賃', current: 10_000, previous: 0, diff: 10_000, rate: null },
    ]);
  });
});

describe('calculateCumulativeInvestment（#118）', () => {
  it('投資しない月も時系列に並べ、累計は直前の値を保つ', () => {
    const data = calculateCumulativeInvestment(
      [
        tx('2026-01-10', 'expense', 10_000, '投資'),
        tx('2026-04-10', 'expense', 20_000, '固定費', { subcategory: '積立NISA' }),
        tx('2026-02-10', 'expense', 999, '食費'),
      ],
      rules,
      '2026-05'
    );
    expect(data).toEqual([
      { month: '2026-01', cumulative: 10_000 },
      { month: '2026-02', cumulative: 10_000 },
      { month: '2026-03', cumulative: 10_000 },
      { month: '2026-04', cumulative: 30_000 },
      { month: '2026-05', cumulative: 30_000 },
    ]);
  });

  it('投資が無ければ空', () => {
    expect(calculateCumulativeInvestment([tx('2026-01-10', 'expense', 1, '食費')], rules, '2026-05')).toEqual([]);
  });
});

describe('calculateYearlySavings（ホームのタイル。#123）', () => {
  it('年間サマリーと同じ投資額・給与収入・貯蓄率になる', () => {
    const summary = calculateAnnualSummaries(transactions, rules).find((s) => s.year === 2026)!;
    expect(calculateYearlySavings(transactions, rules, 2026)).toEqual({
      investment: summary.investment,
      salaryIncome: summary.salaryIncome,
      savingsRate: summary.savingsRate,
    });
  });

  it('給与収入が無い年の貯蓄率は0', () => {
    expect(calculateYearlySavings(transactions, rules, 2024)).toEqual({
      investment: 0,
      salaryIncome: 0,
      savingsRate: 0,
    });
  });
});

describe('calculateSavingsDetail', () => {
  const detail = calculateSavingsDetail(transactions, rules, 2026, ['賞与', '給料']);

  it('合計はホームのタイル（calculateYearlySavings）と一致する', () => {
    expect(detail).toMatchObject(calculateYearlySavings(transactions, rules, 2026));
  });

  it('給与の内訳は渡した順に並べ、足すと給与の合計になる', () => {
    expect(detail.salaryBreakdown).toEqual([
      { name: '賞与', amount: 500_000 },
      { name: '給料', amount: 300_000 },
    ]);
  });

  it('設定に無いサブカテゴリは「その他」にまとめる', () => {
    const { salaryBreakdown } = calculateSavingsDetail(transactions, rules, 2026, ['給料']);
    expect(salaryBreakdown).toEqual([
      { name: '給料', amount: 300_000 },
      { name: 'その他', amount: 500_000 },
    ]);
  });

  it('給与か投資のある月だけを新しい順に並べ、給与の無い月の率は出さない', () => {
    expect(detail.months).toEqual([
      { month: '2026-06', salaryIncome: 500_000, investment: 0, savingsRate: 0 },
      { month: '2026-02', salaryIncome: 0, investment: 160_000, savingsRate: null },
      { month: '2026-01', salaryIncome: 300_000, investment: 0, savingsRate: 0 },
    ]);
  });
});

describe('calculateYearlyInvestment', () => {
  it('投資だけを、合計・カテゴリごと・月ごと（新しい順）にまとめる', () => {
    const data = calculateYearlyInvestment(
      [...transactions, tx('2026-05-12', 'expense', 60_000, '固定費', { subcategory: '積立NISA' })],
      rules,
      2026
    );
    expect(data.total).toBe(220_000);
    expect(data.byCategory).toEqual([
      { name: '積立NISA', amount: 120_000 },
      { name: '投資', amount: 100_000 },
    ]);
    expect(data.months.map(({ month, total }) => [month, total])).toEqual([
      ['2026-05', 60_000],
      ['2026-02', 160_000],
    ]);
    expect(data.months[1].transactions.map((t) => t.amount)).toEqual([60_000, 100_000]);
  });

  it('投資の無い年は空になる', () => {
    expect(calculateYearlyInvestment(transactions, rules, 2024)).toEqual({ total: 0, byCategory: [], months: [] });
  });
});
