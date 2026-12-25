'use client';

/** ホームの「貯蓄率」の詳細。選択中の年の貯蓄率の元になった額と、月ごとの率 */
import { useMemo } from 'react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { DetailModal } from '@/components/ui/DetailModal';
import { Section } from '@/components/ui/Section';
import { useSettings } from '@/contexts/SettingsContext';
import { calculateSavingsDetail } from '@/domain/annualSummary';
import { Transaction } from '@/types';
import { formatYen } from '@/utils/money';

interface SavingsRateProps {
  transactions: Transaction[];
  year: number;
}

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
    <Stack gap={28}>
      <Box>
        <Text fz={36} fw={600} lh={1.2} className="tabular-nums">{detail.savingsRate.toFixed(1)}%</Text>
        <Text fz={14} mt={4}>
          投資した {formatYen(detail.investment)} を、給与の手取り {formatYen(detail.salaryIncome)} で割った割合です。
        </Text>
      </Box>

      {detail.salaryBreakdown.length > 1 && (
        <Section title="給与の内訳">
          {detail.salaryBreakdown.map(({ name, amount }) => (
            <Group key={name} justify="space-between" wrap="nowrap" py={6}>
              <Text fz={15} truncate>{name}</Text>
              <Text fz={15} className="tabular-nums" style={{ flexShrink: 0 }}>{formatYen(amount)}</Text>
            </Group>
          ))}
        </Section>
      )}

      <Section title="月ごとの貯蓄率">
        <table className="ledger-table">
          <thead>
            <tr>
              <th scope="col">月</th>
              <th scope="col">投資</th>
              <th scope="col">給与</th>
              <th scope="col">貯蓄率</th>
            </tr>
          </thead>
          <tbody>
            {detail.months.map(({ month, salaryIncome, investment, savingsRate }) => (
              <tr key={month}>
                <td>{Number(month.slice(5))}月</td>
                <td>{formatYen(investment)}</td>
                <td>{formatYen(salaryIncome)}</td>
                {/* 給与の無い月は割り算できないので、0%とは書かない */}
                <td>{savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
