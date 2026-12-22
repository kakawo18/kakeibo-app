import { describe, expect, it } from 'vitest';
import { formatYenTick, niceScale, visibleLabelIndexes } from './chartScale';

describe('niceScale', () => {
  it('切りのよい目盛りで、最大値が収まる', () => {
    expect(niceScale([4_399_786, 5_124_259])).toEqual({
      ticks: [0, 2_000_000, 4_000_000, 6_000_000],
      min: 0,
      max: 6_000_000,
    });
  });

  it('小数の目盛りに誤差が出ない', () => {
    expect(niceScale([0.55]).ticks).toEqual([0, 0.2, 0.4, 0.6]);
  });

  it('負の値があれば、0 をはさんで下にも目盛りを作る', () => {
    const { ticks, min, max } = niceScale([-30, 100]);
    expect(min).toBeLessThanOrEqual(-30);
    expect(max).toBeGreaterThanOrEqual(100);
    expect(ticks).toContain(0);
  });

  it('値が無いとき・すべて 0 のときも上下が同じにならない', () => {
    expect(niceScale([])).toEqual({ ticks: [0], min: 0, max: 1 });
    expect(niceScale([0, 0])).toEqual({ ticks: [0], min: 0, max: 1 });
  });
});

describe('formatYenTick', () => {
  it('1万円以上は万でまとめ、小さい額はそのまま出す', () => {
    expect([0, 5_000, 15_000, 1_200_000, 12_000_000].map(formatYenTick)).toEqual([
      '0', '5,000', '1.5万', '120万', '1,200万',
    ]);
  });
});

describe('visibleLabelIndexes', () => {
  it('幅が足りれば全部出す', () => {
    expect([...visibleLabelIndexes(3, 80, 50)].sort()).toEqual([0, 1, 2]);
  });

  it('幅が足りないときは間引き、最後は必ず出す', () => {
    expect([...visibleLabelIndexes(7, 20, 50)].sort()).toEqual([0, 3, 6]);
    expect(visibleLabelIndexes(8, 20, 50).has(7)).toBe(true);
  });
});
