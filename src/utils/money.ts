/**
 * 金額の表示
 *
 * マイナスは読み上げで「マイナス」と読まれ、数字と幅のそろう「−」（U+2212）を使う。
 */

/** ¥1,200 / −¥1,200 */
export const formatYen = (amount: number): string =>
  `${amount < 0 ? '−' : ''}¥${Math.abs(amount).toLocaleString('ja-JP')}`;

/** 増減や収支。+¥1,200 / −¥1,200 / ¥0 */
export const formatSignedYen = (amount: number): string =>
  `${amount > 0 ? '+' : ''}${formatYen(amount)}`;
