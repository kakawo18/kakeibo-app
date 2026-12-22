'use client';

/**
 * 縦の積み上げ棒（年ごとの推移）。必要なら、比べる額を折れ線で重ねる
 */
import { formatYenTick, niceScale, visibleLabelIndexes } from '@/utils/chartScale';
import { ChartFrame } from './ChartFrame';

export interface ChartSeries {
  label: string;
  color: string;
  values: number[];
}

interface ColumnChartProps {
  /** 横軸のラベル（年） */
  labels: string[];
  /** 下から積む順 */
  stacks: ChartSeries[];
  line?: ChartSeries;
  selected: number;
  onSelect: (index: number | null) => void;
  label: string;
  valueText: string;
  height?: number;
}

const GUTTER = 44;
const TOP = 24;
const BOTTOM = 26;
const MAX_BAR = 44;
/** 積んだ色の境目 */
const GAP = 2;
/** 棒の上の合計が隣と重ならない、棒の間隔 */
const TOTAL_LABEL_WIDTH = 46;

const formatTotal = (value: number): string => (value > 0 ? `${Math.round(value / 10_000).toLocaleString()}万` : '');

export const ColumnChart = ({
  labels,
  stacks,
  line,
  selected,
  onSelect,
  label,
  valueText,
  height = 260,
}: ColumnChartProps) => {
  const totals = labels.map((_, i) => stacks.reduce((sum, stack) => sum + Math.max(0, stack.values[i]), 0));
  const scale = niceScale([...totals, ...(line?.values ?? [])]);
  const plotHeight = height - TOP - BOTTOM;
  const y = (value: number) => TOP + plotHeight * (1 - (value - scale.min) / (scale.max - scale.min));
  const bandOf = (width: number) => (width - GUTTER) / labels.length;

  return (
    <ChartFrame
      height={height}
      count={labels.length}
      selected={selected}
      onSelect={onSelect}
      indexAt={(x, width) => Math.floor((x - GUTTER) / bandOf(width))}
      label={label}
      valueText={valueText}
    >
      {(width) => {
        const band = bandOf(width);
        const barWidth = Math.min(MAX_BAR, band * 0.56);
        const center = (i: number) => GUTTER + band * (i + 0.5);
        const shownLabels = visibleLabelIndexes(labels.length, band, 52);
        return (
          <>
            <rect
              x={center(selected) - band / 2 + 1}
              y={0}
              width={Math.max(0, band - 2)}
              height={height}
              rx={10}
              fill="var(--accent-soft)"
              opacity={0.6}
            />
            {scale.ticks.map((tick) => (
              <g key={tick}>
                <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? 'var(--hairline-strong)' : 'var(--grid-line)'} />
                <text x={GUTTER - 8} y={y(tick) + 4} textAnchor="end" className="chart-tick">{formatYenTick(tick)}</text>
              </g>
            ))}
            {labels.map((name, i) => {
              let base = 0;
              const top = stacks.findLastIndex((stack) => stack.values[i] > 0);
              return (
                <g key={name}>
                  {stacks.map((stack, index) => {
                    const value = Math.max(0, stack.values[i]);
                    if (value === 0) return null;
                    const bottomY = y(base);
                    base += value;
                    const full = bottomY - y(base);
                    // 境目は、つぶれて見えなくなるほど薄い色には入れない
                    const h = index === top || full <= GAP * 2 ? full : full - GAP;
                    const x = center(i) - barWidth / 2;
                    const topY = bottomY - h;
                    const r = index === top ? Math.min(5, h, barWidth / 2) : 0;
                    return (
                      <path
                        key={stack.label}
                        fill={stack.color}
                        d={`M${x},${bottomY}V${topY + r}Q${x},${topY} ${x + r},${topY}H${x + barWidth - r}Q${x + barWidth},${topY} ${x + barWidth},${topY + r}V${bottomY}Z`}
                      />
                    );
                  })}
                  {(band >= TOTAL_LABEL_WIDTH || i === selected) && (
                    <text x={center(i)} y={y(totals[i]) - 8} textAnchor="middle" className="chart-value">
                      {formatTotal(totals[i])}
                    </text>
                  )}
                  {shownLabels.has(i) && (
                    <text x={center(i)} y={height - 8} textAnchor="middle" className="chart-tick" data-selected={i === selected || undefined}>
                      {name}
                    </text>
                  )}
                </g>
              );
            })}
            {line && (
              <>
                <polyline
                  points={line.values.map((value, i) => `${center(i)},${y(value)}`).join(' ')}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {line.values.map((value, i) => (
                  <circle key={labels[i]} cx={center(i)} cy={y(value)} r={i === selected ? 6 : 4.5} fill={line.color} stroke="var(--app-surface)" strokeWidth={2} />
                ))}
              </>
            )}
          </>
        );
      }}
    </ChartFrame>
  );
};
