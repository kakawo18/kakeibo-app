import { describe, expect, it } from 'vitest';
import { calculateNetFromGross, estimateGrossFromNet } from '@/domain/tax/estimateGross';

const YEARS = [2024, 2025, 2026];
const NETS = [1_500_000, 3_000_000, 3_900_000, 6_000_000, 9_000_000];

describe('estimateGrossFromNet', () => {
  it.each(YEARS)('%i年分: 推定した額面から手取りを計算し直すとほぼ元に戻る', (year) => {
    for (const net of NETS) {
      const { gross } = estimateGrossFromNet(net, year);
      const back = calculateNetFromGross(gross, year).net;
      expect(Math.abs(back - net)).toBeLessThan(1_000);
    }
  });

  it('額面 = 手取り + 社会保険料 + 所得税 + 住民税（グラフの段の合計が一致する）', () => {
    const e = estimateGrossFromNet(4_000_000, 2026);
    expect(e.net + e.socialInsurance + e.incomeTax + e.residentTax).toBe(e.gross);
  });

  it('手取りが多いほど額面も多い（単調増加）', () => {
    const grosses = NETS.map((net) => estimateGrossFromNet(net, 2026).gross);
    expect([...grosses].sort((a, b) => a - b)).toEqual(grosses);
  });

  it('手取り0以下は0を返す', () => {
    expect(estimateGrossFromNet(0, 2026).gross).toBe(0);
  });

  it('額面500万円の手取りはおよそ380〜400万円（一般的な目安の範囲）', () => {
    const { net } = calculateNetFromGross(5_000_000, 2026);
    expect(net).toBeGreaterThan(3_800_000);
    expect(net).toBeLessThan(4_000_000);
  });

  it('前年・2年前の額面を渡すと、住民税はそれで決まる（7/12 が前年、5/12 が2年前）', () => {
    const steady = estimateGrossFromNet(4_000_000, 2026);
    const prior = estimateGrossFromNet(4_000_000, 2026, {
      priorGross: { oneYearBefore: 0, twoYearsBefore: 0 },
    });
    expect(prior.residentTax).toBe(0);
    expect(prior.gross).toBeLessThan(steady.gross);

    const onlyTwoYearsBefore = estimateGrossFromNet(4_000_000, 2026, {
      priorGross: { oneYearBefore: 0, twoYearsBefore: steady.gross },
    });
    // 2年前の分だけ（およそ 5/12）
    expect(onlyTwoYearsBefore.residentTax / steady.residentTax).toBeCloseTo(5 / 12, 1);
  });

  it('前年の所得が多く住民税が手取りの何倍もあっても、額面を求められる', () => {
    const e = estimateGrossFromNet(300_000, 2026, {
      priorGross: { oneYearBefore: 30_000_000, twoYearsBefore: 30_000_000 },
    });
    expect(Math.abs(calculateNetFromGross(e.gross, 2026, {
      priorGross: { oneYearBefore: 30_000_000, twoYearsBefore: 30_000_000 },
    }).net - 300_000)).toBeLessThan(1_000);
    expect(e.residentTax).toBeGreaterThan(1_000_000);
  });
});
