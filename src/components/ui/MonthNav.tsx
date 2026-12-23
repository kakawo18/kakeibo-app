'use client';

/**
 * 月ナビゲーション（‹ 2026年08月 ›）
 *
 * ホームと履歴で共用し、デスクトップは共通ヘッダー（AppHeader）、モバイルは画面の下（PageControls）に置く。表示月は URL クエリに持つので、このコンポーネントは
 * useSelectedMonth を直接使い、親から値を受け取らない。
 *
 * スワイプでの月移動はここには持たない。ページ全体を包む SwipeArea が担当する。
 * 両方に持たせると、この上でスワイプしたときに月が2つ進む。
 */
import { ActionIcon, Group, Select } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconChevronLeft, IconChevronRight } from '@/components/icons';
import { useMemo } from 'react';
import dayjs from 'dayjs';
import { formatMonthLocal, getCurrentMonth, monthOptionsBetween } from '@/utils/dateUtils';
import { useSelectedMonth } from '@/hooks/useSelectedMonth';
import { useTransactions } from '@/contexts/TransactionsContext';

/** 取引が無くても選べる範囲（今月から前後） */
const DEFAULT_YEARS_BACK = 2;
const DEFAULT_YEARS_FORWARD = 1;

export const MonthNav = () => {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { selectedMonth, setMonth, goPreviousMonth, goNextMonth } = useSelectedMonth();
  const { transactions, ensureHistory } = useTransactions();

  // 選択肢は「今月の前後」に加えて、記録のある最古〜最新の月と表示中の月を必ず含める。
  // 固定の範囲だと、矢印で範囲外の月へ進んだときに年月が表示されなくなり、
  // 古い取引をプルダウンから選べなかった（#116）
  const monthOptions = useMemo(() => {
    const current = getCurrentMonth();
    let from = dayjs(current).subtract(DEFAULT_YEARS_BACK, 'year').format('YYYY-MM');
    let to = dayjs(current).add(DEFAULT_YEARS_FORWARD, 'year').format('YYYY-MM');
    for (const month of [selectedMonth, ...transactions.map((t) => formatMonthLocal(t.date))]) {
      if (month < from) from = month;
      if (month > to) to = month;
    }
    return monthOptionsBetween(from, to);
  }, [transactions, selectedMonth]);

  const monthSelector = (
    <Select
      data={monthOptions}
      value={selectedMonth}
      onChange={setMonth}
      // 起動時は直近13か月の取引しか読んでいない。選択肢を開いたら過去も読み、
      // 記録のある最古の月まで選べるようにする（#125）
      onDropdownOpen={ensureHistory}
      searchable={!isMobile}
      // 320px 幅でも、履歴の検索などのボタンが同じ行に収まる幅にする
      w={isMobile ? 'clamp(88px, 28vw, 112px)' : 130}
      rightSection={null}
      rightSectionWidth={0}
      withCheckIcon={false}
      // 欄の幅のままだと「2026年10月」が折り返すので、一覧は少し広くする
      comboboxProps={{ width: 132, position: isMobile ? 'top' : 'bottom', keepMounted: false }}
      size="sm"
      variant="unstyled"
      aria-label="表示する年月"
      styles={{
        input: {
          fontSize: 18,
          fontWeight: 700,
          textAlign: 'center',
          padding: 0,
          letterSpacing: '-0.02em',
          cursor: 'pointer',
        },
        dropdown: { maxHeight: '60vh' },
        option: { fontSize: '14px', padding: '10px', whiteSpace: 'nowrap', justifyContent: 'center' },
      }}
    />
  );

  return (
    <Group gap={0} wrap="nowrap" justify="center">
      <ActionIcon
        variant="subtle"
        color="gray"
        // 指で押すので 44px を確保する（#111）
        size={44}
        c="var(--ink-1)"
        onClick={goPreviousMonth}
        aria-label="前の月へ"
      >
        <IconChevronLeft size={20} />
      </ActionIcon>

      {monthSelector}

      <ActionIcon
        variant="subtle"
        color="gray"
        // 指で押すので 44px を確保する（#111）
        size={44}
        c="var(--ink-1)"
        onClick={goNextMonth}
        aria-label="次の月へ"
      >
        <IconChevronRight size={20} />
      </ActionIcon>
    </Group>
  );
};
