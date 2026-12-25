/**
 * カテゴリ用カラーパレット
 *
 * 利用者が選んだ8色と、支出の区別に足りない濃い緑で組んでいる（v7.2.5）。
 * ダークでは同じ色を少し落ち着かせる。色の似た組があるので、色だけで区別させず、
 * 必ず名前を添える。
 *
 * 設定UIではこのパレットからのスウォッチ選択のみを許可し、
 * 自由なHEX入力は提供しない(ダーク面での可読性を壊せないようにするため)。
 */
import { CategoryColor } from '@/types/settings';

const CORAL: CategoryColor = { light: '#ff7e6b', dark: '#ee7564' };
const PINK: CategoryColor = { light: '#ffa69e', dark: '#e8988f' };
const BEIGE: CategoryColor = { light: '#eed2cc', dark: '#d3b9b3' };
const LIME: CategoryColor = { light: '#a9fdac', dark: '#93dc96' };
const MINT: CategoryColor = { light: '#a9f0d1', dark: '#93d6b8' };
const AQUA: CategoryColor = { light: '#81c3d7', dark: '#74b0c2' };
const DEEP_GREEN: CategoryColor = { light: '#2a7a5e', dark: '#2f7f63' };
const BLUE: CategoryColor = { light: '#79beee', dark: '#6fafdb' };
const PURPLE: CategoryColor = { light: '#81559b', dark: '#8a5fa4' };

/** カテゴリに割り当て可能なシリーズ色 */
export const CATEGORY_PALETTE: CategoryColor[] = [
  CORAL,
  PINK,
  BEIGE,
  LIME,
  MINT,
  AQUA,
  DEEP_GREEN,
  BLUE,
  PURPLE,
];

/** ニュートラル(カード・その他などシリーズ色を消費させたくない項目用) */
export const NEUTRAL_COLOR: CategoryColor = { light: '#a39c9a', dark: '#8f8987' };

/** 弱いニュートラル(立替金・立替回収など収支から除外される項目用) */
const NEUTRAL_MUTED_COLOR: CategoryColor = { light: '#cfc9c7', dark: '#6f6a68' };

/** 設定UIのスウォッチに表示する全色(シリーズ色+ニュートラル2種) */
export const SWATCH_COLORS: CategoryColor[] = [
  ...CATEGORY_PALETTE,
  NEUTRAL_COLOR,
  NEUTRAL_MUTED_COLOR,
];

/**
 * v7.2.4 までのパレットの色 → 今の色。キーは保存されているライト表示の色
 *
 * カテゴリの色は利用者の設定に色の値で保存されている。保存済みの設定は書き換えず、
 * 読むときに読み替える（次にカテゴリを保存したときに、今の色で書かれる）。
 */
const RENEWED_COLORS: Record<string, CategoryColor> = {
  '#e34948': CORAL,
  '#e87ba4': PINK,
  '#eb6834': BEIGE,
  '#eda100': LIME,
  '#0f9b6c': MINT,
  '#1baf7a': AQUA,
  '#008300': DEEP_GREEN,
  '#2a78d6': BLUE,
  '#4a3aa7': PURPLE,
  '#8b919e': NEUTRAL_COLOR,
  '#adb2bc': NEUTRAL_MUTED_COLOR,
  // v7.2.5 の試作だけにあった色（プレビューで保存された場合のため）
  '#bf4a3a': BEIGE,
  '#ffcfc2': AQUA,
  '#5cc49a': MINT,
  '#c49c94': BLUE,
  '#8c5e58': PURPLE,
};

export const renewColor = (color: CategoryColor): CategoryColor =>
  RENEWED_COLORS[color.light] ?? color;

/** 相対輝度（WCAG）。#rrggbb だけを受け取る */
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** カテゴリの色で塗った面に乗せる文字の色。明るい色には墨、暗い色には淡い色 */
export const inkOn = (background: string): string =>
  luminance(background) > 0.2 ? 'var(--on-light)' : 'var(--on-dark)';

/** 白い地に細い線で引くときの色。淡い色は、色みを変えずに見える濃さまで暗くする */
export const lineOnWhite = (color: string): string => {
  const scale = Math.min(1, (0.3 / luminance(color)) ** (1 / 2.4));
  const channels = [1, 3, 5].map((start) => Math.round(parseInt(color.slice(start, start + 2), 16) * scale));
  return `rgb(${channels.join(', ')})`;
};

/** 支払方法の色が決まっていないとき */
export const DEFAULT_PAYMENT_COLOR = '#8b919e';

/** 支払方法(カード)用の単色スウォッチ */
export const PAYMENT_METHOD_SWATCHES: string[] = [
  '#bf0000',
  '#dc143c',
  '#ff6b35',
  '#ff9900',
  '#009639',
  '#2a78d6',
  '#4a3aa7',
  DEFAULT_PAYMENT_COLOR,
];

/**
 * 色の名前（読み上げ用）。キーはライト表示の色
 *
 * CategoryColor に持たせると、選んだ色と一緒に Firestore へ保存されてしまうので分けている。
 */
const COLOR_NAMES: Record<string, string> = {
  [CORAL.light]: 'コーラル',
  [PINK.light]: 'ピンク',
  [BEIGE.light]: 'ベージュ',
  [LIME.light]: '黄緑',
  [MINT.light]: 'ミント',
  [AQUA.light]: '水色',
  [DEEP_GREEN.light]: '濃い緑',
  [BLUE.light]: '青',
  [PURPLE.light]: '紫',
  [NEUTRAL_COLOR.light]: 'グレー',
  [NEUTRAL_MUTED_COLOR.light]: '薄いグレー',
  // 支払方法
  '#bf0000': '濃い赤',
  '#dc143c': '赤',
  '#ff6b35': 'オレンジ',
  '#ff9900': '黄',
  '#009639': '緑',
  '#2a78d6': '青',
  '#4a3aa7': '紫',
  [DEFAULT_PAYMENT_COLOR]: 'グレー',
};

export const colorName = (color: string): string => COLOR_NAMES[color] ?? color;

/**
 * 使用回数が最も少ないパレット色を返す(新規カテゴリの自動割当用)
 */
export const pickLeastUsedColor = (usedColors: CategoryColor[]): CategoryColor => {
  const counts = CATEGORY_PALETTE.map(
    (palette) => usedColors.filter((used) => used.light === palette.light).length
  );
  const minIndex = counts.indexOf(Math.min(...counts));
  return CATEGORY_PALETTE[minIndex];
};

/**
 * 旧 CATEGORY_COLORS(calculations.ts)のエンティティ固定割り当て。
 * 既存ユーザーへのレガシー設定シードの色ソースとして使用する。
 */
export const LEGACY_ENTITY_COLORS: Record<string, CategoryColor> = {
  // 収入カテゴリ
  '給与': MINT,
  'ボーナス': AQUA,
  '賞与': AQUA,
  '配当収入': DEEP_GREEN,
  'その他': NEUTRAL_COLOR,

  // 支出カテゴリ(エンティティ固定割り当て)
  '食費': CORAL,
  '交際費': PINK,
  '飲み会費': PINK,
  '固定費': BLUE,
  '家賃': BLUE,
  '通信費': PURPLE,
  '電気代': LIME,
  'ガス代': BEIGE,
  '水道代': AQUA,
  '光熱費': LIME,
  '日用品': AQUA,
  '交通費': LIME,
  '趣味代': PURPLE,
  '旅行代': BEIGE,
  '医療費': DEEP_GREEN,
  '投資': DEEP_GREEN,

  // カード・立替はニュートラル(シリーズ色を消費しない)
  '三井住友カード': NEUTRAL_COLOR,
  '三菱UFJカード': NEUTRAL_COLOR,
  'amazonカード': NEUTRAL_COLOR,
  'EPOSカード': NEUTRAL_COLOR,
  '楽天カード': NEUTRAL_COLOR,
  'カード引き落とし': NEUTRAL_COLOR,
  '立替金': NEUTRAL_MUTED_COLOR,
  '立替回収': NEUTRAL_MUTED_COLOR,
};
