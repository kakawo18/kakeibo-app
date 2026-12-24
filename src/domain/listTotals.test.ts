import { describe, expect, it } from 'vitest';
import { summarizeListTotals } from '@/domain/listTotals';
import { testRules, tx } from '@/test/fixtures';

describe('summarizeListTotals', () => {
  it('ホームの収入・支出と同じく、投資・立替・立替回収を外して合計する', () => {
    const totals = summarizeListTotals(
      [
        tx('2026-04-01', 'expense', 1_000, '食費'),
        tx('2026-04-02', 'expense', 30_000, '投資'),
        tx('2026-04-03', 'expense', 3_000, '立替'),
        tx('2026-04-25', 'income', 200_000, '給与'),
        tx('2026-04-28', 'income', 3_000, '立替回収'),
      ],
      testRules
    );
    expect(totals).toEqual({ expense: 1_000, income: 200_000, excluded: 0 });
  });

  it('支出にも収入にも数えない取引だけなら、その合計を返す（0円に見せない）', () => {
    const totals = summarizeListTotals(
      [
        tx('2026-04-02', 'expense', 30_000, '投資'),
        tx('2026-05-02', 'expense', 20_000, '投資'),
      ],
      testRules
    );
    expect(totals).toEqual({ expense: 0, income: 0, excluded: 50_000 });
  });

  it('取引が無ければ 0', () => {
    expect(summarizeListTotals([], testRules)).toEqual({ expense: 0, income: 0, excluded: 0 });
  });
});
