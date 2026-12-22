'use client';

/**
 * 折れ線（推移）。1本だけのときは下を塗ることもできる
 */
import { formatYenTick, niceScale, visibleLabelIndexes } from '@/utils/chartScale';
import { ChartFrame } from './ChartFrame';
import type { ChartSeries } from './ColumnChart';

interface LineChartProps {
  labels: string[];
  series: ChartSeries[];
  selected: number;
  onSelect: (index: number | null) => void;
  label: string;
  valueText: string;
  /** 線の下を塗る（積み上がった額など、量を見せるとき） */
  area?: boolean;
  formatTick?: (value: number) => string;
  height?: number;
}

const GUTTER = 44;
const TOP = 14;
const BOTTOM = 26;
const RIGHT = 14;
/** これより点が多いと丸がつながって見えるので、選んだ点だけに出す */
const MAX_DOTS = 12;
const LABEL_WIDTH = 58;

export const LineChart = ({
  labels,
  series,
  selected,
  onSelect,
  label,
  valueText,
  area = false,
  formatTick = formatYenTick,
  height = 220,
}: LineChartProps) => {
  const count = labels.length;
  const scale = niceScale(series.flatMap((line) => line.values));
  const y = (value: number) => TOP + (height - TOP - BOTTOM) * (1 - (value - scale.min) / (scale.max - scale.min));
  // 端の点の丸とラベルが切れないように、左右を少し空ける
  const left = GUTTER + 14;
  const stepOf = (width: number) => (count > 1 ? (width - left - RIGHT) / (count - 1) : 0);

  return (
    <ChartFrame
      height={height}
      count={count}
      selected={selected}
      onSelect={onSelect}
      indexAt={(x, width) => (count > 1 ? Math.round((x - left) / stepOf(width)) : 0)}
      label={label}
      valueText={valueText}
    >
      {(width) => {
        const step = stepOf(width);
        const x = (i: number) => (count > 1 ? left + step * i : (GUTTER + width) / 2);
        const shownLabels = visibleLabelIndexes(count, step, LABEL_WIDTH);
        return (
          <>
            {scale.ticks.map((tick) => (
              <g key={tick}>
                <line x1={GUTTER} x2={width} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? 'var(--hairline-strong)' : 'var(--grid-line)'} />
                <text x={GUTTER - 8} y={y(tick) + 4} textAnchor="end" className="chart-tick">{formatTick(tick)}</text>
              </g>
            ))}
            <line x1={x(selected)} x2={x(selected)} y1={TOP} y2={height - BOTTOM} stroke="var(--ink-3)" strokeOpacity={0.5} />
            {labels.map((name, i) => shownLabels.has(i) && (
              <text
                key={name}
                x={i === count - 1 && count > 1 ? width : x(i)}
                y={height - 8}
                textAnchor={i === count - 1 && count > 1 ? 'end' : 'middle'}
                className="chart-tick"
                data-selected={i === selected || undefined}
              >
                {name}
              </text>
            ))}
            {series.map((line) => {
              const points = line.values.map((value, i) => `${x(i)},${y(value)}`).join(' ');
              return (
                <g key={line.label}>
                  {area && count > 1 && (
                    <polygon points={`${x(0)},${y(0)} ${points} ${x(count - 1)},${y(0)}`} fill={line.color} fillOpacity={0.12} />
                  )}
                  <polyline points={points} fill="none" stroke={line.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                  {line.values.map((value, i) =>
                    (count <= MAX_DOTS || i === selected) && (
                      <circle key={labels[i]} cx={x(i)} cy={y(value)} r={i === selected ? 6 : 4} fill={line.color} stroke="var(--app-surface)" strokeWidth={2} />
                    )
                  )}
                </g>
              );
            })}
          </>
        );
      }}
    </ChartFrame>
  );
};
