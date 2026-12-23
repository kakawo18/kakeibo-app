'use client';

import { useMediaQuery } from '@mantine/hooks';

/**
 * モバイルの幅か（アプリ全体で共通の 768px）
 *
 * 初回の描画では必ず false になる。最初から出し分けたいものは CSS（hiddenFrom / visibleFrom）を使う。
 */
export const useIsMobile = (): boolean => useMediaQuery('(max-width: 768px)') ?? false;
