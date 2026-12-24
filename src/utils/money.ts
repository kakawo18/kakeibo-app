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

/** 前月や前年との差。列の幅が狭いので ¥ は付けない（+1,234 / −1,234 / 同じ） */
export const formatDiff = (diff: number): string =>
  diff === 0 ? '同じ' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('ja-JP')}`;
