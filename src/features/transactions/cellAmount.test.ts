import { describe, expect, it } from 'vitest';
import { formatCellAmount } from './cellAmount';

describe('カレンダーのマスの収支', () => {
  it.each([
    [0, '+0'],
    [-909, '−909'],
    [-9_999, '−9,999'],
    [-10_000, '−1万'],
    [-73_000, '−7.3万'],
    [-99_960, '−10万'],
    [420_000, '+42万'],
    [-123_456, '−12万'],
    [12_345_678, '+1,235万'],
  ])('%i → %s', (net, text) => expect(formatCellAmount(net)).toBe(text));
});
