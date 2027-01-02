'use client';

/**
 * 設定タブ (/settings)
 *
 * 定期取引・カテゴリ・支払方法・月間予算などユーザーごとの設定を管理する。
 * 設定は Firestore の users/{uid}/settings/app に保存され、他のタブへリアルタイムに反映される。
 * 認証ガードとローディングは (tabs)/layout.tsx が持つ。
 */
import { useState } from 'react';
import { Container, Stack } from '@mantine/core';
import { lazyModal } from '@/components/ui/lazyModal';
import { VersionDisplay } from '@/components/ui/VersionDisplay';
import {
  AppSection,
  BudgetSection,
  CategorySection,
  GrossEstimateSection,
  PaymentMethodSection,
} from '@/features/settings';
import { RecurringSection } from '@/features/recurring';
import { ClaudeConnectionSection } from '@/features/claude-connect';

const DataTransferModal = lazyModal(() => import('@/features/import-export').then((m) => m.DataTransferModal));
const DeleteAccountModal = lazyModal(() => import('@/features/settings').then((m) => m.DeleteAccountModal));

export default function SettingsPage() {
  const [dataOpened, setDataOpened] = useState(false);
  const [deleteOpened, setDeleteOpened] = useState(false);

  return (
    <Container size="sm" className="grouped">
      <Stack gap="var(--section-gap)">
        <BudgetSection />
        <RecurringSection />
        <CategorySection />
        <PaymentMethodSection />
        <GrossEstimateSection />
        <ClaudeConnectionSection />
        <AppSection onOpenData={() => setDataOpened(true)} onDeleteAccount={() => setDeleteOpened(true)} />
        <VersionDisplay />
      </Stack>
      <DataTransferModal opened={dataOpened} onClose={() => setDataOpened(false)} />
      <DeleteAccountModal opened={deleteOpened} onClose={() => setDeleteOpened(false)} />
    </Container>
  );
}
