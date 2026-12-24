'use client';

import { Text } from '@mantine/core';

/** package.json の version。ビルド時に next.config.ts の define で文字列に置き換わる */
declare const __APP_VERSION__: string;

/** 開発元 */
const COMPANY_NAME = 'Gorillaburg Inc.';

/**
 * デプロイされているコミットのSHA（先頭7桁）
 *
 * Vercel が自動で渡すシステム環境変数を使う。
 * 「今ブラウザで見ているものが、どのコミットのビルドなのか」を画面から判別するためのもの。
 * デプロイしたつもりが古いビルドのままだった、という切り分けに使う。
 *
 * ローカルの `npm run dev` / `npm run build` では未定義なので何も表示しない。
 * 本番で表示されない場合は、Vercel のプロジェクト設定で
 * 「Automatically expose System Environment Variables」が無効になっている
 * （詳細は docs/deployment.md）。
 *
 * ※ next.config.ts の `env` は使わない（AGENTS.md）。NEXT_PUBLIC_ 付きの
 *   環境変数だけがクライアントに露出してよい。コミットSHAは公開リポジトリの
 *   情報なので秘密ではない。
 */
const COMMIT_SHA = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? '';
const SHORT_SHA = COMMIT_SHA.slice(0, 7);

/** 設定の一番下に出す、アプリの版 */
export const VersionDisplay = () => (
  <Text fz={13} c="dimmed" className="tabular-nums">
    v{__APP_VERSION__}
    {SHORT_SHA && <span title={`デプロイ中のコミット: ${COMMIT_SHA}`}>（{SHORT_SHA}）</span>} © {COMPANY_NAME}
  </Text>
);
