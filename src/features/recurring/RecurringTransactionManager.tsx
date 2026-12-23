'use client';

/** 定期取引の一覧。行を押すと編集し、右のスイッチで一時的に止められる */
import { useState } from 'react';
import { Box, Button, Group, Paper, Stack, Switch, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@/components/icons';
import { AppModal } from '@/components/ui/AppModal';
import { pressable } from '@/components/ui/pressable';
import { useRecurringTransactions } from '@/contexts/RecurringTransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { RecurringTransaction } from '@/types';
import { formatYen } from '@/utils/money';
import { RecurringTransactionForm } from './RecurringTransactionForm';

interface RecurringTransactionManagerProps {
  opened: boolean;
  onClose: () => void;
}

export const RecurringTransactionManager: React.FC<RecurringTransactionManagerProps> = ({
  opened,
  onClose,
}) => {
  const { recurringTransactions, loading, error, updateRecurringTransaction } = useRecurringTransactions();
  const { rules } = useSettings();
  const [formOpened, setFormOpened] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<RecurringTransaction | null>(null);

  const openForm = (transaction: RecurringTransaction | null) => {
    setEditingTransaction(transaction);
    setFormOpened(true);
  };

  const handleToggleEnabled = async (transaction: RecurringTransaction) => {
    try {
      await updateRecurringTransaction(transaction.id, { isEnabled: !transaction.isEnabled });
    } catch (error) {
      console.error('Error toggling recurring transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '更新に失敗しました。もう一度お試しください。',
        color: 'red',
      });
    }
  };

  const renderRow = (transaction: RecurringTransaction, index: number) => {
    const subcategory = rules.subcategoryName(transaction);
    const details = [
      `毎月${transaction.dayOfMonth}日`,
      rules.categoryName(transaction) + (subcategory ? `・${subcategory}` : ''),
      transaction.paymentMethod,
    ].filter(Boolean);
    return (
      <Group
        key={transaction.id}
        gap={0}
        wrap="nowrap"
        style={{ borderTop: index > 0 ? '1px solid var(--hairline)' : undefined }}
      >
        <Group
          className="ledger-row"
          gap={12}
          wrap="nowrap"
          mih={64}
          pl="md"
          pr={12}
          py={9}
          style={{ flex: 1, minWidth: 0, cursor: 'pointer', opacity: transaction.isEnabled ? 1 : 0.5 }}
          {...pressable(() => openForm(transaction), `${transaction.name}を編集`)}
        >
          <Box style={{ minWidth: 0, flex: 1 }}>
            <Text fz={15} fw={600} truncate lh={1.4}>{transaction.name}</Text>
            <Text fz={13} c="dimmed" truncate lh={1.4}>{details.join('、')}</Text>
          </Box>
          <Text fz={16} fw={700} className="tabular-nums" style={{ flexShrink: 0 }}>
            {formatYen(transaction.amount)}
          </Text>
        </Group>
        {/* スイッチのまわりも押せるように、欄いっぱいをラベルにする */}
        <Box component="label" pr="md" pl={4} style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
          <Switch
            checked={transaction.isEnabled}
            onChange={() => handleToggleEnabled(transaction)}
            aria-label={`${transaction.name}を有効にする`}
          />
        </Box>
      </Group>
    );
  };

  return (
    <>
      <AppModal opened={opened} onClose={onClose} title="定期取引の管理" size="lg">
        <Stack>
          {error ? (
            // 取得に失敗したときは「登録されていません」と区別する（#105）
            <Text ta="center" c="red" role="alert">
              定期取引を読み込めませんでした。通信状態を確認して、画面を開き直してください。
            </Text>
          ) : loading ? (
            <Text ta="center">読み込み中...</Text>
          ) : recurringTransactions.length === 0 ? (
            <Text ta="center" c="dimmed">定期取引が登録されていません</Text>
          ) : (
            <Paper className="ledger-card" style={{ overflow: 'hidden' }}>
              {recurringTransactions.map(renderRow)}
            </Paper>
          )}

          <Group justify="flex-end" className="modal-actions">
            <Button variant="default" onClick={onClose}>閉じる</Button>
            <Button leftSection={<IconPlus size={16} />} onClick={() => openForm(null)}>
              新しく追加
            </Button>
          </Group>
        </Stack>
      </AppModal>

      <RecurringTransactionForm
        opened={formOpened}
        onClose={() => setFormOpened(false)}
        editingTransaction={editingTransaction}
      />
    </>
  );
};
