'use client';

/** ホームの「投資」の詳細。選択中の年の投資額と、月ごとの記録 */
import { useMemo } from 'react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { DetailModal } from '@/components/ui/DetailModal';
import { useSettings } from '@/contexts/SettingsContext';
import { calculateYearlyInvestment } from '@/domain/annualSummary';
import { Transaction } from '@/types';
import { formatYen } from '@/utils/money';

interface InvestmentProps {
  transactions: Transaction[];
  year: number;
}

/** モーダルの中身。開いているときだけマウントされ、集計もそのときだけ行う（#108） */
const Investment = ({ transactions, year }: InvestmentProps) => {
  const { rules } = useSettings();
  const { total, byCategory, months } = useMemo(
    () => calculateYearlyInvestment(transactions, rules, year),
    [transactions, rules, year]
  );

  const itemLabel = (item: Transaction) =>
    `${item.date.getDate()}日 ${item.description || rules.chartKey(item)}`;

  if (months.length === 0) {
    return <Text fz={14} c="dimmed" py="lg" ta="center">{year}年の投資の記録はありません</Text>;
  }

  return (
    <Stack gap="lg">
      <Box>
        <Text className="overline-label" mb={2}>{year}年の合計</Text>
        <Text fz={26} fw={700} lh={1.2} className="tabular-nums">{formatYen(total)}</Text>
        <Text fz={13} c="dimmed" mt={2}>積み立てた元本の額です（時価ではありません）</Text>
      </Box>

      {/* 1つだけなら合計と同じ額が並ぶだけなので出さない */}
      {byCategory.length > 1 && <CategoryBars items={byCategory} />}

      <Box>
        {months.map(({ month, total: monthTotal, transactions: items }) => (
          <Box
            key={month}
            component="section"
            aria-label={`${Number(month.slice(5))}月`}
            py={9}
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <Group justify="space-between" wrap="nowrap" gap="sm">
              <Text fz={14} fw={700} w={38} style={{ flexShrink: 0 }}>{Number(month.slice(5))}月</Text>
              {/* 1件だけの月は、同じ額を2行に書かずに1行で済ませる */}
              <Text fz={14} c="dimmed" truncate style={{ flex: 1, minWidth: 0 }}>
                {items.length === 1 ? itemLabel(items[0]) : `${items.length}件`}
              </Text>
              <Text fz={14} fw={700} className="tabular-nums" style={{ flexShrink: 0 }}>{formatYen(monthTotal)}</Text>
            </Group>
            {items.length > 1 &&
              items.map((item) => (
                <Group key={item.id} justify="space-between" wrap="nowrap" gap="sm" pl={50} pt={6}>
                  <Text fz={13} c="dimmed" truncate style={{ flex: 1, minWidth: 0 }}>{itemLabel(item)}</Text>
                  <Text fz={13} c="dimmed" className="tabular-nums" style={{ flexShrink: 0 }}>
                    {formatYen(item.amount)}
                  </Text>
                </Group>
              ))}
          </Box>
        ))}
      </Box>
    </Stack>
  );
};

interface InvestmentModalProps extends InvestmentProps {
  opened: boolean;
  onClose: () => void;
}

export const InvestmentModal = ({ opened, onClose, ...props }: InvestmentModalProps) => (
  <DetailModal opened={opened} onClose={onClose} title={`${props.year}年の投資`}>
    <Investment {...props} />
  </DetailModal>
);
