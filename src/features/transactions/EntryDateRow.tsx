'use client';

/** 日付の行。今日と昨日は1回で選べ、ほかの日はカレンダーから選ぶ */
import { useState } from 'react';
import { Popover } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import dayjs from 'dayjs';
import 'dayjs/locale/ja';
import { Transaction } from '@/types';
import { MobileCalendar } from './MobileCalendar';

interface EntryDateRowProps {
  value: Date;
  onChange: (date: Date) => void;
  isMobile: boolean;
  /** カレンダーのマスに日ごとの額を出すための取引（モバイル） */
  transactions: Transaction[];
}

export const EntryDateRow = ({ value, onChange, isMobile, transactions }: EntryDateRowProps) => {
  const [pickerOpened, setPickerOpened] = useState(false);
  const today = dayjs();
  const yesterday = today.subtract(1, 'day');
  const selected = dayjs(value);
  const isToday = selected.isSame(today, 'day');
  const isYesterday = selected.isSame(yesterday, 'day');
  const isOther = !isToday && !isYesterday;

  const otherLabel = isOther
    ? selected.format(selected.isSame(today, 'year') ? 'M月D日' : 'YYYY年M月D日')
    : '日付を選ぶ';

  const select = (date: Date) => {
    onChange(date);
    setPickerOpened(false);
  };

  const otherButton = (
    <button
      type="button"
      className="entry-date"
      aria-pressed={isOther}
      aria-label={isOther ? `日付 ${otherLabel}。選び直す` : undefined}
      onClick={() => setPickerOpened((opened) => !opened)}
    >
      {otherLabel}
    </button>
  );

  return (
    <div className="entry-row" role="group" aria-label="日付">
      <span className="entry-row-label">日付</span>
      <div style={{ display: 'flex' }}>
        <button type="button" className="entry-date" aria-pressed={isToday} onClick={() => select(today.toDate())}>
          今日
        </button>
        <button
          type="button"
          className="entry-date"
          aria-pressed={isYesterday}
          onClick={() => select(yesterday.toDate())}
        >
          昨日
        </button>
        {isMobile ? (
          <>
            {otherButton}
            <MobileCalendar
              opened={pickerOpened}
              onClose={() => setPickerOpened(false)}
              value={value}
              onChange={select}
              isSelector
              transactions={transactions}
            />
          </>
        ) : (
          <Popover opened={pickerOpened} onChange={setPickerOpened} position="bottom-end" shadow="md" radius={12}>
            <Popover.Target>{otherButton}</Popover.Target>
            <Popover.Dropdown>
              <DatePicker
                locale="ja"
                firstDayOfWeek={0}
                monthLabelFormat="YYYY年M月"
                yearLabelFormat="YYYY年"
                defaultDate={selected.format('YYYY-MM-DD')}
                value={selected.format('YYYY-MM-DD')}
                onChange={(date) => date && select(dayjs(date).toDate())}
              />
            </Popover.Dropdown>
          </Popover>
        )}
      </div>
    </div>
  );
};
