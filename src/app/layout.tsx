import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_JP } from "next/font/google";
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
// Mantine より後に読み込む。先に読むと、同じ強さの指定（文字サイズなど）が Mantine に負ける
import "./globals.css";

import { Notifications } from '@mantine/notifications';
import { ModalsProvider } from '@mantine/modals';
import { AuthProvider } from '@/contexts/AuthContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { TransactionsProvider } from '@/contexts/TransactionsContext';
import { RecurringTransactionsProvider } from '@/contexts/RecurringTransactionsContext';
import { ThemeProvider } from './ThemeProvider';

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
  description: "収入と支出を記録し、月の予算の残りを確かめる家計簿",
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#161615" },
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
        <ThemeProvider>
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
        </ThemeProvider>
      </body>
    </html>
  );
}
