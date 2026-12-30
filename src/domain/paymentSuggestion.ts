/**
 * 取引フォームで最初に選んでおく支払方法
 *
 * 同じカテゴリでいちばん最近使ったもの。設定から消した支払方法は候補にしない。
 */
import { Transaction } from '@/types';
import { TransactionRules } from './transactionRules';

export const suggestPaymentMethod = (
  transactions: Transaction[],
  category: string,
  availableMethods: string[],
  rules: TransactionRules
): string => {
  const available = new Set(availableMethods);
  let latest: Transaction | null = null;
  for (const t of transactions) {
    const method = rules.paymentMethodName(t);
    if (t.type !== 'expense' || !method || !available.has(method)) continue;
    if (rules.categoryName(t) !== category) continue;
    const newer =
      !latest ||
      t.date.getTime() > latest.date.getTime() ||
      (t.date.getTime() === latest.date.getTime() && t.createdAt.getTime() > latest.createdAt.getTime());
    if (newer) latest = t;
  }
  return (latest && rules.paymentMethodName(latest)) ?? '';
};
