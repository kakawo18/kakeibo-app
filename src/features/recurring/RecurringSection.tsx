'use client';

/**
 * 毎月の定期取引
 *
 * - useRecurringSummary: 合計の取得。ホームは合計だけを出す（dashboard の StatLinks）
 * - RecurringSection: 設定タブの一覧。行を押すと編集し、右のスイッチで一時的に止められる
 *
 * 合計は有効な定期取引だけ（1か月分）。集計は src/domain/recurring.ts の summarizeRecurring。
 */
import { useMemo, useState } from 'react';
import { Box, Button, Group, Switch, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@/components/icons';
import { pressable } from '@/components/ui/pressable';
import { Section } from '@/components/ui/Section';
import { useRecurringTransactions } from '@/contexts/RecurringTransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { RecurringSummary, summarizeRecurring } from '@/domain/recurring';
import { RecurringTransaction } from '@/types';
import { formatYen } from '@/utils/money';
import { RecurringTransactionForm } from './RecurringTransactionForm';

/** 有効な定期取引の毎月の合計と内訳 */
export const useRecurringSummary = () => {
  const { recurringTransactions, loading, error } = useRecurringTransactions();
  const { rules } = useSettings();
  const summary = useMemo(
    () => summarizeRecurring(recurringTransactions, rules),
    [recurringTransactions, rules]
  );
  return { summary, loading, error };
};

/** 合計の行。投資や立替が混ざるときだけ、支出との内訳を添える */
const totalNote = ({ expense, investment, other, total }: RecurringSummary) =>
  expense === total
    ? null
    : [
        ['支出', expense] as const,
        ['投資', investment] as const,
        ['立替など', other] as const,
      ]
        .filter(([, amount]) => amount > 0)
        .map(([label, amount]) => `${label} ${formatYen(amount)}`)
        .join('、');

const RecurringRow = ({ transaction, onEdit }: { transaction: RecurringTransaction; onEdit: () => void }) => {
  const { updateRecurringTransaction } = useRecurringTransactions();
  const { rules } = useSettings();
  const details = [
    `毎月${transaction.dayOfMonth}日`,
    rules.chartKey(transaction),
    transaction.paymentMethod,
  ].filter(Boolean);

  const toggle = async () => {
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

  return (
    <Group gap={0} wrap="nowrap" style={{ borderTop: '1px solid var(--hairline)' }}>
      <Group
        className="ledger-row"
        gap={12}
        wrap="nowrap"
        mih={60}
        py={8}
        style={{ flex: 1, minWidth: 0, cursor: 'pointer', opacity: transaction.isEnabled ? 1 : 0.5 }}
        {...pressable(onEdit, `${transaction.name}を編集`)}
      >
        <Box style={{ minWidth: 0, flex: 1 }}>
          <Text fz={15} fw={600} truncate lh={1.4}>{transaction.name}</Text>
          <Text fz={13} c="dimmed" truncate lh={1.4}>{details.join('、')}</Text>
        </Box>
        <Text fz={15} fw={700} className="tabular-nums" style={{ flexShrink: 0 }}>
          {formatYen(transaction.amount)}
        </Text>
      </Group>
      {/* スイッチのまわりも押せるように、欄いっぱいをラベルにする */}
      <Box component="label" pl={14} style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
        <Switch
          checked={transaction.isEnabled}
          onChange={() => void toggle()}
          aria-label={`${transaction.name}を有効にする`}
        />
      </Box>
    </Group>
  );
};

export const RecurringSection = () => {
  const { recurringTransactions } = useRecurringTransactions();
  const { summary, loading, error } = useRecurringSummary();
  const [formOpened, setFormOpened] = useState(false);
  const [editing, setEditing] = useState<RecurringTransaction | null>(null);

  const openForm = (transaction: RecurringTransaction | null) => {
    setEditing(transaction);
    setFormOpened(true);
  };

  const renderBody = () => {
    if (error) {
      // 取得に失敗したときは「登録されていません」と区別する（#105）
      return (
        <Text size="sm" c="red" role="alert">
          定期取引を読み込めませんでした。通信状態を確認して、画面を開き直してください。
        </Text>
      );
    }
    if (loading) return <Text size="sm" c="dimmed">読み込み中…</Text>;
    if (recurringTransactions.length === 0) {
      return (
        <Text fz={14} c="dimmed">
          家賃やサブスクを登録すると、支払う日にホームへ出て、押すだけで記録できます。
        </Text>
      );
    }
    const note = totalNote(summary);
    return (
      <>
        {recurringTransactions.map((transaction) => (
          <RecurringRow key={transaction.id} transaction={transaction} onEdit={() => openForm(transaction)} />
        ))}
        <Group justify="space-between" align="baseline" gap={8} pt={10} style={{ borderTop: '1px solid var(--ink-1)' }}>
          <Text fz={15}>毎月の合計</Text>
          <Text fz={18} fw={700} className="tabular-nums">{formatYen(summary.total)}</Text>
        </Group>
        {note && <Text fz={13} c="dimmed" ta="right" className="tabular-nums">{note}</Text>}
      </>
    );
  };

  return (
    <Section
      title="定期取引"
      help="毎月決まった日に払うものです。その日になるとホームに出るので、額を確かめて記録します。スイッチを切ると、ホームにも合計にも出なくなります。"
      aside={
        <Button variant="default" h={44} px="md" leftSection={<IconPlus size={14} />} aria-label="定期取引を追加" onClick={() => openForm(null)}>
          追加
        </Button>
      }
    >
      {renderBody()}
      <RecurringTransactionForm
        opened={formOpened}
        onClose={() => setFormOpened(false)}
        editingTransaction={editing}
      />
    </Section>
  );
};
