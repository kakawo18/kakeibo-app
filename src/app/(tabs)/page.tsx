'use client';

/**
 * ホームタブ (/)
 *
 * 選択中の月の収支・KPI・チャートを見る画面。
 * 認証ガードとローディングは (tabs)/layout.tsx が持つ。
 * DashboardContent は useSearchParams を使うため Suspense で包む。
 */
import { Suspense } from 'react';
import { PageLoading } from '@/components/ui/PageLoading';
import { DashboardContent } from '@/features/dashboard';

export default function HomePage() {
  return (
    <Suspense fallback={<PageLoading grouped />}>
      <DashboardContent />
    </Suspense>
  );
}
