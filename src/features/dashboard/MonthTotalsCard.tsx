'use client';

/**
 * 収入・支出・収支と、前月との差
 *
 * 収入の列は押すと内訳を開く（支出の内訳は下のカードにいつも出ている）。
 */
import { Box, Paper, Text } from '@mantine/core';
import { IconChevronRight } from '@/components/icons';
import { pressable } from '@/components/ui/pressable';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { MonthOverview } from '@/domain/monthOverview';

/** +¥1,200 / -¥1,200 */
const signedYen = (amount: number) => `${amount < 0 ? '-' : '+'}¥${Math.abs(amount).toLocaleString()}`;

const Column = ({
  label,
  note,
  value,
  memoryKey,
  diff,
  color,
  onPress,
}: {
  label: string;
  note?: string;
  value: string;
  memoryKey: string;
  diff: number | undefined;
  color?: string;
  onPress?: () => void;
}) => (
  <Box
    style={{ minWidth: 0, cursor: onPress ? 'pointer' : undefined }}
    {...(onPress ? pressable(onPress, `${label} ${value}。内訳を開く`) : {})}
  >
    <Text className="overline-label" truncate style={{ letterSpacing: '-0.02em' }}>
      {label}
      {note && <span style={{ fontSize: 11, marginLeft: 3 }}>{note}</span>}
      {onPress && <IconChevronRight size={13} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden />}
    </Text>
    <Text
      fw={700}
      className="tabular-nums"
      // 桁が多いときや幅の狭い端末でも折り返さず、列に収まる大きさまで縮める
      style={{
        fontSize: value.length > 9 ? 'clamp(12px, 3.9vw, 15px)' : 'clamp(14px, 4.6vw, 18px)',
        lineHeight: 1.5,
        letterSpacing: '-0.03em',
        whiteSpace: 'nowrap',
        color,
      }}
    >
      <RollingNumber text={value} memoryKey={memoryKey} />
    </Text>
    {diff !== undefined && (
      <Text fz={12} c="dimmed" className="tabular-nums" style={{ letterSpacing: '-0.03em' }}>
        {diff === 0 ? (
          '前月と同じ'
        ) : (
          // 額が大きくて1行に収まらないときは、額の途中ではなく手前で折り返す
          <>前月より <span style={{ whiteSpace: 'nowrap' }}>{signedYen(diff)}</span></>
        )}
      </Text>
    )}
  </Box>
);

interface MonthTotalsCardProps {
  overview: MonthOverview;
  month: string;
  onOpenIncome?: () => void;
}

export const MonthTotalsCard = ({ overview, month, onOpenIncome }: MonthTotalsCardProps) => {
  const { totals, diff, comparedUntilDay, categories } = overview;
  // 上の「使った」額と食い違って見えないよう、予算の外の支出を含むことを添える
  const outside = categories.filter((category) => category.outsideBudget);
  const expenseNote =
    outside.length === 0 ? undefined : outside.length === 1 ? `${outside[0].name}込み` : '予算外込み';

  return (
    <Paper className="ledger-card" p="lg" component="section" aria-label="収入・支出・収支">
      <Box
        style={{
          display: 'grid',
          // 列の幅は中身に合わせ、余りを列の間に配る
          gridTemplateColumns: 'repeat(3, minmax(0, auto))',
          justifyContent: 'space-between',
          columnGap: 10,
        }}
      >
        <Column label="収入" value={`¥${totals.income.toLocaleString()}`} memoryKey={`income:${month}`} diff={diff?.income} onPress={onOpenIncome} />
        <Column
          label="支出"
          note={expenseNote}
          value={`¥${totals.expense.toLocaleString()}`}
          memoryKey={`expense:${month}`}
          diff={diff?.expense}
        />
        <Column
          label="収支"
          value={totals.net === 0 ? '¥0' : signedYen(totals.net)}
          memoryKey={`net:${month}`}
          diff={diff?.net}
          color={totals.net > 0 ? 'var(--income)' : totals.net < 0 ? 'var(--expense)' : undefined}
        />
      </Box>
      {comparedUntilDay !== null && (
        <Text fz={11} c="dimmed" mt={8}>
          前月とは、{comparedUntilDay}日までの額どうしで比べています
        </Text>
      )}
    </Paper>
  );
};
