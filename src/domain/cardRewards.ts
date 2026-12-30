/**
 * カード還元ポイント計算
 *
 * 還元率・カード色はユーザー設定(settings.paymentMethods)から渡される。
 * このファイルは純関数のみを提供し、設定の取得はコンポーネント側で行う。
 */
import { Transaction, PaymentMethodSetting } from '@/types';
import { paymentMethodsByName } from './paymentMethods';

/**
 * 1件分のポイント（1ポイント未満は切り捨て）
 *
 * 6,000円の0.45%はちょうど27ポイントだが、浮動小数点では 26.999… になる。
 * そのまま切り捨てると1ポイント少なくなるので、誤差の桁を丸めてから切り捨てる。
 */
const calculateCardRewards = (amount: number, rate: number): number =>
  Math.floor(Number((amount * rate).toFixed(6)));

// 月間カード別還元ポイント集計
export const calculateMonthlyCardRewards = (
  transactions: Pick<Transaction, 'type' | 'paymentMethod' | 'amount'>[],
  paymentMethods: PaymentMethodSetting[]
) => {
  // 以前の名前で記録された取引も、今の名前のカードに数える
  const byName = paymentMethodsByName(paymentMethods);

  const cardRewards: Record<string, { amount: number; points: number }> = {};
  let totalPoints = 0;

  transactions.forEach((transaction) => {
    if (transaction.type !== 'expense' || !transaction.paymentMethod) return;
    const method = byName.get(transaction.paymentMethod);
    // 還元対象は現金以外かつ還元率>0
    if (!method || method.isCash || method.rewardRate <= 0) return;
    const cardType = method.name;
    const points = calculateCardRewards(transaction.amount, method.rewardRate);

    if (!cardRewards[cardType]) {
      cardRewards[cardType] = { amount: 0, points: 0 };
    }

    cardRewards[cardType].amount += transaction.amount;
    cardRewards[cardType].points += points;
    totalPoints += points;
  });

  return {
    cardRewards,
    totalPoints,
    totalAmount: Object.values(cardRewards).reduce((sum, card) => sum + card.amount, 0)
  };
};
