'use client';

/**
 * 収入・支出・収支と、前月との差
 *
 * 収入の行は押すと内訳を開く（支出の内訳は下にいつも出ている）。
 */
import { Box, Text } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';
import { pressable } from '@/components/ui/pressable';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { Section } from '@/components/ui/Section';
import { MonthOverview } from '@/domain/monthOverview';
import { formatDiff, formatSignedYen, formatYen } from '@/utils/money';

/** 差の列の名前。今月の途中は、前月の同じ日までと比べている */
const diffHeading = (comparedUntilDay: number | null) =>
  comparedUntilDay === null ? '前月との差' : `前月の${comparedUntilDay}日までとの差`;

interface RowProps {
  label: string;
  note?: string;
  value: string;
  memoryKey: string;
  diff: number | undefined;
  color?: string;
  onPress?: () => void;
}

const Row = ({ label, note, value, memoryKey, diff, color, onPress }: RowProps) => (
  <Box
    className={`amount-row${onPress ? ' ledger-row' : ''}`}
    py={7}
    style={{ cursor: onPress ? 'pointer' : undefined }}
    {...(onPress ? pressable(onPress, `${label} ${value}。内訳を開く`) : {})}
  >
    <span className="amount-name">
      {label}
      {note && <Text component="span" fz={13} c="dimmed" ml={8}>{note}</Text>}
    </span>
    <span className="amount-value tabular-nums" style={{ color }}>
      <RollingNumber text={value} memoryKey={memoryKey} />
    </span>
    {diff !== undefined && <span className="amount-diff tabular-nums">{formatDiff(diff)}</span>}
    <span className="amount-more">{onPress && <IconChevronRight size={14} aria-hidden />}</span>
  </Box>
);

interface MonthTotalsProps {
  overview: MonthOverview;
  month: string;
  onOpenIncome?: () => void;
}

export const MonthTotals = ({ overview, month, onOpenIncome }: MonthTotalsProps) => {
  const { totals, diff, comparedUntilDay, categories } = overview;
  // 上の「使った」額と食い違って見えないよう、予算の外の支出を含むことを添える
  const outside = categories.filter((category) => category.outsideBudget);
  const expenseNote =
    outside.length === 0 ? undefined : outside.length === 1 ? `${outside[0].name}込み` : '予算外込み';

  return (
    <Section title="収入と支出" aside={diff && diffHeading(comparedUntilDay)}>
      <Row label="収入" value={formatYen(totals.income)} memoryKey={`income:${month}`} diff={diff?.income} onPress={onOpenIncome} />
      <Row label="支出" note={expenseNote} value={formatYen(totals.expense)} memoryKey={`expense:${month}`} diff={diff?.expense} />
      <Row
        label="収支"
        value={formatSignedYen(totals.net)}
        memoryKey={`net:${month}`}
        diff={diff?.net}
        color={totals.net > 0 ? 'var(--income)' : totals.net < 0 ? 'var(--expense)' : undefined}
      />
    </Section>
  );
};
