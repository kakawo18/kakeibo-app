'use client';

/**
 * 画面を描けなかったときの表示（src/app の error.tsx で使う）
 *
 * アプリの更新で古いプログラムが読めなくなった場合も直るよう、描き直しではなく読み込み直す。
 */
import { Button } from '@mantine/core';
import { MessageScreen } from './MessageScreen';

export const RenderErrorScreen = () => (
  <MessageScreen
    alert
    title="画面を表示できませんでした"
    actions={<Button h={44} onClick={() => window.location.reload()}>読み込み直す</Button>}
  >
    読み込み直しても直らないときは、時間をおいて開いてください。記録したデータが消えたわけではありません。
  </MessageScreen>
);
