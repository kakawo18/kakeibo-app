'use client';

/**
 * 自前の SVG グラフの土台
 *
 * 幅の計測と、点（年・月・日）を選ぶ操作を受け持つ。選んだ点の値はグラフの上に重ねず、
 * ChartReadout などで別の場所に出す（スマホでは指の下に隠れて読めないため）。
 * 選び方は、指でなぞる・マウスを乗せる・矢印キーの3通り。指は、横に動かし始めてから選ぶ
 * （グラフの上から縦にスクロールしただけで値が変わらないように）。
 */
import { useId, useRef, useState } from 'react';
import { useElementSize } from '@mantine/hooks';

/**
 * 選んでいる点。選んでいないときは最後（いちばん新しい点）を選んだことにする
 */
export const useChartSelection = (count: number) => {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked !== null && picked < count ? picked : count - 1;
  return { selected, picked: picked !== null && picked < count ? picked : null, setPicked };
};

/** 横になぞり始めたとみなす距離(px) */
const SCRUB_SLOP = 5;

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
  /** 指を離したとき。省くと、離した所を選んだままにする */
  onRelease?: () => void;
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
  onRelease,
  children,
}: ChartFrameProps) => {
  const { ref, width } = useElementSize<HTMLDivElement>();
  /** 画面に触れている指。横に動かし始めたら scrubbing */
  const touch = useRef<{ x: number; y: number; scrubbing: boolean } | null>(null);

  const endTouch = () => {
    if (touch.current?.scrubbing) onRelease?.();
    touch.current = null;
  };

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
      data-own-swipe
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={selected + 1}
      aria-valuetext={valueText}
      onKeyDown={handleKeyDown}
      onClick={(event) => {
        selectAt(event);
        // 押しただけのときも、なぞったあとと同じように戻す（マウスは外れたときに戻る）
        if ((event.nativeEvent as PointerEvent).pointerType !== 'mouse') onRelease?.();
      }}
      onPointerDown={(event) => {
        if (event.pointerType !== 'mouse') touch.current = { x: event.clientX, y: event.clientY, scrubbing: false };
      }}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse') {
          selectAt(event);
          return;
        }
        const start = touch.current;
        if (!start) return;
        if (!start.scrubbing) {
          const dx = Math.abs(event.clientX - start.x);
          if (dx < SCRUB_SLOP || dx <= Math.abs(event.clientY - start.y)) return;
          start.scrubbing = true;
        }
        selectAt(event);
      }}
      onPointerUp={endTouch}
      onPointerCancel={endTouch}
      onBlur={onRelease}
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

/**
 * 選んだ点より左だけを濃く描く。右は薄くして、どこまでの額を見ているかを示す
 *
 * at は選んだ点の位置。null なら全体を濃いまま描く。
 */
export const DimAfter = ({ at, width, height, children }: {
  at: number | null;
  width: number;
  height: number;
  children: React.ReactNode;
}) => {
  const id = useId();
  if (at === null) return <>{children}</>;
  return (
    <>
      <clipPath id={id}>
        <rect x={-10} y={-10} width={at + 10} height={height + 20} />
      </clipPath>
      <clipPath id={`${id}-after`}>
        <rect x={at} y={-10} width={Math.max(0, width - at) + 10} height={height + 20} />
      </clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
      <g clipPath={`url(#${id}-after)`} opacity={0.3}>{children}</g>
    </>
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
