'use client';

/**
 * モバイルの下部タブバー（デスクトップのタブは AppHeader が持つ）
 *
 * 中央に取引の追加ボタンを置く。どのタブからでも同じ場所で押せる。
 *
 * z-index はヘッダーと同じ 100。Mantine のモーダル(200)より必ず下にする（AGENTS.md）。
 * 高さは globals.css の --tabbar-content-height（アイコン行）と --tabbar-bottom-gap
 * （ホームインジケータ避けの余白）。合計が --tabbar-height で、本文の下余白がこれを参照する。
 *
 * ホームと履歴のあいだでは、見ている月(?month=)を引き継ぐ（tabHref を参照）。
 */
import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Box, Group, Text, UnstyledButton } from '@mantine/core';
import { IconPlus } from '@/components/icons';
import { TABS, TabDefinition, findActiveTab, tabHref } from '@/components/nav/tabs';

interface AppTabBarProps {
  onAddTransaction: () => void;
}

/** 追加ボタンの左に置くタブの数 */
const TABS_BEFORE_ADD = 2;

const TabBarView = ({ month, onAddTransaction }: AppTabBarProps & { month: string | null }) => {
  const pathname = usePathname();
  const activeHref = findActiveTab(pathname ?? '/')?.href;

  const renderTab = (tab: TabDefinition) => {
    const active = tab.href === activeHref;
    const Icon = tab.icon;
    return (
      <UnstyledButton
        key={tab.href}
        component={Link}
        href={tabHref(tab, month)}
        aria-current={active ? 'page' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          color: active ? 'var(--accent)' : 'var(--ink-2)',
        }}
      >
        <Icon size={22} weight={active ? 'fill' : 'regular'} />
        <Text fz={11} fw={active ? 700 : 500} style={{ color: 'inherit', lineHeight: 1 }}>
          {tab.label}
        </Text>
      </UnstyledButton>
    );
  };

  return (
    <Box className="app-tabbar" component="nav" aria-label="メインナビゲーション" hiddenFrom="sm">
      <Group gap={0} grow h="var(--tabbar-content-height)" align="stretch">
        {TABS.slice(0, TABS_BEFORE_ADD).map(renderTab)}
        <UnstyledButton
          onClick={onAddTransaction}
          aria-label="追加"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <span className="app-tabbar-add">
            <IconPlus size={26} weight="bold" />
          </span>
        </UnstyledButton>
        {TABS.slice(TABS_BEFORE_ADD).map(renderTab)}
      </Group>
    </Box>
  );
};

const TabBarWithMonth = (props: AppTabBarProps) => {
  const searchParams = useSearchParams();
  return <TabBarView {...props} month={searchParams.get('month')} />;
};

export const AppTabBar = (props: AppTabBarProps) => (
  // useSearchParams は Suspense 境界を要求する。フォールバックでも同じバーを描くので
  // タブが欠ける瞬間は無く、月の引き継ぎだけが効かない状態になる
  <Suspense fallback={<TabBarView {...props} month={null} />}>
    <TabBarWithMonth {...props} />
  </Suspense>
);
