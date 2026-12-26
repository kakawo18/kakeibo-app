'use client';

/**
 * 変わったときに、桁ごとに転がって新しい値になる金額
 *
 * 記録した結果がどの数字に出たのかを、目で追えるようにするため。
 * 転がる数字は CSS の擬似要素で描き、読み上げには元の文字列だけを渡す。
 */
import { useEffect, useState } from 'react';
import { VisuallyHidden } from '@mantine/core';
import { useAuth } from '@/contexts/AuthContext';

/** 最後に見せた値。別のタブで記録してからホームへ戻ったときも、前の値から動かす */
const lastShown = new Map<string, string>();

/** 開いた直後はデータが届くたびに値が変わるので、落ち着くまでの間は転がさずに出す */
const SETTLE_MS = 1500;

interface RollingNumberProps {
  /** 表示する文字列（¥40,578 など） */
  text: string;
  /** 前に見せた値を覚えておく名前。何のどの月の額かが分かるものにする */
  memoryKey: string;
  /** グラフをなぞっている途中の値か。続けて変わる値を転がすと読めないのでそのまま替え、前に見せた値としても覚えない */
  scrubbing?: boolean;
}

export const RollingNumber = ({ text, memoryKey, scrubbing = false }: RollingNumberProps) => {
  const { user } = useAuth();
  const key = `${user?.uid ?? ''}:${memoryKey}`;
  const [shown, setShown] = useState(() => lastShown.get(key) ?? text);
  const [animated, setAnimated] = useState(() => lastShown.has(key));

  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (scrubbing) return;
    let frame = 0;
    let count = 0;
    const update = () => {
      count += 1;
      // 1コマ目は前の値が画面に出る前に呼ばれ、動きの始点にならない。
      // また、入力画面などが上に開いている間は動いても見えないので、閉じるまで待つ
      if (count < 2 || document.querySelector('.mantine-Modal-content')) {
        frame = requestAnimationFrame(update);
        return;
      }
      setShown(text);
      lastShown.set(key, text);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [key, text, scrubbing]);

  // 日付などの添え書きとずれないよう、なぞっているあいだは待たずに出す。離すと、ここから shown へ転がって戻る
  const chars = [...(scrubbing ? text : shown)];
  return (
    <>
      <VisuallyHidden>{text}</VisuallyHidden>
      <span className="rolling-number" data-still={!animated || undefined} data-scrubbing={scrubbing || undefined} aria-hidden>
        {chars.map((char, i) => {
          // 桁数が変わっても同じ位の数字が動くよう、右から数えた位置で対応させる
          const place = chars.length - i;
          return /\d/.test(char) ? (
            <span
              key={place}
              className="rolling-digit"
              style={{ '--digit': char, '--place': place } as React.CSSProperties}
            />
          ) : (
            <span key={`${place}${char}`} data-char={char} data-symbol={char === '¥' || undefined} className="rolling-char" />
          );
        })}
      </span>
    </>
  );
};
