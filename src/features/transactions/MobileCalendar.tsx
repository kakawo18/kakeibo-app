'use client';

/**
 * カレンダーのフルスクリーンモーダル
 *
 * 中身は CalendarView。取引フォームの日付選択から使う。
 * 履歴タブでは CalendarView を直接ページに埋め込んでいる。
 */
import { AppModal } from '@/components/ui/AppModal';
import { CalendarView } from './CalendarView';
import { Transaction } from '@/types';

interface MobileCalendarProps {
  opened: boolean;
  onClose: () => void;
  value: Date;
  onSelectDate: (date: Date) => void;
  transactions: Transaction[];
}

export const MobileCalendar: React.FC<MobileCalendarProps> = ({
  opened,
  onClose,
  value,
  onSelectDate,
  transactions,
}) => (
  <AppModal
    opened={opened}
    onClose={onClose}
    withCloseButton={false}
    fullScreen
    padding={0}
    transitionProps={{ duration: 200, transition: 'fade' }}
  >
    <CalendarView
      value={value}
      onSelectDate={onSelectDate}
      transactions={transactions}
      onClose={onClose}
      fillHeight
    />
  </AppModal>
);
