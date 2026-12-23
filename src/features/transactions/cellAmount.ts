/**
 * カレンダーのマスに出す収支。幅が40px前後しか無いので、1万円以上は万でまとめる
 *
 * 10万円未満は小数1桁（7.3万）、それ以上は整数（42万）。符号は必ず付ける。
 */
export const formatCellAmount = (net: number): string => {
  const sign = net >= 0 ? '+' : '−';
  const amount = Math.abs(net);
  if (amount < 10_000) return sign + amount.toLocaleString('ja-JP');
  const man = amount / 10_000;
  return `${sign}${man.toLocaleString('ja-JP', { maximumFractionDigits: man < 10 ? 1 : 0 })}万`;
};
