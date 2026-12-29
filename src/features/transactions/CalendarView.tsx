'use client';

/**
 * 取引フォームの日付選びのカレンダー。フルスクリーンのモーダル（MobileCalendar）が包む
 *
 * 履歴のカレンダーは SpendingCalendar。
 */
import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Button,
  Box,
  Group,
  SimpleGrid,
  Text,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconChevronLeft, IconChevronRight } from '@/components/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Transaction } from '@/types';
import { calculateDailyTotals } from '@/domain/calculations';
import { useSettings } from '@/contexts/SettingsContext';
import { pressable } from '@/components/ui/pressable';
import { SwipeArea } from '@/components/ui/SwipeArea';
import { WEEKDAYS } from '@/utils/dateUtils';
import { formatCellAmount } from './cellAmount';

interface CalendarViewProps {
  value: Date;
  onSelectDate: (date: Date) => void;
  /** マスに日ごとの収支を出すための取引 */
  transactions: Transaction[];
  onClose: () => void;
}

/** 日曜と土曜だけ色を付ける */
const weekdayColor = (day: number): string | undefined =>
  day === 0 ? 'var(--sunday)' : day === 6 ? 'var(--saturday)' : undefined;

export const CalendarView: React.FC<CalendarViewProps> = ({
  value,
  onSelectDate,
  transactions,
  onClose,
}) => {
  const { rules } = useSettings();
  const [currentMonth, setCurrentMonth] = useState(() => dayjs(value));
  const [selectedDate, setSelectedDate] = useState(() => dayjs(value));
  const isSmallScreen = useMediaQuery('(max-width: 380px)');

  // 親から渡される日付が変わったら追従する
  const [followedValue, setFollowedValue] = useState(value);
  if (followedValue.getTime() !== value.getTime()) {
    setFollowedValue(value);
    setSelectedDate(dayjs(value));
    setCurrentMonth(dayjs(value));
  }

  const handleDateClick = (date: Dayjs) => {
    setSelectedDate(date);
    onSelectDate(date.toDate());
  };

  const handleMonthChange = (direction: 'prev' | 'next') => {
    setCurrentMonth((month) => (direction === 'prev' ? month.subtract(1, 'month') : month.add(1, 'month')));
  };

  // カレンダーの日付グリッド（42日固定）
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = currentMonth.startOf('month');
    const startDate = firstDayOfMonth.subtract(firstDayOfMonth.day(), 'day');
    return Array.from({ length: 42 }, (_, i) => startDate.add(i, 'day'));
  }, [currentMonth]);

  // 画面に出ている42日分の取引だけを扱う。前後の月の日付も選べるので、
  // 親からは表示月だけに絞らずに渡してもらう（#114）
  const gridTransactions = useMemo(() => {
    const start = calendarDays[0].startOf('day').valueOf();
    const end = calendarDays[calendarDays.length - 1].endOf('day').valueOf();
    return transactions.filter((t) => {
      const time = t.date.getTime();
      return time >= start && time <= end;
    });
  }, [transactions, calendarDays]);

  // 日別の収入・支出。ホームの月次集計と同じ除外ルール（投資・立替・支出除外フラグ）
  const dailyTotals = useMemo(
    () => calculateDailyTotals(gridTransactions, rules),
    [gridTransactions, rules]
  );

  const today = dayjs();

  const getDailyBalance = (date: Dayjs) => {
    const { income, expense } = dailyTotals.get(date.format('YYYY-MM-DD')) ?? { income: 0, expense: 0 };
    return { income, expense, net: income - expense };
  };

  return (
    <Box
      style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--app-page)' }}
    >
      {/* 曜日 */}
      <Box pt="calc(12px + env(safe-area-inset-top))" pb={6}>
        <SimpleGrid cols={7} spacing={0}>
          {WEEKDAYS.map((day, index) => (
            <Text
              key={day}
              ta="center"
              size="xs"
              fw={600}
              style={{ color: weekdayColor(index) ?? 'var(--ink-2)' }}
            >
              {day}
            </Text>
          ))}
        </SimpleGrid>
      </Box>

      {/* 日付グリッド。左右スワイプで月を移動する */}
      <SwipeArea
        enabled
        onPrevious={() => handleMonthChange('prev')}
        onNext={() => handleMonthChange('next')}
        style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      >
        <SimpleGrid
          cols={7}
          spacing={0}
          h="100%"
        >
          {calendarDays.map((date, index) => {
            const isToday = date.isSame(today, 'day');
            const isSelected = date.isSame(selectedDate, 'day');
            const inCurrentMonth = date.month() === currentMonth.month();
            const { income, expense, net } = getDailyBalance(date);
            const hasEntries = income > 0 || expense > 0;

            return (
              <Box
                key={index}
                // Tab で選べて Enter / Space で開ける。読み上げ用に日付と収支を名前にする（#111）
                {...pressable(
                  () => handleDateClick(date),
                  `${date.month() + 1}月${date.date()}日${
                    hasEntries ? `、収入${income.toLocaleString()}円、支出${expense.toLocaleString()}円` : ''
                  }`,
                  isSelected
                )}
                style={{
                  borderTop: '1px solid var(--hairline)',
                  boxShadow: isSelected ? 'inset 0 0 0 2px var(--accent)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  padding: '4px 1px',
                  minHeight: 56,
                }}
              >
                <Text
                  size="sm"
                  fw={600}
                  my={2}
                  px={5}
                  className="tabular-nums"
                  style={{
                    lineHeight: 1.2,
                    color: isToday ? 'var(--accent-on)' : weekdayColor(date.day()),
                    background: isToday ? 'var(--accent-fill)' : undefined,
                    opacity: inCurrentMonth ? undefined : 0.4,
                  }}
                >
                  {date.date() === 1 ? `${date.month() + 1}/${date.date()}` : date.date()}
                </Text>

                {hasEntries && (
                  <Text
                    mt="auto"
                    mb={6}
                    // 320px の画面でも「−9,999」がマスに収まる大きさ
                    fz={isSmallScreen ? 'clamp(10px, 2.9vw, 12px)' : 12}
                    className="tabular-nums"
                    style={{
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                      letterSpacing: '-0.02em',
                      color: net > 0 ? 'var(--income)' : 'var(--ink-1)',
                      opacity: inCurrentMonth ? undefined : 0.4,
                    }}
                  >
                    {formatCellAmount(net)}
                  </Text>
                )}
              </Box>
            );
          })}
        </SimpleGrid>
      </SwipeArea>
      {/* 月の切り替えと閉じるボタン。親指の届く画面の下に置く */}
      <Group
        justify="space-between"
        wrap="nowrap"
        px="xs"
        pt={6}
        pb="calc(6px + env(safe-area-inset-bottom))"
      >
        <Group gap={0} wrap="nowrap">
          <ActionIcon variant="subtle" onClick={() => handleMonthChange('prev')} size={48} aria-label="前の月へ">
            <IconChevronLeft size={20} />
          </ActionIcon>
          <Text fz={18} fw={600} w={112} ta="center" aria-live="polite">{currentMonth.format('YYYY年M月')}</Text>
          <ActionIcon variant="subtle" onClick={() => handleMonthChange('next')} size={48} aria-label="次の月へ">
            <IconChevronRight size={20} />
          </ActionIcon>
        </Group>
        <Button variant="default" h={48} onClick={onClose}>閉じる</Button>
      </Group>
    </Box>
  );
};
