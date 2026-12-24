'use client';

/**
 * ホームの「支出の内訳」で押したカテゴリの、その月の取引
 *
 * スマホでは画面の下半分に出し、下へ引けばすぐに閉じて元の画面に戻る。
 * 上端が画面の真ん中あたりで親指が届くので、「閉じる」を下に並べず、×だけを置いて一覧を広く使う。
 */
import { useMemo, useState } from 'react';
import { FocusTrap } from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { useSettings } from '@/contexts/SettingsContext';
import { useTransactions } from '@/contexts/TransactionsContext';
import { expensesInCategory } from '@/domain/monthOverview';
import { Transaction } from '@/types';
import { TransactionForm } from './TransactionForm';
import { TransactionList } from './TransactionList';

interface CategoryTransactionsProps {
  opened: boolean;
  onClose: () => void;
  /** YYYY-MM */
  month: string;
  category: string;
}

export const CategoryTransactions = ({ opened, onClose, month, category }: CategoryTransactionsProps) => {
  const { transactions } = useTransactions();
  const { rules } = useSettings();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [formOpened, setFormOpened] = useState(false);

  const listed = useMemo(
    () => expensesInCategory(transactions, month, category, rules),
    [transactions, month, category, rules]
  );

  return (
    <>
      {/* 編集のあいだは引っ込め、終わったらここに戻る（モーダルを重ねない） */}
      <AppModal
        opened={opened && !formOpened}
        onClose={onClose}
        title={category}
        withCloseButton
        classNames={{ content: 'half-sheet' }}
      >
        {/* 何もしないと×にフォーカスが移り、開くたびに×が枠で囲まれる */}
        <FocusTrap.InitialFocus />
        <TransactionList
          transactions={listed}
          filter={{ category }}
          emptyText="この月の取引はありません"
          onEditTransaction={(transaction) => {
            setEditing(transaction);
            setFormOpened(true);
          }}
        />
      </AppModal>
      <TransactionForm opened={formOpened} onClose={() => setFormOpened(false)} editingTransaction={editing} />
    </>
  );
};
