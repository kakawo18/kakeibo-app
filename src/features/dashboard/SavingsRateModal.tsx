'use client';

/** ホームの「貯蓄率」の詳細。選択中の年の貯蓄率の元になった額と、月ごとの率 */
import { useMemo } from 'react';
import { Box, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import { DetailModal } from '@/components/ui/DetailModal';
import { StatTile } from '@/components/ui/StatTile';
import { useSettings } from '@/contexts/SettingsContext';
import { calculateSavingsDetail } from '@/domain/annualSummary';
import { Transaction } from '@/types';
import { formatYen } from '@/utils/money';

interface SavingsRateProps {
  transactions: Transaction[];
  year: number;
}

/** 見出しと、線で区切った行の並び */
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Box component="section" aria-label={title}>
    <Text fz={14} fw={700} pb={6} style={{ borderBottom: '1px solid var(--hairline)' }}>{title}</Text>
    {children}
  </Box>
);

/** モーダルの中身。開いているときだけマウントされ、集計もそのときだけ行う（#108） */
const SavingsRate = ({ transactions, year }: SavingsRateProps) => {
  const { rules, incomeCategories } = useSettings();
  const detail = useMemo(() => {
    // 給与の内訳は、設定のサブカテゴリの並び順で出す
    const salarySubcategories = incomeCategories
      .filter((category) => category.roles.includes('salary_income'))
      .flatMap((category) => category.subcategories.map((sub) => sub.name));
    return calculateSavingsDetail(transactions, rules, year, salarySubcategories);
  }, [transactions, rules, year, incomeCategories]);

  if (detail.months.length === 0) {
    return <Text fz={14} c="dimmed" py="lg" ta="center">{year}年の給与と投資の記録はありません</Text>;
  }

  return (
    <Stack gap="lg">
      <Box>
        <SimpleGrid cols={2} spacing="sm">
          <StatTile label="投資" value={formatYen(detail.investment)} />
          <StatTile label="給与（手取り）" value={formatYen(detail.salaryIncome)} />
        </SimpleGrid>
        <Text fz={14} mt="sm">
          投資 ÷ 給与（手取り）＝ 貯蓄率{' '}
          <Text component="span" fw={700} className="tabular-nums">{detail.savingsRate.toFixed(1)}%</Text>
        </Text>
      </Box>

      {detail.salaryBreakdown.length > 1 && (
        <Section title="給与の内訳">
          {detail.salaryBreakdown.map(({ name, amount }) => (
            <Group key={name} justify="space-between" wrap="nowrap" py={7}>
              <Text fz={14} truncate>{name}</Text>
              <Text fz={14} className="tabular-nums" style={{ flexShrink: 0 }}>{formatYen(amount)}</Text>
            </Group>
          ))}
        </Section>
      )}

      <Section title="月ごとの貯蓄率">
        {detail.months.map(({ month, salaryIncome, investment, savingsRate }) => (
          <Group key={month} wrap="nowrap" gap="sm" py={7} align="baseline">
            <Text fz={14} w={38} style={{ flexShrink: 0 }}>{Number(month.slice(5))}月</Text>
            <Text fz={13} c="dimmed" className="tabular-nums" style={{ flex: 1, minWidth: 0 }}>
              投資 {formatYen(investment)} / 給与 {formatYen(salaryIncome)}
            </Text>
            {/* 給与の無い月は割り算できないので、0%とは書かない */}
            <Text fz={14} fw={700} className="tabular-nums" style={{ flexShrink: 0 }}>
              {savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}
            </Text>
          </Group>
        ))}
      </Section>
    </Stack>
  );
};

interface SavingsRateModalProps extends SavingsRateProps {
  opened: boolean;
  onClose: () => void;
}

export const SavingsRateModal = ({ opened, onClose, ...props }: SavingsRateModalProps) => (
  <DetailModal opened={opened} onClose={onClose} title={`${props.year}年の貯蓄率`}>
    <SavingsRate {...props} />
  </DetailModal>
);
