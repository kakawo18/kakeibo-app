'use client';

/**
 * アプリとしてインストールする操作（Chrome・Edge など）
 *
 * ブラウザは、インストールできるときに beforeinstallprompt を1度だけ知らせてくる。画面が出る前に
 * 届くこともあるので、このファイルを読み込んだ時点から待ち、使うまで取っておく。
 */
import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  prompt(): Promise<void>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const setDeferred = (event: BeforeInstallPromptEvent | null) => {
  deferred = event;
  listeners.forEach((listener) => listener());
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // ブラウザが自分の案内を出すのを止め、こちらの好きなときに出せるようにする
    event.preventDefault();
    setDeferred(event as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setDeferred(null));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** ブラウザのインストールの画面を出す。1度出したイベントは使い回せない */
const install = async () => {
  const event = deferred;
  if (!event) return;
  setDeferred(null);
  await event.prompt();
};

/** iPhone・iPad のブラウザで開いているか（ホーム画面から開いたときは除く） */
const isIosBrowser = () => {
  const { userAgent, maxTouchPoints } = navigator;
  // iPad の Safari は Mac と名乗るので、タッチできるかで見分ける
  const isIos = /iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return isIos && !window.matchMedia('(display-mode: standalone)').matches;
};

const unchanging = () => () => {};

export const useInstallPrompt = () => ({
  /** 今すぐインストールの画面を出せるか */
  canInstall: useSyncExternalStore(subscribe, () => deferred !== null, () => false),
  /** 自動では出せず、共有メニューから追加してもらう端末か */
  needsManualInstall: useSyncExternalStore(unchanging, isIosBrowser, () => false),
  install,
});
