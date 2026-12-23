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

      {months.map(({ month, total: monthTotal, transactions: items }) => (
        <Box key={month} component="section" aria-label={`${Number(month.slice(5))}月`}>
          <Group justify="space-between" pb={6} style={{ borderBottom: '1px solid var(--hairline)' }}>
            <Text fz={14} fw={700}>{Number(month.slice(5))}月</Text>
            <Text fz={14} fw={700} className="tabular-nums">{formatYen(monthTotal)}</Text>
          </Group>
          {items.map((item) => (
            <Group key={item.id} justify="space-between" wrap="nowrap" gap="sm" py={7}>
              <Text fz={13} c="dimmed" className="tabular-nums" w={34} style={{ flexShrink: 0 }}>
                {item.date.getDate()}日
              </Text>
              <Text fz={14} truncate style={{ flex: 1, minWidth: 0 }}>
                {item.description || rules.chartKey(item)}
              </Text>
              <Text fz={14} className="tabular-nums" style={{ flexShrink: 0 }}>{formatYen(item.amount)}</Text>
            </Group>
          ))}
        </Box>
      ))}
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
