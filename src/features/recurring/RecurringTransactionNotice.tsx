'use client';

import { Box, Button, Group, Text } from '@mantine/core';
import { RecurringTransaction } from '@/types';
import { formatYen } from '@/utils/money';

interface RecurringTransactionNoticeProps {
  recurringTransactions: RecurringTransaction[];
  onRecord: (transaction: RecurringTransaction) => void;
}

/** 今月まだ記録していない定期取引。1件につき1行で、その場で記録できる */
export const RecurringTransactionNotice: React.FC<RecurringTransactionNoticeProps> = ({
  recurringTransactions,
  onRecord,
}) => {
  if (recurringTransactions.length === 0) return null;

  return (
    <section aria-label="まだ記録していない定期取引" className="section-body">
      {recurringTransactions.map((transaction) => (
        <Group key={transaction.id} justify="space-between" wrap="nowrap" py={6}>
          <Box style={{ minWidth: 0, flex: 1 }}>
            <Text fz={15} truncate>
              <Text component="span" fz={15} fw={600}>{transaction.name}</Text>
              <Text component="span" fz={15} className="tabular-nums" ml={8}>
                {formatYen(transaction.amount)}
              </Text>
            </Text>
            <Text fz={13} c="dimmed">
              毎月{transaction.dayOfMonth}日、未記録
            </Text>
          </Box>
          <Button
            variant="default"
            h={44}
            px="md"
            onClick={() => onRecord(transaction)}
            aria-label={`${transaction.name}を記録する`}
            style={{ flexShrink: 0 }}
          >
            記録する
          </Button>
        </Group>
      ))}
    </section>
  );
};
