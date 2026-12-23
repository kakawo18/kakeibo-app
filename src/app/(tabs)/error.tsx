'use client';

/** タブの中身を描けなかったとき。タブバーは残るので、ほかの画面へは移れる */
import { RenderErrorScreen } from '@/components/ui/RenderErrorScreen';

export default function TabError() {
  return <RenderErrorScreen />;
}
