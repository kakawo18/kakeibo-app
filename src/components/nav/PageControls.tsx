'use client';

/**
 * モバイルで、タブバーのすぐ上に固定する操作の列
 *
 * 月の切り替えや検索など、画面ごとの操作は親指の届くここに置き、画面の上側は読むだけにする。
 * デスクトップでは出さない（同じ操作は AppHeader とページの中にある）。
 *
 * SwipeArea の外に置くこと。中に入れると transform の影響で画面の下に固定されない。
 */
import { Box } from '@mantine/core';

export const PageControls = ({ children }: { children: React.ReactNode }) => (
  <Box className="page-controls" hiddenFrom="sm" role="group" aria-label="この画面の操作">
    {children}
  </Box>
);
