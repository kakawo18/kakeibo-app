'use client';

/**
 * カレンダー本体（月グリッド + 日別内訳ドロワー）
 *
 * モーダルを含まないので、ページに直接埋め込める。
 * 取引フォームの日付選択では、フルスクリーンのモーダル（MobileCalendar）が包む。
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
import { IconChevronLeft, IconChevronRight, IconX } from '@/components/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Transaction } from '@/types';
import { calculateDailyTotals } from '@/domain/calculations';
import { useSettings } from '@/contexts/SettingsContext';
import { TransactionRow } from './TransactionRow';
import { pressable } from '@/components/ui/pressable';
import { SwipeArea } from '@/components/ui/SwipeArea';
import { WEEKDAYS } from '@/utils/dateUtils';
import { formatCellAmount } from './cellAmount';

export interface CalendarViewProps {
  value: Date;
  /**
   * 日付をタップしたとき（取引フォームの日付選択用）
   * 渡すと日付を選ぶだけになり、日別の内訳は出さない
   */
  onSelectDate?: (date: Date) => void;
  transactions?: Transaction[];
  /** 日別内訳の行をタップしたとき */
  onEditTransaction?: (transaction: Transaction) => void;
  /** 月と前後ボタンの列を下に出すか。ページ側に月ナビがある場合は false */
  showHeader?: boolean;
  /** 指定すると月の切り替えの横に閉じるボタンを出す（モーダル用） */
  onClose?: () => void;
  /** グリッドを親の高さいっぱいに広げる（モーダル用） */
  fillHeight?: boolean;
  /** 表示月が変わったとき（前後ボタン・スワイプ）。ページ側で URL を更新する用 */
  onMonthChange?: (month: string) => void;
  /** 左右スワイプで月を移動するか。ページ側にスワイプ領域がある場合は false にする
   *  （入れ子にすると1回のスワイプで月が2つ進む） */
  swipeable?: boolean;
}

/** 日曜と土曜だけ色を付ける */
const weekdayColor = (day: number): string | undefined =>
  day === 0 ? 'var(--sunday)' : day === 6 ? 'var(--saturday)' : undefined;

export const CalendarView: React.FC<CalendarViewProps> = ({
  value,
  onSelectDate,
  transactions = [],
  showHeader = true,
  onClose,
  fillHeight = false,
  onMonthChange,
  swipeable = true,
  onEditTransaction,
}) => {
  const { rules } = useSettings();
  const [currentMonth, setCurrentMonth] = useState(() => dayjs(value));
  const [selectedDate, setSelectedDate] = useState(() => dayjs(value));
  const [detailVisible, setDetailVisible] = useState(false);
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
    if (onSelectDate) {
      onSelectDate(date.toDate());
    } else {
      setDetailVisible(true);
    }
  };

  const handleMonthChange = (direction: 'prev' | 'next') => {
    const next =
      direction === 'prev' ? currentMonth.subtract(1, 'month') : currentMonth.add(1, 'month');
    setCurrentMonth(next);
    onMonthChange?.(next.format('YYYY-MM'));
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

  // 日付をキーに取引を事前インデックス化する（42マス分の線形探索を避ける）
  const transactionsByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    gridTransactions.forEach((t) => {
      const key = dayjs(t.date).format('YYYY-MM-DD');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    });
    return map;
  }, [gridTransactions]);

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

  const selectedDayTransactions = transactionsByDate.get(selectedDate.format('YYYY-MM-DD')) || [];

  // 内訳を開いたまま日付を渡り歩けるようにする。
  // 動ける範囲は表示中の42日グリッド（＝画面に出ている日付）に合わせる。
  // 月をまたいで動かすと、親から渡される value と表示月がずれるため。
  const gridStart = calendarDays[0];
  const gridEnd = calendarDays[calendarDays.length - 1];
  const canGoPreviousDay = selectedDate.isAfter(gridStart, 'day');
  const canGoNextDay = selectedDate.isBefore(gridEnd, 'day');
  const goToPreviousDay = () => setSelectedDate((prev) => prev.subtract(1, 'day'));
  const goToNextDay = () => setSelectedDate((prev) => prev.add(1, 'day'));

  return (
    <Box
      style={
        fillHeight
          ? { height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--app-page)' }
          : undefined
      }
    >
      {/* 曜日 */}
      <Box pt={fillHeight ? 'calc(12px + env(safe-area-inset-top))' : 0} pb={6}>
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
        enabled={swipeable}
        onPrevious={() => handleMonthChange('prev')}
        onNext={() => handleMonthChange('next')}
        style={fillHeight ? { flex: 1, display: 'flex', flexDirection: 'column' } : undefined}
      >
        <SimpleGrid
          cols={7}
          spacing={0}
          h={fillHeight ? '100%' : undefined}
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
                  minHeight: fillHeight ? 56 : 62,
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
      {showHeader && (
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
          {onClose && (
            <Button variant="default" h={48} onClick={onClose}>閉じる</Button>
          )}
        </Group>
      )}
      {/* 日別の内訳。カレンダーに被せず、その下に並べる。
          画面下から出すシートにすると月の後半が隠れて選べなかったため。 */}
      {onEditTransaction && detailVisible && (
        <Box
          mt="md"
          pt="md"
          mih={220}
          style={{ borderTop: '1px solid var(--ink-1)' }}
        >
          <Group justify="space-between" wrap="nowrap" mb={4}>
            <Group gap={2} wrap="nowrap">
              <ActionIcon
                variant="subtle"
                onClick={goToPreviousDay}
                disabled={!canGoPreviousDay}
                aria-label="前の日へ"
                size={44}
              >
                <IconChevronLeft size={18} />
              </ActionIcon>
              <Text fw={600} fz={16} px={2} className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                {selectedDate.format('M月D日')}（{WEEKDAYS[selectedDate.day()]}）
              </Text>
              <ActionIcon
                variant="subtle"
                onClick={goToNextDay}
                disabled={!canGoNextDay}
                aria-label="次の日へ"
                size={44}
              >
                <IconChevronRight size={18} />
              </ActionIcon>
            </Group>
            <ActionIcon variant="subtle" onClick={() => setDetailVisible(false)} aria-label="内訳を閉じる" size={44}>
              <IconX size={18} />
            </ActionIcon>
          </Group>

          {/* 行の描画は履歴タブと同じ TransactionRow を使う（見た目を揃えるため） */}
          {selectedDayTransactions.length > 0 ? (
            <div className="full-bleed">
              {selectedDayTransactions.map((t, index) => (
                <TransactionRow
                  key={t.id}
                  transaction={t}
                  onEdit={onEditTransaction}
                  divided={index > 0}
                />
              ))}
            </div>
          ) : (
            <Text ta="center" c="dimmed" py="lg" size="sm">
              この日の取引はありません
            </Text>
          )}
        </Box>
      )}
    </Box>
  );
};
