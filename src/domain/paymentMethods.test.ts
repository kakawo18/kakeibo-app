import { describe, expect, it } from 'vitest';
import { PaymentMethodSetting, UserSettings } from '@/types';
import { testSettings, tx } from '@/test/fixtures';
import { calculateMonthlyCardRewards } from '@/domain/cardRewards';
import { applyPaymentMethodEdit } from '@/domain/paymentMethods';
import { suggestPaymentMethod } from '@/domain/paymentSuggestion';
import { createTransactionRules, resolveFlagsOnEdit } from '@/domain/transactionRules';
import { searchTransactions } from '@/domain/transactionSearch';

/** 設定画面で名前を変えて保存したのと同じ手順で新しい設定を作る */
const rename = (settings: UserSettings, id: string, name: string): UserSettings => ({
  ...settings,
  paymentMethods: settings.paymentMethods.map((m): PaymentMethodSetting =>
    m.id === id ? applyPaymentMethodEdit(m, { ...m, name }) : m
  ),
});
const methodOf = (settings: UserSettings, id: string) => settings.paymentMethods.find((m) => m.id === id)!;

describe('支払方法の名前を変えても、過去の取引とつながったままにする', () => {
  const renamed = rename(testSettings, 'card', '楽天プレミアム');
  const rules = createTransactionRules(renamed);
  const old = tx('2026-03-01', 'expense', 10_000, '食費', {
    paymentMethod: '楽天カード',
    transactionType: 'card_payment',
  });
  const recent = tx('2026-03-02', 'expense', 5_000, '食費', { paymentMethod: '楽天プレミアム' });

  it('以前の名前を残す。元の名前に戻すと、その名前は以前の名前から外れる', () => {
    expect(methodOf(renamed, 'card').aliases).toEqual(['楽天カード']);
    const back = rename(renamed, 'card', '楽天カード');
    expect(methodOf(back, 'card').aliases).toEqual(['楽天プレミアム']);
    // 名前を変えない編集では何も足さない
    expect('aliases' in methodOf(rename(testSettings, 'card', '楽天カード'), 'card')).toBe(false);
  });

  it('新しく足した支払方法は、以前の名前を持たない', () => {
    const added = methodOf(testSettings, 'card');
    expect(applyPaymentMethodEdit(undefined, added)).toEqual(added);
  });

  it('ポイントは、以前の名前の取引も今の名前にまとめて数える', () => {
    const result = calculateMonthlyCardRewards([old, recent], renamed.paymentMethods);
    expect(result.cardRewards).toEqual({ 楽天プレミアム: { amount: 15_000, points: 150 } });
  });

  it('表示する名前は今の名前になり、設定に無い名前はそのまま', () => {
    expect(rules.paymentMethodName(old)).toBe('楽天プレミアム');
    expect(rules.paymentMethodName({ paymentMethod: '解約したカード' })).toBe('解約したカード');
    expect(rules.paymentMethodName({})).toBeUndefined();
  });

  it('入力で最初に選ぶ支払方法は、今の名前で返す', () => {
    const names = renamed.paymentMethods.map((m) => m.name);
    expect(suggestPaymentMethod([old], '食費', names, rules)).toBe('楽天プレミアム');
  });

  it('検索は、今の名前と以前の名前のどちらでも引ける', () => {
    expect(searchTransactions([old], 'プレミアム', rules)).toEqual([old]);
    expect(searchTransactions([old], '楽天カード', rules)).toEqual([old]);
  });

  it('現金扱いの方法は、以前の名前でもカード払いにしない', () => {
    const cashRules = createTransactionRules(rename(testSettings, 'cash', '財布'));
    expect(cashRules.deriveTransactionFlags('食費', '現金').transactionType).toBe('normal');
    expect(cashRules.deriveTransactionFlags('食費', '財布').transactionType).toBe('normal');
  });

  it('以前の名前の取引を今の名前で保存し直しても、支払方法を変えたとは扱わない', () => {
    // 記録したあとに「現金扱い」へ切り替えていても、過去の取引の扱いは変えない（#99）
    const switched = createTransactionRules({
      ...renamed,
      paymentMethods: renamed.paymentMethods.map((m) => (m.id === 'card' ? { ...m, isCash: true } : m)),
    });
    const flags = resolveFlagsOnEdit(old, { category: '食費', paymentMethod: '楽天プレミアム' }, switched);
    expect(flags.transactionType).toBe('card_payment');
  });

  it('以前の名前が別の支払方法の今の名前と重なるときは、今の名前を優先する', () => {
    const methods: PaymentMethodSetting[] = [
      { ...methodOf(testSettings, 'card'), name: 'A', aliases: ['B'], rewardRate: 0.01 },
      { ...methodOf(testSettings, 'card0'), name: 'B', rewardRate: 0.02 },
    ];
    const result = calculateMonthlyCardRewards([tx('2026-03-01', 'expense', 1_000, '食費', { paymentMethod: 'B' })], methods);
    expect(result.cardRewards).toEqual({ B: { amount: 1_000, points: 20 } });
  });
});
