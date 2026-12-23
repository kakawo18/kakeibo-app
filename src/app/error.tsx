'use client';

/** タブの外側（共通レイアウトや Claude 連携の同意画面）を描けなかったとき */
import { RenderErrorScreen } from '@/components/ui/RenderErrorScreen';

export default function RootError() {
  return <RenderErrorScreen />;
}
