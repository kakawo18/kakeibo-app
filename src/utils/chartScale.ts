/**
 * グラフの目盛りと軸の計算（画面・React に依存しない）
 */

export interface ChartScale {
  /** 目盛りの値。小さい順で、最初が下端・最後が上端 */
  ticks: number[];
  min: number;
  max: number;
}

/** 1・2・5 × 10のべき乗のうち、value 以上でいちばん小さい値 */
const niceStep = (value: number): number => {
  const power = 10 ** Math.floor(Math.log10(value));
  const fraction = value / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
};

/**
 * 値がすべて収まる、切りのよい目盛りを作る
 *
 * 0 は必ず含める（棒や面の長さを比べるグラフで、差が大きく見えないようにするため）。
 */
export const niceScale = (values: number[], divisions = 4): ChartScale => {
  const finite = values.filter(Number.isFinite);
  const low = Math.min(0, ...finite);
  const high = Math.max(0, ...finite);
  if (low === high) return { ticks: [0], min: 0, max: 1 };
  const step = niceStep((high - low) / divisions);
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  // 足し続けると小数の誤差がたまるので、目盛りの番号から毎回計算する
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
  return { ticks, min: ticks[0], max: ticks[ticks.length - 1] };
};

/** 金額の目盛り。0 / 5,000 / 1.5万 / 120万 */
export const formatYenTick = (value: number): string =>
  Math.abs(value) >= 10_000
    ? `${(value / 10_000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万`
    : value.toLocaleString('ja-JP');

/**
 * 横軸のラベルを出す位置。重ならない間隔で間引き、いちばん新しいもの（最後）は必ず出す
 *
 * @param spacing 隣り合う点の間隔（px）
 * @param labelWidth ラベル1つに必要な幅（px）
 */
export const visibleLabelIndexes = (count: number, spacing: number, labelWidth: number): Set<number> => {
  const step = spacing > 0 ? Math.max(1, Math.ceil(labelWidth / spacing)) : count;
  const indexes = new Set<number>();
  for (let i = count - 1; i >= 0; i -= step) indexes.add(i);
  return indexes;
};
