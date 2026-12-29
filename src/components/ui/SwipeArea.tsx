'use client';

/**
 * 左右スワイプで「前へ / 次へ」を発火する領域
 *
 * ホームでは月の移動に、履歴では一覧とカレンダーの切り替えに、取引フォームでは支出／収入の切り替えに、日付選びのカレンダーでは
 * 月の移動に使う。画面（またはフォーム）全体を包んで使うこと。
 *
 * グラフのように自分で横の動きを受け取るものは data-own-swipe を付ける。その上から始めた動きは受け取らない。
 * 入れ子にすると1回の操作で2回動いてしまうので、1つの画面にこれを1つだけ置く。
 *
 * touch-action は pan-y。横の動きはこちらで受け取り、縦のスクロールはブラウザに任せる。
 */
import { useEffect, useRef } from 'react';

/** これ以上動かしたらスワイプとみなす距離(px) */
const SWIPE_THRESHOLD = 60;
/** 縦か横かを決めるまでに動かす距離(px) */
const DIRECTION_SLOP = 6;
/** 中身が指についてくる割合。引けることが分かる程度に、少しだけ動かす */
const FOLLOW = 0.12;
const SETTLE = 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)';

interface SwipeAreaProps {
  /** false のときはスワイプを受け取らない（デスクトップ用） */
  enabled?: boolean;
  /** 右へスワイプ（＝左のものへ戻る）。省くと、その向きには動かない */
  onPrevious?: () => void;
  /** 左へスワイプ（＝右のものへ進む）。省くと、その向きには動かない */
  onNext?: () => void;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const SwipeArea: React.FC<SwipeAreaProps> = ({
  enabled = true,
  onPrevious,
  onNext,
  style,
  children,
}) => {
  const areaRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ onPrevious, onNext });
  useEffect(() => {
    latest.current = { onPrevious, onNext };
  });

  useEffect(() => {
    const area = areaRef.current;
    if (!enabled || !area) return;

    let start: { x: number; y: number } | null = null;
    let horizontal = false;
    let dx = 0;

    const settle = () => {
      if (horizontal) {
        area.style.transition = SETTLE;
        area.style.transform = '';
      }
      start = null;
      horizontal = false;
    };

    const handleStart = (event: TouchEvent) => {
      // 指を足したら（拡大など）やめる
      if (event.touches.length > 1) {
        settle();
        return;
      }
      if ((event.target as Element).closest('[data-own-swipe]')) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      dx = 0;
    };

    const handleMove = (event: TouchEvent) => {
      if (!start) return;
      dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!horizontal) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DIRECTION_SLOP) return;
        // 縦に動かし始めたときは、最後まで横のスワイプとして扱わない
        if (Math.abs(dy) >= Math.abs(dx)) {
          start = null;
          return;
        }
        horizontal = true;
        area.style.transition = 'none';
      }
      const movable = dx > 0 ? latest.current.onPrevious : latest.current.onNext;
      area.style.transform = movable ? `translateX(${dx * FOLLOW}px)` : '';
    };

    const handleEnd = () => {
      const swiped = horizontal && Math.abs(dx) > SWIPE_THRESHOLD;
      settle();
      if (!swiped) return;
      if (dx > 0) latest.current.onPrevious?.();
      else latest.current.onNext?.();
    };

    area.addEventListener('touchstart', handleStart, { passive: true });
    area.addEventListener('touchmove', handleMove, { passive: true });
    area.addEventListener('touchend', handleEnd);
    area.addEventListener('touchcancel', settle);
    return () => {
      area.style.transform = '';
      area.removeEventListener('touchstart', handleStart);
      area.removeEventListener('touchmove', handleMove);
      area.removeEventListener('touchend', handleEnd);
      area.removeEventListener('touchcancel', settle);
    };
  }, [enabled]);

  return (
    <div ref={areaRef} style={{ ...style, touchAction: enabled ? 'pan-y' : undefined }}>
      {children}
    </div>
  );
};
