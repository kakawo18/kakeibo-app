import { describe, expect, it } from 'vitest';
import { formatSignedYen, formatYen } from './money';

describe('formatYen', () => {
  it('3桁ごとに区切り、マイナスは符号を通貨記号の前に置く', () => {
    expect(formatYen(1_234_567)).toBe('¥1,234,567');
    expect(formatYen(0)).toBe('¥0');
    expect(formatYen(-1_200)).toBe('−¥1,200');
  });
});

describe('formatSignedYen', () => {
  it('プラスにも符号を付け、0には付けない', () => {
    expect(formatSignedYen(1_200)).toBe('+¥1,200');
    expect(formatSignedYen(-1_200)).toBe('−¥1,200');
    expect(formatSignedYen(0)).toBe('¥0');
  });
});
