import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_JP } from "next/font/google";
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
// Mantine より後に読み込む。先に読むと、同じ強さの指定（文字サイズなど）が Mantine に負ける
import "./globals.css";

import { MantineProvider, createTheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { ModalsProvider } from '@mantine/modals';
import { AuthProvider } from '@/contexts/AuthContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { TransactionsProvider } from '@/contexts/TransactionsContext';
import { RecurringTransactionsProvider } from '@/contexts/RecurringTransactionsContext';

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

const theme = createTheme({
  primaryColor: 'indigo',
  primaryShade: { light: 6, dark: 5 },
  defaultRadius: 'md',
  fontFamily: 'var(--font-latin), var(--font-jp), system-ui, sans-serif',
  headings: {
    fontFamily: 'var(--font-latin), var(--font-jp), system-ui, sans-serif',
    fontWeight: '700',
  },
  components: {
    Paper: {
      defaultProps: {
        radius: 16,
      },
    },
    Card: {
      defaultProps: {
        radius: 16,
      },
    },
    Button: {
      defaultProps: {
        radius: 10,
      },
      styles: {
        label: { fontWeight: 600 },
      },
    },
    ActionIcon: {
      defaultProps: {
        radius: 10,
      },
    },
    Modal: {
      defaultProps: {
        radius: 16,
        overlayProps: { backgroundOpacity: 0.45, blur: 4 },
        transitionProps: { transition: 'fade-up', duration: 180 },
      },
      styles: {
        title: { fontWeight: 700 },
      },
    },
    Badge: {
      styles: {
        label: { fontWeight: 600, textTransform: 'none' },
      },
    },
    // ポップオーバー系はヘアライン境界 + 浮遊影で統一
    Menu: {
      defaultProps: {
        radius: 12,
      },
      styles: {
        dropdown: {
          border: '1px solid var(--hairline)',
          boxShadow: 'var(--shadow-raised)',
          padding: 6,
        },
        item: {
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 500,
        },
      },
    },
    Select: {
      defaultProps: { comboboxProps },
      styles: {
        dropdown: {
          border: '1px solid var(--hairline)',
          boxShadow: 'var(--shadow-raised)',
          borderRadius: 12,
          padding: 4,
        },
        option: {
          borderRadius: 8,
        },
      },
    },
    MultiSelect: {
      defaultProps: {
        comboboxProps,
        radius: 10,
      },
      styles: {
        dropdown: {
          border: '1px solid var(--hairline)',
          boxShadow: 'var(--shadow-raised)',
          borderRadius: 12,
          padding: 4,
        },
        option: {
          borderRadius: 8,
        },
      },
    },
    Chip: {
      styles: {
        label: { fontWeight: 500 },
      },
    },
    SegmentedControl: {
      styles: {
        root: {
          background: 'var(--track)',
        },
        indicator: {
          background: 'var(--app-surface)',
          border: '1px solid var(--hairline)',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.10)',
        },
        label: { fontWeight: 600 },
      },
    },
    Tooltip: {
      defaultProps: {
        radius: 8,
      },
    },
  },
  // ダーク面をデザイントークン（--app-page / --app-surface）と揃える
  colors: {
    // 塗りボタンと globals.css の --accent-fill を同じ色にする（ライト = 6 / ダーク = 5）
    indigo: [
      '#e9edfd',
      '#dbe2fc',
      '#bcc9fa',
      '#8ea1ff',
      '#6f88f4',
      '#4c66e8',
      '#3e5ee0',
      '#3452cf',
      '#2c47b8',
      '#233a99',
    ],
    dark: [
      '#f2f3f5', // 0: 最も明るい（テキスト用）
      '#e9ecef', // 1: 明るいテキスト
      '#b8bcc4', // 2: 薄いテキスト
      '#82868f', // 3: プレースホルダー
      '#33353a', // 4: ボーダー
      '#232428', // 5: ホバー背景
      '#1d1e22', // 6: カード背景
      '#1a1b1e', // 7:
      '#131417', // 8: ページ背景
      '#0e0f11', // 9: 最も暗い
    ],
  },
});

// 数字と英語。日本語と同じ系統の書体で、桁の幅がそろう。
// 日本語用の書体より先に指定し、日付や件数の数字も金額と同じ見た目にする
const plexSans = IBM_Plex_Sans({
  variable: "--font-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// 日本語の書体は太さごとに100個以上のファイルに分かれている。preload を付けると、使わない分まで
// 起動のたびに全部（約4MB）読んでしまうので外す。画面に出た文字の分だけが読み込まれる
const plexSansJP = IBM_Plex_Sans_JP({
  variable: "--font-jp",
  preload: false,
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "家計簿アプリ",
  description: "シンプルで使いやすい家計簿管理アプリ",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "家計簿アプリ",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/favicon.png",
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  // OSのステータスバー色をアプリの面色と揃える
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#131417" },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5, // ズーム可能にして入力時の問題を回避
  userScalable: true, // ユーザースケール可能にする
  // iPhone の端まで描く。これが無いと env(safe-area-inset-*) が常に 0 になり、
  // globals.css で空けているホームインジケータ分の余白が効かない
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${plexSans.variable} ${plexSansJP.variable}`}>
        <MantineProvider theme={theme} defaultColorScheme="auto">
          <ModalsProvider>
            <Notifications />
            <AuthProvider>
              <SettingsProvider>
                <TransactionsProvider>
                  <RecurringTransactionsProvider>
                    {children}
                  </RecurringTransactionsProvider>
                </TransactionsProvider>
              </SettingsProvider>
            </AuthProvider>
          </ModalsProvider>
        </MantineProvider>
      </body>
    </html>
  );
}
