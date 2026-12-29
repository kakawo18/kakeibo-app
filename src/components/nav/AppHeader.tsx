'use client';

/**
 * 全タブ共通のヘッダー
 *
 * モバイル: 画面の名前だけ。固定せず、中身と一緒に流れる。月を持つタブでは、見ている月は
 * MonthHeading に出ているので、見出しは読み上げだけに使う。
 * デスクトップ: タブ・月の切り替え・追加ボタン・「⋮」を1行に並べる。
 *
 * 出し分けは JS のメディアクエリではなく CSS（hiddenFrom / visibleFrom）で行う。
 * useMediaQuery は初回の描画で undefined になり、一瞬だけ別の幅の見た目が出るため。
 * 表示していないほうは display:none なので、支援技術からも見えない。
 */
import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Box, Button, Container, Group, Text, UnstyledButton } from '@mantine/core';
import { IconPlus } from '@/components/icons';
import dayjs from 'dayjs';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { BackToCurrentMonth } from '@/components/ui/BackToCurrentMonth';
import { MonthNav } from '@/components/ui/MonthNav';
import { TABS, findActiveTab, tabHref } from './tabs';
import { AppMenu } from './AppMenu';

interface AppHeaderProps {
  onAddTransaction: () => void;
}

const MonthTitle = () => {
  const { selectedMonth } = useSelectedMonth();
  return <>{dayjs(`${selectedMonth}-01`).format('YYYY年M月')}</>;
};

const HeaderView = ({ params, onAddTransaction }: AppHeaderProps & { params: URLSearchParams | null }) => {
  const pathname = usePathname() ?? '/';
  const activeTab = findActiveTab(pathname);
  const showMonth = Boolean(activeTab?.carriesMonth && params);
  const month = params?.get('month') ?? null;

  return (
    <>
      {/* モバイル。ここは読むだけで、操作は下のタブバーと PageControls に置く */}
      <Text component="h1" className="page-heading" data-month={activeTab?.carriesMonth || undefined} hiddenFrom="sm">
        {showMonth ? <MonthTitle /> : activeTab?.label}
      </Text>

      {/* デスクトップ */}
      <Box className="app-header" component="header" visibleFrom="sm">
        <Container size="lg">
          <Group justify="space-between" wrap="nowrap" h={60} gap="sm">
            <Group gap={20} wrap="nowrap" component="nav" aria-label="メインナビゲーション">
              {TABS.map((tab) => {
                const active = tab.href === activeTab?.href;
                return (
                  <UnstyledButton
                    key={tab.href}
                    component={Link}
                    href={tabHref(tab, month)}
                    aria-current={active ? 'page' : undefined}
                    h={60}
                    fz={15}
                    fw={600}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      whiteSpace: 'nowrap',
                      color: active ? 'var(--ink-1)' : 'var(--ink-2)',
                      boxShadow: active ? 'inset 0 -2px 0 var(--accent)' : undefined,
                    }}
                  >
                    {tab.label}
                  </UnstyledButton>
                );
              })}
            </Group>

            <Group gap={8} wrap="nowrap">
              {/* 右寄せの列なので、左の端に出し入れしても月の切り替えの位置は動かない */}
              {showMonth && <BackToCurrentMonth visibleFrom="md" />}
              {showMonth && <MonthNav />}
              <Button leftSection={<IconPlus size={16} />} h={40} onClick={onAddTransaction}>
                追加
              </Button>
              <AppMenu />
            </Group>
          </Group>
        </Container>
      </Box>
    </>
  );
};

const HeaderWithParams = (props: AppHeaderProps) => {
  const searchParams = useSearchParams();
  return <HeaderView {...props} params={new URLSearchParams(searchParams)} />;
};

export const AppHeader = (props: AppHeaderProps) => (
  // useSearchParams は Suspense 境界を要求する。待つ間は月の切り替えだけを出さない
  <Suspense fallback={<HeaderView {...props} params={null} />}>
    <HeaderWithParams {...props} />
  </Suspense>
);
