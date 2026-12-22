import { describe, expect, it } from 'vitest';
import { testRules as rules, tx } from '@/test/fixtures';
import { suggestPaymentMethod } from '@/domain/paymentSuggestion';

describe('suggestPaymentMethod', () => {
  const methods = ['現金', '楽天カード'];
  const transactions = [
    tx('2026-03-01', 'expense', 500, '食費', { paymentMethod: '楽天カード' }),
    tx('2026-03-05', 'expense', 500, '食費', { paymentMethod: '現金' }),
    tx('2026-03-06', 'expense', 500, '食費'),
    tx('2026-03-07', 'expense', 500, '食費', { paymentMethod: '解約したカード' }),
    tx('2026-03-09', 'expense', 500, '固定費', { paymentMethod: '楽天カード' }),
  ];

  it('同じカテゴリで最後に使った、今もある支払方法を返す', () => {
    expect(suggestPaymentMethod(transactions, '食費', methods, rules)).toBe('現金');
    expect(suggestPaymentMethod(transactions, '固定費', methods, rules)).toBe('楽天カード');
  });

  it('同じ日なら後から記録したほうを使う', () => {
    const sameDay = tx('2026-03-05', 'expense', 500, '食費', { paymentMethod: '楽天カード', createdAt: new Date(1) });
    expect(suggestPaymentMethod([sameDay, ...transactions], '食費', methods, rules)).toBe('楽天カード');
  });

  it('使ったことが無ければ選ばない', () => {
    expect(suggestPaymentMethod(transactions, '投資', methods, rules)).toBe('');
  });
});
