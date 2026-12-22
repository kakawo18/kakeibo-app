'use client';

/**
 * 今月あと使えるお金（予算の残り）と、支出のペース
 *
 * 予算と比べるのは投資・立替金・「支出ペース除外」のカテゴリ（家賃など）を除いた支出だけ。
 * 数え方は domain/monthOverview.ts の calculateMonthPace。
 */
import { Box, Group, Paper, Text } from '@mantine/core';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MonthPace } from '@/domain/monthOverview';

const yen = (amount: number) => `¥${Math.round(amount).toLocaleString()}`;

/** 「10万円」「8.5万円」。万円で割り切れない額はそのまま出す */
const budgetLabel = (budget: number) =>
  budget >= 10_000 && budget % 1_000 === 0
    ? `${(budget / 10_000).toLocaleString()}万円`
    : `${budget.toLocaleString()}円`;

/** 端の日付の目盛りと「今日」が重ならないよう、この日数以内なら端のほうを省く */
const TICK_CLEARANCE = 4;

const PaceTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: MonthPace['days'][number] }[];
}) => {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  return (
    <Paper p="xs" radius={10} style={{ border: '1px solid var(--hairline)', boxShadow: 'var(--shadow-raised)' }}>
      <Text fz={12} fw={700}>{day.day}日まで</Text>
      {day.cumulative !== null && (
        <Text fz={12} className="tabular-nums">使った額 {yen(day.cumulative)}</Text>
      )}
      {day.ideal > 0 && (
        <Text fz={12} c="dimmed" className="tabular-nums">理想 {yen(day.ideal)}</Text>
      )}
    </Paper>
  );
};

const PaceChart = ({ pace, budget }: { pace: MonthPace; budget: number }) => {
  const { days, lastDay, daysInMonth, period, spent } = pace;
  const over = budget > 0 && spent > budget;
  const color = over ? 'var(--expense)' : 'var(--accent)';
  const isCurrent = period === 'current';
  const labelOnRight = over && lastDay <= daysInMonth * 0.7;
  const ticks = [1, daysInMonth].filter((day) => !isCurrent || Math.abs(day - lastDay) >= TICK_CLEARANCE);
  if (isCurrent) ticks.push(lastDay);

  const renderTick = ({ x, y, payload }: { x: number; y: number; payload: { value: number } }) => {
    const day = Number(payload.value);
    const today = isCurrent && day === lastDay;
    return (
      <text
        x={x}
        y={y + 12}
        textAnchor={day <= 2 ? 'start' : day >= daysInMonth - 1 ? 'end' : 'middle'}
        fontSize={12}
        fontWeight={today ? 700 : 400}
        fill={today ? 'var(--ink-1)' : 'var(--ink-2)'}
      >
        {today ? '今日' : `${day}日`}
      </text>
    );
  };

  return (
    <Box
      h={126}
      mt={10}
      role="img"
      aria-label={
        budget > 0
          ? `支出のペース。予算${budgetLabel(budget)}のうち${yen(spent)}を使いました`
          : `支出のペース。${yen(spent)}を使いました`
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={days} margin={{ top: 20, right: 0, left: 0, bottom: 0 }}>
          <XAxis
            dataKey="day"
            type="number"
            domain={[1, daysInMonth]}
            ticks={ticks.sort((a, b) => a - b)}
            interval={0}
            tick={renderTick}
            tickLine={false}
            axisLine={{ stroke: 'var(--hairline)' }}
            height={20}
          />
          <YAxis hide domain={[0, Math.max(budget, spent * 1.05, 1)]} />
          <Tooltip
            content={<PaceTooltip />}
            cursor={{ stroke: 'var(--hairline-strong)' }}
            isAnimationActive={false}
          />
          <Area
            type="linear"
            dataKey="cumulative"
            stroke={color}
            strokeWidth={2.5}
            strokeLinejoin="round"
            fill={over ? 'var(--expense)' : 'var(--accent-soft)'}
            fillOpacity={over ? 0.12 : 1}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--app-surface)' }}
            isAnimationActive={false}
          />
          {budget > 0 && <Line
            type="linear"
            dataKey="ideal"
            stroke="var(--ink-3)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeOpacity={0.7}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />}
          {budget > 0 && <ReferenceLine
            y={budget}
            stroke="var(--ink-3)"
            strokeOpacity={0.7}
            label={{
              value: `予算 ${budgetLabel(budget)}`,
              // 予算を超えた月は累計の線が左から横切るので、空いていれば右端に置く
              position: labelOnRight ? 'insideBottomRight' : 'insideBottomLeft',
              offset: 4,
              dx: labelOnRight ? 4 : -4,
              fontSize: 12,
              fill: 'var(--ink-2)',
              style: { paintOrder: 'stroke', stroke: 'var(--app-surface)', strokeWidth: 3 },
            }}
          />}
          {isCurrent && (
            <ReferenceDot
              x={lastDay}
              y={spent}
              r={5}
              fill={color}
              stroke="var(--app-surface)"
              strokeWidth={2}
              ifOverflow="visible"
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  );
};

/** 右下の一言。今月は日割りの理想と比べ、ほかの月は予算の何％を使ったかを出す */
const paceNote = (pace: MonthPace, budget: number): { text: string; warn: boolean } | null => {
  if (budget <= 0) return { text: '月の予算は設定で決められます', warn: false };
  if (pace.period === 'future') return null;
  if (pace.idealDiff !== null) {
    if (pace.idealDiff === 0) return { text: '理想どおり', warn: false };
    return pace.idealDiff < 0
      ? { text: `理想より ${yen(-pace.idealDiff)} 少ない`, warn: false }
      : { text: `理想より ${yen(pace.idealDiff)} 多い`, warn: true };
  }
  return { text: `予算の ${Math.round((pace.spent / budget) * 100)}%`, warn: pace.spent > budget };
};

export const BudgetCard = ({ pace, budget }: { pace: MonthPace; budget: number }) => {
  // 予算を0円にしている人には、残りではなく使った額を出す
  const hasBudget = budget > 0;
  const over = hasBudget && pace.remaining < 0;
  const isCurrent = pace.period === 'current';
  const label = !hasBudget ? '使ったお金' : over ? '予算を超えた額' : isCurrent ? '今月あと使えるお金' : pace.period === 'past' ? '残った予算' : '予算';
  const note = paceNote(pace, budget);

  return (
    <Paper className="ledger-card" p="lg" component="section" aria-label={label}>
      <Group justify="space-between" wrap="nowrap">
        <Text fz={14} c="dimmed">{label}</Text>
        {pace.perDay !== null && (
          <Text fz={14} c="dimmed" className="tabular-nums">1日 {yen(pace.perDay)}</Text>
        )}
      </Group>
      <Text
        className="tabular-nums"
        fw={700}
        style={{
          fontSize: 'clamp(38px, 11.5vw, 48px)',
          lineHeight: 1.15,
          letterSpacing: '-0.04em',
          color: over ? 'var(--expense)' : 'var(--ink-1)',
        }}
      >
        <span style={{ fontSize: '0.74em' }}>¥</span>
        {(hasBudget ? Math.abs(pace.remaining) : pace.spent).toLocaleString()}
      </Text>

      <PaceChart pace={pace} budget={budget} />

      <Group
        justify="space-between"
        gap="xs"
        mt={10}
        pt={12}
        style={{ borderTop: '1px solid var(--hairline)' }}
      >
        <Text fz={14} className="tabular-nums">{yen(pace.spent)} 使った</Text>
        {note && (
          <Text
            fz={14}
            fw={700}
            className="tabular-nums"
            style={{ color: note.warn ? 'var(--expense)' : 'var(--accent)' }}
          >
            {note.text}
          </Text>
        )}
      </Group>
    </Paper>
  );
};
