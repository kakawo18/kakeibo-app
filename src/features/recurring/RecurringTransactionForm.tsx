'use client';

/** 定期取引の登録・編集。削除もここから行う（一覧での誤操作を防ぐため） */
import { useState } from 'react';
import { Button, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { EntryModal, RowSelect } from '@/components/entry/EntryParts';
import { IconTrash } from '@/components/icons';
import { useRecurringTransactions } from '@/contexts/RecurringTransactionsContext';
import { RecurringTransaction } from '@/types';
import { validateName } from '@/utils/validation';
import { RecurringEntry, RecurringEntryValues } from './RecurringEntry';

interface RecurringTransactionFormProps {
  opened: boolean;
  onClose: () => void;
  editingTransaction: RecurringTransaction | null;
}

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1),
  // 29日以降は無い月があり、その月は月末日に記録する（domain/recurring.ts）
  label: `毎月${i + 1}日${i >= 28 ? '（無い月は月末）' : ''}`,
}));

const FormBody = ({
  editing,
  isMobile,
  onClose,
}: {
  editing: RecurringTransaction | null;
  isMobile: boolean;
  onClose: () => void;
}) => {
  const { addRecurringTransaction, updateRecurringTransaction, deleteRecurringTransaction } =
    useRecurringTransactions();
  const [day, setDay] = useState(editing ? String(editing.dayOfMonth) : '');

  const handleSubmit = async ({ text, ...values }: RecurringEntryValues) => {
    // 空文字は「その項目を消す」。新規作成では書かず、編集では削除する（#98）
    const data = { ...values, name: text, dayOfMonth: Number(day), isEnabled: editing?.isEnabled ?? true };
    if (editing) await updateRecurringTransaction(editing.id, data);
    else await addRecurringTransaction(data);
    onClose();
    notifications.show({
      title: '成功',
      message: editing ? '定期取引を更新しました' : '定期取引を作成しました',
      color: 'green',
    });
  };

  const handleDelete = (target: RecurringTransaction) =>
    modals.openConfirmModal({
      title: '定期取引を削除',
      children: (
        <Text size="sm">
          「{target.name}」を削除しますか？この操作は取り消せません。すでに記録した取引は残ります。
        </Text>
      ),
      labels: { confirm: '削除', cancel: 'キャンセル' },
      confirmProps: { color: 'red' },
      // 編集フォーム（モーダル。200）の上に重ねる
      zIndex: 210,
      onConfirm: async () => {
        try {
          await deleteRecurringTransaction(target.id);
          onClose();
          notifications.show({ title: '成功', message: '定期取引を削除しました', color: 'green' });
        } catch (error) {
          console.error('Error deleting recurring transaction:', error);
          notifications.show({
            title: 'エラー',
            message: '削除に失敗しました。もう一度お試しください。',
            color: 'red',
          });
        }
      },
    });

  return (
    <RecurringEntry
      title={editing ? '定期取引を編集' : '定期取引を追加'}
      recurring={editing}
      textLabel="名前"
      textPlaceholder="家賃、サブスクなど"
      validateText={(value) => validateName(value, '名前')}
      dateRow={<RowSelect label="実行日" value={day} options={DAY_OPTIONS} onChange={setDay} />}
      validateDate={() => (day ? null : '実行日を選択してください')}
      submitLabel={editing ? '変更を保存' : '登録する'}
      extra={
        editing && (
          <Button
            variant="subtle"
            color="red"
            fullWidth
            h={48}
            mt={4}
            leftSection={<IconTrash size={18} />}
            onClick={() => handleDelete(editing)}
          >
            この定期取引を削除
          </Button>
        )
      }
      isMobile={isMobile}
      onClose={onClose}
      onSubmit={handleSubmit}
    />
  );
};

export const RecurringTransactionForm: React.FC<RecurringTransactionFormProps> = ({
  opened,
  onClose,
  editingTransaction,
}) => {
  const isMobile = useMediaQuery('(max-width: 768px)') ?? false;
  return (
    <EntryModal
      opened={opened}
      onClose={onClose}
      isMobile={isMobile}
      label={editingTransaction ? '定期取引を編集' : '定期取引を追加'}
    >
      <FormBody
        // 開いている定期取引が変わったら作り直す
        key={editingTransaction?.id ?? 'new'}
        editing={editingTransaction}
        isMobile={isMobile}
        onClose={onClose}
      />
    </EntryModal>
  );
};
