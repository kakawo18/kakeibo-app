'use client';

/**
 * 履歴のカレンダー。使った額を、日ごとのマスの棒の高さで示す
 *
 * 先の日には、1日に使える目安を点線で出す。日付を押すと、その日の取引と「18日に記録する」が下に出る。
 * 計算は domain/spendingCalendar.ts。取引フォームの日付選びは CalendarView で、これとは別。
 */
import { useMemo, useState } from 'react';
import { Group, Text } from '@mantine/core';
import { IconPlus } from '@/components/icons';
import { HelpTip } from '@/components/ui/HelpTip';
import { useSettings } from '@/contexts/SettingsContext';
import { DEFAULT_MONTHLY_BUDGET } from '@/domain/budget';
import { summarizeListTotals } from '@/domain/listTotals';
import { CalendarDay, calculateSpendingCalendar } from '@/domain/spendingCalendar';
import { Transaction } from '@/types';
import { WEEKDAYS } from '@/utils/dateUtils';
import { formatYen } from '@/utils/money';
import { ListTotalsLine } from './ListTotalsLine';
import { TransactionRow } from './TransactionRow';

/** マスの高さ 60px のうち、日付の数字に重ならずに棒へ使える高さ(px) */
const BAR_AREA = 34;
/** 少額の日も、使ったことが分かる高さ(px) */
const BAR_MIN = 3;

interface SpendingCalendarProps {
  /** YYYY-MM */
  month: string;
  transactions: Transaction[];
  onEditTransaction: (transaction: Transaction) => void;
  /** 選んだ日に記録する */
  onAddOn: (date: Date) => void;
}

const describeDay = (monthNumber: number, { day, expense, income, transactions, allowance }: CalendarDay) =>
  [
    `${monthNumber}月${day}日`,
    expense > 0 && `支出${expense.toLocaleString()}円`,
    income > 0 && `収入${income.toLocaleString()}円`,
    transactions.length === 0 && (allowance ? `使える目安${allowance.toLocaleString()}円` : '取引なし'),
  ].filter(Boolean).join('、');

export const SpendingCalendar = ({ month, transactions, onEditTransaction, onAddOn }: SpendingCalendarProps) => {
  const { rules, settings } = useSettings();
  const budget = settings?.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET;
  const { pace, leadingBlanks, days, max } = useMemo(
    () => calculateSpendingCalendar(transactions, month, budget, rules),
    [transactions, month, budget, rules]
  );
  const isCurrent = pace.period === 'current';

  // 選んだ日は月と組で持ち、月が変わったら選び直しにする。今月は、選ぶまで今日を開いておく
  const [picked, setPicked] = useState<{ month: string; day: number } | null>(null);
  const selectedDay = picked?.month === month ? picked.day : isCurrent ? pace.lastDay : null;
  const selected = selectedDay === null ? null : days[selectedDay - 1];

  const [year, monthNumber] = month.split('-').map(Number);
  const weekdayOf = (day: number) => WEEKDAYS[(leadingBlanks + day - 1) % 7];
  const height = (amount: number) => Math.max(BAR_MIN, Math.round((amount / max) * BAR_AREA));
  const dayTotals = selected && summarizeListTotals(selected.transactions, rules);
  const selectedLabel = selected ? `${selected.day}日（${weekdayOf(selected.day)}）` : '';

  return (
    <div>
      <div className="list-totals spending-summary">
        {isCurrent && budget > 0 ? (
          <Text fz={14}>
            {pace.remaining >= 0 ? '今月はあと' : '予算を超えた額'}{' '}
            <Text component="span" fz={15} fw={600} className={`tabular-nums ${pace.remaining < 0 ? 'amount-over' : ''}`}>
              {formatYen(Math.abs(pace.remaining))}
            </Text>
          </Text>
        ) : (
          <ListTotalsLine totals={summarizeListTotals(days.flatMap((day) => day.transactions), rules)} />
        )}
        <HelpTip label="カレンダー">
          棒の高さは、その日に使った額。家賃などの「予算の外」の支出は棒に入れず、点で示す。点は、棒に入らない取引（収入や投資も）がある日。
          {pace.perDay !== null && '先の日の点線は、1日に使える目安。'}
        </HelpTip>
        {pace.perDay !== null && (
          <Text fz={14} ml="auto">
            1日 <Text component="span" fz={15} fw={600} className="tabular-nums">{formatYen(pace.perDay)}</Text> まで
          </Text>
        )}
      </div>

      <section className="spending-calendar" aria-label="日ごとの支出">
        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
        </div>
        <div className="calendar-days">
          {days.map((day) => {
            const isToday = isCurrent && day.day === pace.lastDay;
            const outsideOnly = day.spent === 0 && day.transactions.length > 0;
            return (
              <button
                key={day.day}
                type="button"
                className="calendar-day"
                style={day.day === 1 ? { gridColumnStart: leadingBlanks + 1 } : undefined}
                aria-label={describeDay(monthNumber, day)}
                aria-pressed={day.day === selectedDay}
                aria-current={isToday ? 'date' : undefined}
                data-future={day.future || undefined}
                onClick={() => setPicked({ month, day: day.day })}
              >
                <span>{day.day}</span>
                {day.spent > 0 ? (
                  <span className="calendar-bar" style={{ height: height(day.spent) }} />
                ) : outsideOnly ? (
                  <span className="calendar-dot" />
                ) : (
                  day.allowance !== null && (
                    <span className="calendar-allowance" style={{ height: height(day.allowance) }} />
                  )
                )}
              </button>
            );
          })}
        </div>
      </section>

      {selected && dayTotals && (
        <section className="calendar-detail" aria-label={selectedLabel}>
          <div className="day-head">
            <span>{isCurrent && selected.day === pace.lastDay && '今日、'}{selectedLabel}</span>
            {selected.transactions.length > 1 ? (
              <Group gap="sm"><ListTotalsLine totals={dayTotals} /></Group>
            ) : selected.transactions.length === 0 ? (
              <span className="calendar-note">
                {selected.allowance !== null ? `使える目安は ${formatYen(selected.allowance)}` : '取引はありません'}
              </span>
            ) : null}
          </div>
          {selected.transactions.map((transaction, index) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              onEdit={onEditTransaction}
              divided={index > 0}
            />
          ))}
          <button
            type="button"
            className="calendar-add"
            data-divided={selected.transactions.length > 0 || undefined}
            onClick={() => onAddOn(new Date(year, monthNumber - 1, selected.day))}
          >
            <IconPlus size={18} />
            {selected.day}日に記録する
          </button>
        </section>
      )}
    </div>
  );
};
