'use client';

/** 定期取引の今月の分を、金額などを確かめて記録する画面 */
import { useMediaQuery } from '@mantine/hooks';
import { EntryModal } from '@/components/entry/EntryParts';
import { notifySaved } from '@/contexts/writeResult';
import { WriteResult } from '@/data/pendingWrite';
import { RecurringTransaction } from '@/types';
import { formatDateJa } from '@/utils/dateUtils';
import { validateDescription } from '@/utils/validation';
import { RecurringEntry, RecurringEntryValues } from './RecurringEntry';

interface RecurringTransactionConfirmProps {
  opened: boolean;
  onClose: () => void;
  transaction: RecurringTransaction | null;
  onConfirm: (data: {
    amount: number;
    category: string;
    subcategory?: string;
    paymentMethod?: string;
    date: Date;
    description?: string;
  }) => Promise<WriteResult>;
}

/** 実行日を今月の日付に変換する（31日設定の2月など、月の日数を超える場合は月末日に丸める） */
const getExecutionDate = (dayOfMonth: number): Date => {
  const today = new Date();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return new Date(today.getFullYear(), today.getMonth(), Math.min(dayOfMonth, daysInMonth));
};

export const RecurringTransactionConfirm: React.FC<RecurringTransactionConfirmProps> = ({
  opened,
  onClose,
  transaction,
  onConfirm,
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)') ?? false;
  if (!transaction) return null;

  const date = getExecutionDate(transaction.dayOfMonth);

  const handleSubmit = async (values: RecurringEntryValues) => {
    const result = await onConfirm({
      amount: values.amount,
      category: values.category,
      subcategory: values.subcategory || undefined,
      paymentMethod: values.paymentMethod || undefined,
      date,
      description: values.text || undefined,
    });
    onClose();
    notifySaved(result, '取引を記録しました');
  };

  return (
    <EntryModal opened={opened} onClose={onClose} isMobile={isMobile} label={`${transaction.name}を記録`}>
      <RecurringEntry
        key={transaction.id}
        title={`${transaction.name}を記録`}
        recurring={transaction}
        // メモの初期値は定期取引の名前
        textLabel="メモ"
        textPlaceholder="店の名前など"
        validateText={validateDescription}
        dateRow={
          <div className="entry-row">
            <span className="entry-row-label">日付</span>
            <span>{formatDateJa(date)}</span>
          </div>
        }
        submitLabel="記録する"
        isMobile={isMobile}
        onClose={onClose}
        onSubmit={handleSubmit}
      />
    </EntryModal>
  );
};
