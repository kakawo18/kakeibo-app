'use client';

/**
 * 今月あと使えるお金（予算の残り）と、支出のペース
 *
 * グラフをなぞると、帯の数字がその日までの額に替わり、指を離すと今の残りに戻る。
 * 予算と比べるのは投資・立替金・「予算の外」のカテゴリ（家賃など）を除いた支出だけ。
 * 数え方は domain/monthOverview.ts の calculateMonthPace。
 */
import { useEffect, useRef, useState } from 'react';
import { Box } from '@mantine/core';
import { ChartFrame, ChartMark, DimAfter } from '@/components/charts/ChartFrame';
import { Hero, HeroFigure } from '@/components/ui/Hero';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { MonthPace, paceOnDay } from '@/domain/monthOverview';
import { formatYen } from '@/utils/money';

/** 理想の額は日割りで端数が出るので丸める */
const yen = (amount: number) => formatYen(Math.round(amount));

/** 「10万円」「8.5万円」。万円で割り切れない額はそのまま出す */
const budgetLabel = (budget: number) =>
  budget >= 10_000 && budget % 1_000 === 0
    ? `${(budget / 10_000).toLocaleString()}万円`
    : `${budget.toLocaleString()}円`;

/** 端の日付の目盛りと「今日」が重ならないよう、これより近ければ端のほうを省く(px) */
const TICK_CLEARANCE = 48;
/** 選んだ日の縦線が「予算 10万円」の文字を横切らないよう、これより近ければ文字を隠す(px) */
const BUDGET_LABEL_WIDTH = 96;

const CHART_HEIGHT = 130;
const TOP = 22;
const BOTTOM = 22;
/** 指を離してから今の残りに戻すまでの時間。押しただけのときも読めるようにする */
const RELEASE_MS = 900;

interface PaceChartProps {
  pace: MonthPace;
  budget: number;
  /** 選んでいる日。選んでいなければ null */
  pickedDay: number | null;
  onPick: (day: number | null) => void;
  onRelease: () => void;
}

const PaceChart = ({ pace, budget, pickedDay, onPick, onRelease }: PaceChartProps) => {
  const { days, lastDay, daysInMonth, period, spent } = pace;
  const over = budget > 0 && spent > budget;
  // 帯（Hero）の上に描くので、超えたかどうかは帯の色が示す
  const color = 'var(--ink-1)';
  const isCurrent = period === 'current';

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
  // 選べるのは実績のある日だけ。選んでいなければ今日（終わった月は末日）
  const shownDay = pickedDay ?? Math.max(1, lastDay);
  const pickedAmount = pickedDay === null ? null : days[pickedDay - 1].cumulative;

  return (
    <Box mt={10}>
      <ChartFrame
        height={CHART_HEIGHT}
        count={Math.max(1, lastDay)}
        selected={shownDay - 1}
        onSelect={(index) => {
          if (lastDay > 0) onPick(index === null ? null : index + 1);
        }}
        onRelease={onRelease}
        indexAt={(x, width) => Math.round((x / width) * (daysInMonth - 1))}
        label={summary}
        valueText={describe(days[shownDay - 1])}
      >
        {(width) => {
          const x = (day: number) => xOf(day, width);
          const ticks = [1, daysInMonth].filter((day) => !isCurrent || Math.abs(x(day) - x(lastDay)) >= TICK_CLEARANCE);
          if (isCurrent) ticks.push(lastDay);
          // 予算を超えた月は累計の線が左から横切るので、空いていれば右端に置く
          const labelAtEnd = over && lastDay <= daysInMonth * 0.7;
          const labelX = labelAtEnd ? width : 0;
          const labelCrossed = pickedDay !== null && Math.abs(x(pickedDay) - labelX) < BUDGET_LABEL_WIDTH;
          const line = recorded.map(({ day, amount }) => `${x(day)},${y(amount)}`).join(' ');
          const last = recorded[recorded.length - 1];
          const halo = { paintOrder: 'stroke', stroke: 'var(--app-surface)', strokeWidth: 4 } as const;
          return (
            <>
              <line x1={0} x2={width} y1={CHART_HEIGHT - BOTTOM} y2={CHART_HEIGHT - BOTTOM} stroke="var(--hairline-strong)" />
              {last && (
                <DimAfter at={pickedDay === null ? null : x(pickedDay)} width={width} height={CHART_HEIGHT}>
                  <polygon
                    points={`${x(recorded[0].day)},${y(0)} ${line} ${x(last.day)},${y(0)}`}
                    fill={color}
                    fillOpacity={0.12}
                  />
                  <polyline points={line} fill="none" stroke={color} strokeWidth={2} />
                </DimAfter>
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
              {budget > 0 && !labelCrossed && (
                <text
                  x={labelX}
                  textAnchor={labelAtEnd ? 'end' : 'start'}
                  y={y(budget) - 7}
                  className="chart-note"
                  style={halo}
                >
                  予算 {budgetLabel(budget)}
                </text>
              )}
              {isCurrent && pickedDay === null && last && (
                <ChartMark x={x(last.day)} y={y(last.amount)} color={color} selected />
              )}
              {pickedDay !== null && pickedAmount !== null && (
                <>
                  <line x1={x(pickedDay)} x2={x(pickedDay)} y1={0} y2={CHART_HEIGHT - BOTTOM} stroke="var(--ink-3)" />
                  <ChartMark x={x(pickedDay)} y={y(pickedAmount)} color={color} selected />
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
                    style={today ? { fontWeight: 600, fill: 'var(--ink-1)' } : undefined}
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

const idealNote = (diff: number): string => {
  if (diff === 0) return '理想どおり';
  return diff < 0 ? `理想より ${yen(-diff)} 少ない` : `理想より ${yen(diff)} 多い`;
};

/** 額に添える一言。今月は日割りの理想と比べ、ほかの月は予算の何％を使ったかを出す */
const paceNote = (pace: MonthPace, budget: number): string | null => {
  if (budget <= 0) return '月の予算は設定で決められます';
  if (pace.period === 'future') return null;
  if (pace.idealDiff !== null) return idealNote(pace.idealDiff);
  return `予算の ${Math.round((pace.spent / budget) * 100)}%`;
};

interface BudgetPaceProps {
  pace: MonthPace;
  budget: number;
  month: string;
  /** 帯に重ねる数字（MonthTotals） */
  panel?: React.ReactNode;
  /** パネルに出ている支出。予算の外の支出があると使った額と違うので、そのときだけ使った額を添える */
  expense?: number;
}

export const BudgetPace = ({ pace, budget, month, panel, expense }: BudgetPaceProps) => {
  // 予算を0円にしている人には、残りではなく使った額を出す
  const hasBudget = budget > 0;
  const over = hasBudget && pace.remaining < 0;
  const isCurrent = pace.period === 'current';
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(releaseTimer.current), []);
  const pick = (day: number | null) => {
    clearTimeout(releaseTimer.current);
    setPickedDay(day);
  };
  const release = () => {
    clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => setPickedDay(null), RELEASE_MS);
  };
  // 選んだまま日付や月が変わり、実績の無い日になったら選んでいないことにする
  const picked = pickedDay === null ? null : paceOnDay(pace, budget, pickedDay);

  const label = !hasBudget ? '使ったお金' : over ? '予算を超えた額' : isCurrent ? '今月あと使えるお金' : pace.period === 'past' ? '残った予算' : '予算';

  const notes = [
    pace.perDay !== null && `1日あたり ${yen(pace.perDay)}`,
    hasBudget && pace.spent !== expense && `${yen(pace.spent)} 使った`,
    paceNote(pace, budget),
  ];

  return (
    <Hero over={over} panel={panel}>
      <section aria-label={label}>
        <HeroFigure
          label={picked ? `${Number(month.split('-')[1])}月${picked.day}日まで` : label}
          value={
            <RollingNumber
              text={formatYen(picked ? picked.cumulative : hasBudget ? Math.abs(pace.remaining) : pace.spent)}
              memoryKey={`budget:${month}`}
              scrubbing={picked !== null}
            />
          }
          notes={picked
            ? [
                picked.spentOnDay > 0 ? `この日 ${yen(picked.spentOnDay)}` : 'この日は支出なし',
                picked.idealDiff !== null && idealNote(picked.idealDiff),
              ]
            : notes}
          reserveNotes={picked ? notes : undefined}
        />
        <PaceChart
          pace={pace}
          budget={budget}
          pickedDay={picked?.day ?? null}
          onPick={pick}
          onRelease={release}
        />
      </section>
    </Hero>
  );
};
