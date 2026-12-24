import { describe, expect, it } from 'vitest';
import { formatDiff, formatSignedYen, formatYen } from './money';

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

describe('formatDiff', () => {
  it('増減には符号を付け、差が無いときは「同じ」とする', () => {
    expect(formatDiff(1_234)).toBe('+1,234');
    expect(formatDiff(-1_234)).toBe('−1,234');
    expect(formatDiff(0)).toBe('同じ');
  });
});
