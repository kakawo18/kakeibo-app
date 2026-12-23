'use client';

/**
 * 今月あと使えるお金（予算の残り）と、支出のペース
 *
 * 予算と比べるのは投資・立替金・「支出ペース除外」のカテゴリ（家賃など）を除いた支出だけ。
 * 数え方は domain/monthOverview.ts の calculateMonthPace。
 */
import { Box, Group, Paper, Text } from '@mantine/core';
import { ChartFrame, useChartSelection } from '@/components/charts/ChartFrame';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { MonthPace } from '@/domain/monthOverview';
import { formatYen } from '@/utils/money';

/** 理想の額は日割りで端数が出るので丸める */
const yen = (amount: number) => formatYen(Math.round(amount));

/** 「10万円」「8.5万円」。万円で割り切れない額はそのまま出す */
const budgetLabel = (budget: number) =>
  budget >= 10_000 && budget % 1_000 === 0
    ? `${(budget / 10_000).toLocaleString()}万円`
    : `${budget.toLocaleString()}円`;

/** 端の日付の目盛りと「今日」が重ならないよう、この日数以内なら端のほうを省く */
const TICK_CLEARANCE = 4;

const CHART_HEIGHT = 130;
const TOP = 22;
const BOTTOM = 22;

const PaceChart = ({ pace, budget }: { pace: MonthPace; budget: number }) => {
  const { days, lastDay, daysInMonth, period, spent } = pace;
  const { picked, selected, setPicked } = useChartSelection(days.length);
  const over = budget > 0 && spent > budget;
  const color = over ? 'var(--expense)' : 'var(--accent)';
  const isCurrent = period === 'current';
  const ticks = [1, daysInMonth].filter((day) => !isCurrent || Math.abs(day - lastDay) >= TICK_CLEARANCE);
  if (isCurrent) ticks.push(lastDay);

  const max = Math.max(budget, spent * 1.05, 1);
  const y = (value: number) => TOP + (CHART_HEIGHT - TOP - BOTTOM) * (1 - Math.max(0, value) / max);
  const xOf = (day: number, width: number) => ((day - 1) / Math.max(1, daysInMonth - 1)) * width;
  const recorded = days.flatMap((day) => (day.cumulative === null ? [] : [{ day: day.day, amount: day.cumulative }]));

  const describe = (day: MonthPace['days'][number]) =>
    [
      `${day.day}日まで`,
      day.cumulative !== null ? yen(day.cumulative) : null,
      day.ideal > 0 ? `理想 ${yen(day.ideal)}` : null,
    ].filter(Boolean).join('  ');
  const summary =
    budget > 0
      ? `支出のペース。予算${budgetLabel(budget)}のうち${yen(spent)}を使いました`
      : `支出のペース。${yen(spent)}を使いました`;
  const pickedDay = picked !== null ? days[picked] : null;

  return (
    <Box mt={10}>
      <ChartFrame
        height={CHART_HEIGHT}
        count={days.length}
        // 矢印キーは、選んでいなければ今日（終わった月は末日）から動かす
        selected={picked === null ? Math.max(0, Math.min(selected, lastDay - 1)) : picked}
        onSelect={setPicked}
        indexAt={(x, width) => Math.round((x / width) * (daysInMonth - 1))}
        label={summary}
        valueText={describe(pickedDay ?? days[Math.max(0, lastDay - 1)] ?? days[0])}
        // ホームは横のスワイプで月を切り替えるので、指でなぞる操作とぶつからないようにする
        scrub={false}
      >
        {(width) => {
          const x = (day: number) => xOf(day, width);
          const line = recorded.map(({ day, amount }) => `${x(day)},${y(amount)}`).join(' ');
          const last = recorded[recorded.length - 1];
          const halo = { paintOrder: 'stroke', stroke: 'var(--app-surface)', strokeWidth: 4 } as const;
          return (
            <>
              <line x1={0} x2={width} y1={CHART_HEIGHT - BOTTOM} y2={CHART_HEIGHT - BOTTOM} stroke="var(--hairline-strong)" />
              {last && (
                <>
                  <polygon
                    points={`${x(recorded[0].day)},${y(0)} ${line} ${x(last.day)},${y(0)}`}
                    fill={over ? 'var(--expense)' : 'var(--accent-soft)'}
                    fillOpacity={over ? 0.12 : 1}
                  />
                  <polyline points={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                </>
              )}
              {budget > 0 && (
                <>
                  <polyline
                    points={days.map(({ day, ideal }) => `${x(day)},${y(ideal)}`).join(' ')}
                    fill="none"
                    stroke="var(--ink-3)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    strokeOpacity={0.7}
                  />
                  <line x1={0} x2={width} y1={y(budget)} y2={y(budget)} stroke="var(--ink-3)" strokeOpacity={0.7} />
                </>
              )}
              {budget > 0 && !pickedDay && (
                <text
                  // 予算を超えた月は累計の線が左から横切るので、空いていれば右端に置く
                  x={over && lastDay <= daysInMonth * 0.7 ? width : 0}
                  textAnchor={over && lastDay <= daysInMonth * 0.7 ? 'end' : 'start'}
                  y={y(budget) - 7}
                  className="chart-note"
                  style={halo}
                >
                  予算 {budgetLabel(budget)}
                </text>
              )}
              {isCurrent && !pickedDay && last && (
                <circle cx={x(last.day)} cy={y(last.amount)} r={5.5} fill={color} stroke="var(--app-surface)" strokeWidth={2} />
              )}
              {pickedDay && (
                <>
                  <line x1={x(pickedDay.day)} x2={x(pickedDay.day)} y1={TOP - 4} y2={CHART_HEIGHT - BOTTOM} stroke="var(--ink-3)" />
                  {pickedDay.cumulative !== null && (
                    <circle cx={x(pickedDay.day)} cy={y(pickedDay.cumulative)} r={5.5} fill={color} stroke="var(--app-surface)" strokeWidth={2} />
                  )}
                  <text
                    x={pickedDay.day <= daysInMonth / 2 ? 0 : width}
                    textAnchor={pickedDay.day <= daysInMonth / 2 ? 'start' : 'end'}
                    y={11}
                    className="chart-note"
                    style={{ ...halo, fill: 'var(--ink-1)', fontWeight: 700, whiteSpace: 'pre' }}
                  >
                    {describe(pickedDay)}
                  </text>
                </>
              )}
              {ticks.map((day) => {
                const today = isCurrent && day === lastDay;
                return (
                  <text
                    key={day}
                    x={x(day)}
                    y={CHART_HEIGHT - 5}
                    textAnchor={day <= 2 ? 'start' : day >= daysInMonth - 1 ? 'end' : 'middle'}
                    className="chart-note"
                    style={today ? { fontWeight: 700, fill: 'var(--ink-1)' } : undefined}
                  >
                    {today ? '今日' : `${day}日`}
                  </text>
                );
              })}
            </>
          );
        }}
      </ChartFrame>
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

export const BudgetCard = ({ pace, budget, month }: { pace: MonthPace; budget: number; month: string }) => {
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
          letterSpacing: '-0.02em',
          '--rolling-symbol-size': '0.74em',
          color: over ? 'var(--expense)' : 'var(--ink-1)',
        } as React.CSSProperties}
      >
        <RollingNumber
          text={formatYen(hasBudget ? Math.abs(pace.remaining) : pace.spent)}
          memoryKey={`budget:${month}`}
        />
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
