'use client';

/**
 * 全タブ共通のヘッダー
 *
 * モバイル: 見ている月（月を持たないタブでは画面の名前）の見出しだけ。固定せず、中身と一緒に流れる。
 * デスクトップ: タブ・月の切り替え・追加ボタン・「⋮」を1行に並べる。
 *
 * 出し分けは JS のメディアクエリではなく CSS（hiddenFrom / visibleFrom）で行う。
 * useMediaQuery は初回の描画で undefined になり、一瞬だけ別の幅の見た目が出るため。
 * 表示していないほうは display:none なので、支援技術からも見えない。
 *
 * デスクトップでは履歴のリストとカレンダーの切り替えもここに置く。表示の種類は URL の ?view=calendar に持つ。
 */
import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Anchor, Box, Button, Container, Group, Text, UnstyledButton } from '@mantine/core';
import { IconPlus } from '@/components/icons';
import dayjs from 'dayjs';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { BackToCurrentMonth } from '@/components/ui/BackToCurrentMonth';
import { MonthNav } from '@/components/ui/MonthNav';
import { TABS, findActiveTab, tabHref } from './tabs';
import { AppMenu, AppMenuProps } from './AppMenu';

interface AppHeaderProps extends AppMenuProps {
  onAddTransaction: () => void;
}

/** 履歴の「カレンダー」「リスト」の切り替え。見ている月などのクエリはそのまま残す */
const HistoryViewLink = ({ params }: { params: URLSearchParams }) => {
  const isCalendar = params.get('view') === 'calendar';
  const next = new URLSearchParams(params);
  if (isCalendar) next.delete('view');
  else next.set('view', 'calendar');
  return (
    <Anchor
      component={Link}
      href={`/history?${next.toString()}`}
      replace
      scroll={false}
      underline="never"
      px={8}
      style={{
        display: 'flex',
        alignItems: 'center',
        minHeight: 44,
        fontSize: 14,
        fontWeight: 700,
        color: 'var(--accent)',
        whiteSpace: 'nowrap',
      }}
    >
      {isCalendar ? 'リスト' : 'カレンダー'}
    </Anchor>
  );
};

const MonthTitle = () => {
  const { selectedMonth } = useSelectedMonth();
  return <>{dayjs(`${selectedMonth}-01`).format('YYYY年M月')}</>;
};

const HeaderView = ({ params, ...props }: AppHeaderProps & { params: URLSearchParams | null }) => {
  const pathname = usePathname() ?? '/';
  const activeTab = findActiveTab(pathname);
  const showMonth = Boolean(activeTab?.carriesMonth && params);
  const month = params?.get('month') ?? null;
  const viewLink = activeTab?.href === '/history' && params ? <HistoryViewLink params={params} /> : null;

  return (
    <>
      {/* モバイル。ここは読むだけで、操作は下のタブバーと PageControls に置く */}
      <Text component="h1" className="page-heading" hiddenFrom="sm">
        {showMonth ? <MonthTitle /> : activeTab?.label}
      </Text>

      {/* デスクトップ */}
      <Box className="app-header" component="header" visibleFrom="sm">
        <Container size="lg">
          <Group justify="space-between" wrap="nowrap" h={60} gap="sm">
            <Group gap={2} wrap="nowrap" component="nav" aria-label="メインナビゲーション">
              {TABS.map((tab) => {
                const active = tab.href === activeTab?.href;
                const Icon = tab.icon;
                return (
                  <UnstyledButton
                    key={tab.href}
                    component={Link}
                    href={tabHref(tab, month)}
                    aria-current={active ? 'page' : undefined}
                    px={12}
                    h={40}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      whiteSpace: 'nowrap',
                      borderRadius: 'var(--radius-control)',
                      color: active ? 'var(--accent)' : 'var(--ink-2)',
                      background: active ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    {/* 幅の狭いタブレットでは月の切り替えと並びきらないので、文字だけにする */}
                    <Box component="span" visibleFrom="md" lh={0}>
                      <Icon size={18} weight={active ? 'fill' : 'regular'} />
                    </Box>
                    <Text fz={14} fw={active ? 700 : 500} style={{ color: 'inherit' }}>
                      {tab.label}
                    </Text>
                  </UnstyledButton>
                );
              })}
            </Group>

            <Group gap={8} wrap="nowrap">
              {/* 右寄せの列なので、左の端に出し入れしても月の切り替えの位置は動かない */}
              {showMonth && <BackToCurrentMonth visibleFrom="md" />}
              {viewLink}
              {showMonth && <MonthNav />}
              <Button leftSection={<IconPlus size={17} weight="bold" />} h={40} onClick={props.onAddTransaction}>
                追加
              </Button>
              <AppMenu {...props} />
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
