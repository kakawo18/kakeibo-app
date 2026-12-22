import { describe, expect, it } from 'vitest';
import { appendDigits, formatAmount, parseAmountText } from './amountInput';

describe('金額の入力', () => {
  it('テンキーで数字を足す。先頭の0は付けず、10桁を超える分は足さない', () => {
    expect(appendDigits('', '0')).toBe('');
    expect(appendDigits('', '00')).toBe('');
    expect(appendDigits('12', '00')).toBe('1200');
    expect(appendDigits('123456789', '00')).toBe('123456789');
  });

  it('文字列から金額を取り出す', () => {
    expect(parseAmountText('12,345')).toBe('12345');
    expect(parseAmountText('¥１，２８０')).toBe('1280');
    expect(parseAmountText('0980')).toBe('980');
    expect(parseAmountText('1280.5')).toBe('1280');
    expect(parseAmountText('abc')).toBe('');
  });

  it('桁区切りで表示する', () => {
    expect(formatAmount('1280')).toBe('1,280');
    expect(formatAmount('')).toBe('');
  });
});
