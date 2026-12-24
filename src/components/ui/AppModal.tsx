'use client';

/**
 * アプリ共通のモーダル
 *
 * スマホでは、全画面でないものは画面の下から出るシートになり、下へ引いて閉じられる。
 * 入力の途中でうっかり閉じると困るものは fullScreen にする（全画面は引いても閉じない）。
 */
import { useEffect, useRef } from 'react';
import { Modal, ModalProps, VisuallyHidden } from '@mantine/core';
import { useIsMobile } from '@/hooks/useIsMobile';

/** これより速く払ったら（px/ms）、短い距離でも閉じる */
const FLICK_SPEED = 0.5;
const FLICK_MIN_DISTANCE = 24;
/** ゆっくり引いたときに閉じる距離 */
const CLOSE_DISTANCE = 120;
const SETTLE_MS = 220;
const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

/** 触った場所からシートまでの間に、上へスクロールできるものがあるか */
const canScrollUp = (from: Element, sheet: Element): boolean => {
  for (let el: Element | null = from; el; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
    if (el === sheet) return false;
  }
  return false;
};

/**
 * 親のモーダルを下へ引いて閉じられるようにする
 *
 * 指の動きは、出入りの動きを付けている .mantine-Modal-content ではなく、外側の
 * .mantine-Modal-inner に付ける（React が書き換える style とぶつからないようにするため）。
 */
const SheetDrag = ({ opened, onClose }: { opened: boolean; onClose: () => void }) => {
  const markerRef = useRef<HTMLSpanElement>(null);
  const latest = useRef({ opened, onClose });
  useEffect(() => {
    latest.current = { opened, onClose };
  });

  useEffect(() => {
    const sheet = markerRef.current?.closest<HTMLElement>('.mantine-Modal-content');
    const mover = sheet?.closest<HTMLElement>('.mantine-Modal-inner');
    const overlay = sheet?.closest('.mantine-Modal-root')?.querySelector<HTMLElement>('.mantine-Modal-overlay');
    if (!sheet || !mover) return;

    let start: { x: number; y: number; time: number } | null = null;
    let distance = 0;
    let dragging = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const move = (y: number, animate: boolean) => {
      mover.style.transition = animate ? `transform ${SETTLE_MS}ms ${EASING}` : 'none';
      mover.style.transform = y === 0 ? '' : `translateY(${y}px)`;
      if (overlay) overlay.style.opacity = y === 0 ? '' : String(Math.max(0, 1 - y / sheet.offsetHeight));
    };

    const handleStart = (event: TouchEvent) => {
      const target = event.target as Element;
      const inHeader = target.closest('.mantine-Modal-header') !== null;
      const blocked = event.touches.length > 1 || target.closest('input, textarea, select') !== null;
      if (blocked || (!inHeader && canScrollUp(target, sheet))) {
        start = null;
        return;
      }
      const { clientX: x, clientY: y } = event.touches[0];
      start = { x, y, time: event.timeStamp };
      distance = 0;
      dragging = false;
    };

    const handleMove = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!dragging) {
        if (dy === 0 && dx === 0) return;
        // 上や横へ動かし始めたら、スクロールなどに任せる
        if (dy <= 0 || Math.abs(dx) > dy) {
          start = null;
          return;
        }
        dragging = true;
      }
      if (event.cancelable) event.preventDefault();
      distance = Math.max(0, dy);
      move(distance, false);
    };

    const handleEnd = (event: TouchEvent) => {
      if (!start || !dragging) return;
      const speed = distance / Math.max(1, event.timeStamp - start.time);
      start = null;
      dragging = false;
      const closes =
        event.type === 'touchend' &&
        (distance > CLOSE_DISTANCE || (speed > FLICK_SPEED && distance > FLICK_MIN_DISTANCE));
      if (!closes) {
        move(0, true);
        return;
      }
      move(sheet.offsetHeight, true);
      timer = setTimeout(() => {
        latest.current.onClose();
        // 処理中などで閉じなかったときは、元の位置へ戻す
        timer = setTimeout(() => {
          if (latest.current.opened) move(0, true);
        }, 50);
      }, SETTLE_MS);
    };

    sheet.addEventListener('touchstart', handleStart, { passive: true });
    sheet.addEventListener('touchmove', handleMove, { passive: false });
    sheet.addEventListener('touchend', handleEnd);
    sheet.addEventListener('touchcancel', handleEnd);
    return () => {
      clearTimeout(timer);
      sheet.removeEventListener('touchstart', handleStart);
      sheet.removeEventListener('touchmove', handleMove);
      sheet.removeEventListener('touchend', handleEnd);
      sheet.removeEventListener('touchcancel', handleEnd);
    };
  }, []);

  return <span ref={markerRef} hidden />;
};

export const AppModal = ({ children, ...props }: ModalProps) => {
  const isMobile = useIsMobile();
  const isSheet = isMobile && !props.fullScreen;

  // Mantine は aria-label を外側の要素に付けるので、題名の無いモーダルは名前なしで読み上げられる。
  // 見えない題名を置いて、ダイアログそのものに名前を付ける
  const { 'aria-label': label, ...rest } = props;
  // スマホでは下に「閉じる」「キャンセル」があるので、右上の×は出さない
  const shared = { withCloseButton: !isMobile, closeButtonProps: { 'aria-label': '閉じる' }, ...rest };
  const content = (
    <>
      {label && !props.title && (
        <VisuallyHidden>
          <Modal.Title>{label}</Modal.Title>
        </VisuallyHidden>
      )}
      {children}
    </>
  );

  if (!isSheet) return <Modal {...shared}>{content}</Modal>;

  return (
    <Modal
      transitionProps={{ transition: 'slide-up', duration: 260, exitDuration: 200, timingFunction: EASING }}
      {...shared}
      data-sheet
    >
      <SheetDrag opened={props.opened} onClose={props.onClose} />
      {content}
    </Modal>
  );
};
