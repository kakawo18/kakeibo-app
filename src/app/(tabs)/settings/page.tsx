'use client';

/**
 * 設定タブ (/settings)
 *
 * 定期取引・カテゴリ・支払い方法・月間予算などユーザーごとの設定を管理する。
 * 設定は Firestore の users/{uid}/settings/app に保存され、他のタブへリアルタイムに反映される。
 * 上部の定期取引では、毎月の合計と内訳を確かめて管理画面を開ける。
 * 認証ガードとローディングは (tabs)/layout.tsx が持つ。
 */
import { useState } from 'react';
import { Container, Stack } from '@mantine/core';
import { AppSection } from '@/features/settings';
import { BudgetSection } from '@/features/settings';
import { GrossEstimateSection } from '@/features/settings';
import { CategorySection } from '@/features/settings';
import { PaymentMethodSection } from '@/features/settings';
import { RecurringSummarySection } from '@/features/recurring';
import { ClaudeConnectionSection } from '@/features/claude-connect';
import { CSVImportExport } from '@/features/import-export';

export default function SettingsPage() {
  const [backupOpened, setBackupOpened] = useState(false);

  return (
    <Container size="sm">
      <Stack gap="md">
        <RecurringSummarySection />
        <BudgetSection />
        <CategorySection />
        <PaymentMethodSection />
        <GrossEstimateSection />
        <ClaudeConnectionSection />
        <AppSection onOpenBackup={() => setBackupOpened(true)} />
      </Stack>
      <CSVImportExport opened={backupOpened} onClose={() => setBackupOpened(false)} />
    </Container>
  );
}
