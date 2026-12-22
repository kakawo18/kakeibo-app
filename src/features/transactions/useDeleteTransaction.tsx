'use client';

import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { useTransactions } from '@/contexts/TransactionsContext';
import { notifySaved } from '@/contexts/writeResult';

/** 確認してから取引を削除する */
export const useDeleteTransaction = () => {
  const { deleteTransaction } = useTransactions();

  return (id: string, onDeleted: () => void) =>
    modals.openConfirmModal({
      title: '取引を削除',
      children: <Text size="sm">この取引を削除しますか？この操作は取り消せません。</Text>,
      labels: { confirm: '削除', cancel: 'キャンセル' },
      confirmProps: { color: 'red' },
      // 編集フォーム（モーダル。200）の上に重ねる
      zIndex: 210,
      onConfirm: async () => {
        try {
          const result = await deleteTransaction(id);
          onDeleted();
          notifySaved(result, '取引を削除しました');
        } catch (error) {
          console.error('Error deleting transaction:', error);
          notifications.show({
            title: 'エラー',
            message: '削除に失敗しました。もう一度お試しください。',
            color: 'red',
          });
        }
      },
    });
};
