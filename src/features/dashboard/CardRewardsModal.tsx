'use client';

/** ホームの「カードのポイント」の詳細。選択中の月の、カードごとのポイントと利用額 */
import { useMemo } from 'react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { DetailModal } from '@/components/ui/DetailModal';
import { HelpTip } from '@/components/ui/HelpTip';
import { useSettings } from '@/contexts/SettingsContext';
import { calculateMonthlyCardRewards } from '@/domain/cardRewards';
import { Transaction } from '@/types';
import { formatMonthLocal, getMonthName } from '@/utils/dateUtils';
import { formatYen } from '@/utils/money';

const formatPoints = (points: number) => `${points.toLocaleString('ja-JP')}pt`;

/** 1% / 0.45%。小数点以下の要らない 0 は出さない */
const formatRate = (rate: number) => `${Number((rate * 100).toFixed(2))}%`;

interface CardRewardsProps {
  transactions: Transaction[];
  month: string;
}

/** モーダルの中身。開いているときだけマウントされ、集計もそのときだけ行う（#108） */
const CardRewards = ({ transactions, month }: CardRewardsProps) => {
  const { paymentMethods } = useSettings();
  const { cardRewards, totalPoints, totalAmount } = useMemo(
    () =>
      calculateMonthlyCardRewards(
        transactions.filter((t) => formatMonthLocal(t.date) === month),
        paymentMethods
      ),
    [transactions, month, paymentMethods]
  );
  const cards = Object.entries(cardRewards)
    .map(([name, card]) => ({ name, ...card, method: paymentMethods.find((m) => m.name === name) }))
    .sort((a, b) => b.points - a.points || b.amount - a.amount);

  if (cards.length === 0) {
    return (
      <Text fz={14} c="dimmed" py="lg" ta="center">
        {getMonthName(month)}は、還元率を設定したカードでの支払いがありません。還元率は設定の「支払方法」で決められます。
      </Text>
    );
  }

  return (
    <Stack gap="md">
      <Box>
        <Group gap={8}>
          <Text fz={36} fw={600} lh={1.2} className="tabular-nums">{formatPoints(totalPoints)}</Text>
          <HelpTip label="ポイントの計算">
            1件ごとに還元率を掛け、1ポイント未満を切り捨てた目安です。カード会社の計算と違うことがあります。
          </HelpTip>
        </Group>
        <Text fz={14} mt={4} className="tabular-nums">
          カードで払った {formatYen(totalAmount)} の {formatRate(totalPoints / totalAmount)} です。
        </Text>
      </Box>

      <Stack gap={0} component="ul" m={0} p={0} style={{ listStyle: 'none' }}>
        {cards.map(({ name, amount, points, method }) => (
          <Group
            key={name}
            component="li"
            justify="space-between"
            wrap="nowrap"
            py={11}
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <Group gap={10} wrap="nowrap" style={{ minWidth: 0 }}>
              <Box w={9} h={9} style={{ flexShrink: 0, background: method?.color ?? 'var(--ink-3)' }} />
              <Box style={{ minWidth: 0 }}>
                <Text fz={15} fw={600} truncate>{name}</Text>
                <Text fz={13} c="dimmed" className="tabular-nums">
                  {formatYen(amount)} の {formatRate(method?.rewardRate ?? 0)}
                </Text>
              </Box>
            </Group>
            <Text fz={15} fw={600} className="tabular-nums" style={{ flexShrink: 0 }}>{formatPoints(points)}</Text>
          </Group>
        ))}
      </Stack>
    </Stack>
  );
};

interface CardRewardsModalProps extends CardRewardsProps {
  opened: boolean;
  onClose: () => void;
}

export const CardRewardsModal = ({ opened, onClose, ...props }: CardRewardsModalProps) => (
  <DetailModal opened={opened} onClose={onClose} title={`${getMonthName(props.month)}のカードのポイント`}>
    <CardRewards {...props} />
  </DetailModal>
);
