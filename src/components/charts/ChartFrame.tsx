'use client';

/**
 * 自前の SVG グラフの土台
 *
 * 幅の計測と、点（年・月・日）を選ぶ操作を受け持つ。選んだ点の値はグラフの上に重ねず、
 * ChartReadout などで別の場所に出す（スマホでは指の下に隠れて読めないため）。
 * 選び方は、指でなぞる・マウスを乗せる・矢印キーの3通り。
 */
import { useState } from 'react';
import { useElementSize } from '@mantine/hooks';

/**
 * 選んでいる点。選んでいないときは最後（いちばん新しい点）を選んだことにする
 */
export const useChartSelection = (count: number) => {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked !== null && picked < count ? picked : count - 1;
  return { selected, picked: picked !== null && picked < count ? picked : null, setPicked };
};

interface ChartFrameProps {
  height: number;
  count: number;
  selected: number;
  onSelect: (index: number | null) => void;
  /** 左からの位置（px）に対応する点の番号。範囲の外は端に寄せるので気にしなくてよい */
  indexAt: (x: number, width: number) => number;
  /** 何のグラフか */
  label: string;
  /** 選んでいる点の値の読み上げ */
  valueText: string;
  /** 指でなぞって選べるか。false ならタップだけ（横のスワイプで月を切り替える画面で使う） */
  scrub?: boolean;
  children: (width: number) => React.ReactNode;
}

export const ChartFrame = ({
  height,
  count,
  selected,
  onSelect,
  indexAt,
  label,
  valueText,
  scrub = true,
  children,
}: ChartFrameProps) => {
  const { ref, width } = useElementSize<HTMLDivElement>();

  const selectAt = (event: React.MouseEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    onSelect(Math.min(count - 1, Math.max(0, indexAt(x, width))));
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const next = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(Math.min(count - 1, Math.max(0, next)));
  };

  return (
    <div
      ref={ref}
      className="chart-frame"
      style={{ height }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={selected + 1}
      aria-valuetext={valueText}
      onKeyDown={handleKeyDown}
      onClick={selectAt}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse' || scrub) selectAt(event);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onSelect(null);
      }}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
          {children(width)}
        </svg>
      )}
    </div>
  );
};

/** 折れ線の点。選んでいる点は大きくする */
export const ChartMark = ({ x, y, color, selected = false }: { x: number; y: number; color: string; selected?: boolean }) => {
  const size = selected ? 10 : 6;
  return (
    <rect
      x={x - size / 2}
      y={y - size / 2}
      width={size}
      height={size}
      fill={color}
      stroke="var(--app-surface)"
      strokeWidth={selected ? 2 : 1}
    />
  );
};
