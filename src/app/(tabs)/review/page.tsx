'use client';

/**
 * 年間振り返りタブ (/review)
 *
 * 年収(額面/手取り)・支出・投資・貯蓄率を年単位で見返す画面。
 * 認証ガードとローディングは (tabs)/layout.tsx が持つ。
 * 表示する年は URL クエリ `?year=YYYY` に持つため、ReviewContent は Suspense で包む。
 */
import { Suspense } from 'react';
import { PageLoading } from '@/components/ui/PageLoading';
import { ReviewContent } from '@/features/review';

export default function ReviewPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ReviewContent />
    </Suspense>
  );
}
