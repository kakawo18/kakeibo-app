'use client';

import { Box, Button, Group, Stack, Text } from '@mantine/core';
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
    <Box
      component="section"
      aria-label="まだ記録していない定期取引"
      pl="lg"
      pr={10}
      style={{ background: 'var(--accent-soft)', borderRadius: 'var(--radius-card)' }}
    >
      <Stack gap={0}>
        {recurringTransactions.map((transaction, index) => (
          <Group
            key={transaction.id}
            justify="space-between"
            wrap="nowrap"
            py={10}
            style={index > 0 ? { borderTop: '1px solid var(--hairline)' } : undefined}
          >
            <Box style={{ minWidth: 0, flex: 1 }}>
              <Text fz={14} truncate>
                <Text component="span" fz={14} fw={700}>{transaction.name}</Text>
                <Text component="span" fz={14} className="tabular-nums" ml={8}>
                  {formatYen(transaction.amount)}
                </Text>
              </Text>
              <Text fz={13} c="dimmed">
                毎月{transaction.dayOfMonth}日、まだ記録していません
              </Text>
            </Box>
            <Button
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
      </Stack>
    </Box>
  );
};
