'use client';

/**
 * Mantine のテーマ
 *
 * 色はすべて globals.css の CSS 変数から取る。ボタンの塗り方（variantColorResolver）が関数で、
 * サーバーの layout.tsx からは渡せないので、クライアントコンポーネントに分けている。
 */
import {
  MantineProvider,
  createTheme,
  defaultVariantColorsResolver,
  type VariantColorsResolver,
} from '@mantine/core';

/**
 * 選択欄（Select など）の候補の一覧は、開いたときにだけ作る
 *
 * 既定では閉じていても画面に残り、位置の計算が続く。画面の高さが変わったとき（スマホの
 * アドレスバーの出入りや回転など）に、上と下のどちらに出すかが決まらず描き直しが終わらなくなり、
 * 設定画面が固まることがあった（@mantine/core 8.1.1）。
 *
 * 画面の側で comboboxProps を渡すと、ここの指定は合わさらずに丸ごと置き換わる。渡すときは
 * keepMounted: false も一緒に書くこと（カテゴリの編集で書き漏らし、画面が固まっていた）。
 */
const comboboxProps = { keepMounted: false };

const BORDER = '1px solid transparent';
const CONTROL_RADIUS = 12;

/** 浮いた面（候補の一覧・メニュー・説明の吹き出し）の見た目 */
const floating = {
  background: 'var(--app-surface)',
  border: '1px solid var(--hairline)',
  boxShadow: 'var(--shadow-raised)',
  borderRadius: 'var(--radius-float)',
};
const floatingList = {
  dropdown: { ...floating, padding: 4 },
  option: { borderRadius: CONTROL_RADIUS },
};

/**
 * ボタンの色。主の操作は青の塗り、ほかは淡い面、軽い操作は文字だけの3段階にする。
 * 色を付けるのは削除（red）だけ
 */
const buttonVariants: VariantColorsResolver = (input) => {
  const color = input.color ?? input.theme.primaryColor;
  const plain = color === 'accent' || color === 'gray';
  if (input.variant === 'default' || (plain && input.variant === 'light')) {
    return { background: 'var(--key)', hover: 'var(--key-hover)', color: 'var(--ink-1)', border: BORDER };
  }
  if (plain && input.variant === 'filled') {
    return { background: 'var(--accent-fill)', hover: 'var(--accent-fill-hover)', color: 'var(--accent-on)', border: BORDER };
  }
  if (plain && input.variant === 'subtle') {
    return { background: 'transparent', hover: 'var(--key)', color: 'var(--ink-1)', border: BORDER };
  }
  if (color === 'red' && (input.variant === 'subtle' || input.variant === 'light')) {
    const soft = 'color-mix(in srgb, var(--expense) 10%, transparent)';
    return {
      background: input.variant === 'light' ? soft : 'transparent',
      hover: 'color-mix(in srgb, var(--expense) 16%, transparent)',
      color: 'var(--expense)',
      border: BORDER,
    };
  }
  return defaultVariantColorsResolver(input);
};

const theme = createTheme({
  primaryColor: 'accent',
  variantColorResolver: buttonVariants,
  defaultRadius: CONTROL_RADIUS,
  fontFamily: 'var(--font-latin), var(--font-jp), system-ui, sans-serif',
  headings: {
    fontFamily: 'var(--font-latin), var(--font-jp), system-ui, sans-serif',
    fontWeight: '600',
  },
  components: {
    Container: { defaultProps: { px: 'var(--page-gutter)' } },
    Button: {
      styles: {
        label: { fontWeight: 600 },
      },
    },
    Modal: {
      defaultProps: {
        // 画面と同じ左右の余白（globals.css）
        padding: 'var(--page-gutter)',
        radius: 22,
        overlayProps: { backgroundOpacity: 0.4 },
        transitionProps: { transition: 'fade-up', duration: 180 },
      },
      styles: {
        title: { fontWeight: 600, fontSize: 18 },
      },
    },
    // 指で押す入力欄の高さ。ボタンと並べても段がずれないよう 44px にそろえる
    Input: {
      vars: (_theme: unknown, props: { variant?: string }) => ({
        wrapper: props.variant === 'unstyled' ? {} : { '--input-height': '44px' },
      }),
    },
    // 通知。左の色の帯は出さず（globals.css）、失敗だけ題名を赤くする
    Notification: {
      styles: (_theme: unknown, props: { color?: string }) => ({
        root: { ...floating, padding: '12px 8px 12px 16px' },
        title: { fontWeight: 600, color: props.color === 'red' ? 'var(--expense)' : 'var(--ink-1)' },
        description: { color: 'var(--ink-2)' },
      }),
    },
    Menu: { styles: { dropdown: floating } },
    Popover: { styles: { dropdown: floating } },
    Select: { defaultProps: { comboboxProps }, styles: floatingList },
    MultiSelect: {
      defaultProps: { comboboxProps },
      styles: { ...floatingList, input: { display: 'flex', alignItems: 'center' }, pillsList: { flex: 1 } },
    },
    // 金額や年は直接打つ。増減の小さな矢印は指で押せないので出さない
    NumberInput: { defaultProps: { hideControls: true } },
    Switch: {
      defaultProps: { withThumbIndicator: false },
    },
    SegmentedControl: {
      defaultProps: { withItemsBorders: false },
      styles: {
        root: { background: 'var(--key)' },
        indicator: { background: 'var(--segment)', boxShadow: 'none' },
        // 選んだものだけ太くすると文字の幅が変わって動くので、太さは同じにする
        label: { fontWeight: 600 },
      },
    },
  },
  colors: {
    // 切ったスイッチ・押せないボタン・入力欄の枠など。Mantine の既定は青みがあるので、無彩色にする
    gray: [
      '#fafaf9', '#f5f5f4', '#e9e9e6', '#dcdcd8', '#c8c8c3',
      '#a9a9a3', '#83837d', '#575754', '#3a3a37', '#262624',
    ],
    // 主の色。画面に出る色は globals.css の --accent-* なので、Mantine が内側で使う分だけ
    accent: [
      '#e7eefb', '#d0ddf7', '#a9c4f1', '#7db0ff', '#5a93ee',
      '#3b7be4', '#1a63db', '#1553ba', '#114498', '#0d3677',
    ],
    // ダーク表示の面と文字をデザイントークンにそろえる
    dark: [
      '#f1f1ee', // 0: 文字
      '#dededa', // 1
      '#b9b9b4', // 2: 薄い文字
      '#9a9a94', // 3: プレースホルダー
      '#42423e', // 4: 境界
      '#2a2a28', // 5: 触れたときの面
      '#1f1f1d', // 6: 浮いた面
      '#1b1b1a', // 7
      '#161615', // 8: 画面の地
      '#0f0f0e', // 9
    ],
  },
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => (
  <MantineProvider theme={theme} defaultColorScheme="auto">
    {children}
  </MantineProvider>
);
