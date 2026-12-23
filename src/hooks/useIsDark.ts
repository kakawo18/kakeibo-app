'use client';

import { useComputedColorScheme } from '@mantine/core';

/**
 * ダーク表示か
 *
 * useMantineColorScheme().colorScheme は、利用者が明示的に選ぶまで 'auto' のまま。
 * 'dark' と比べると OS がダークでも false になるので、実際の light / dark に解決した値を使う。
 */
export const useIsDark = (): boolean =>
  useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';
