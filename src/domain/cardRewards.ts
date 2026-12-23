/**
 * カード還元ポイント計算
 *
 * 還元率・カード色はユーザー設定(settings.paymentMethods)から渡される。
 * このファイルは純関数のみを提供し、設定の取得はコンポーネント側で行う。
 */
import { Transaction, PaymentMethodSetting } from '@/types';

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
  // 還元対象(現金以外かつ還元率>0)の支払方法名 → 還元率
  const rateByName = new Map(
    paymentMethods
      .filter((m) => !m.isCash && m.rewardRate > 0)
      .map((m) => [m.name, m.rewardRate])
  );

  const cardRewards: Record<string, { amount: number; points: number }> = {};
  let totalPoints = 0;

  transactions
    .filter((t) => t.type === 'expense' && t.paymentMethod && rateByName.has(t.paymentMethod))
    .forEach((transaction) => {
      const cardType = transaction.paymentMethod!; // 上のfilterで既にチェック済み
      const points = calculateCardRewards(transaction.amount, rateByName.get(cardType)!);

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
