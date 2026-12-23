'use client';

/**
 * アプリとしてインストールできることの案内
 *
 * 画面を覆わず、ページの上に1行で出す。閉じたらもう出さない（設定の「アプリとアカウント」からいつでも
 * インストールできる）。使い始めの案内と重ならないよう、取引を記録した人にだけ出す。
 */
import { useState } from 'react';
import { ActionIcon, Button, Container, Group, Text } from '@mantine/core';
import { IconX } from '@/components/icons';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useInstallPrompt } from './installPrompt';

/** 以前のモーダルの案内と同じ名前。前に「後で」を選んだ人にも、改めて出さない */
const DISMISSED_KEY = 'pwa-dismissed';

const readDismissed = (): boolean => {
  try {
    return localStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return false;
  }
};

export const InstallBanner = () => {
  const { transactions } = useTransactions();
  const { canInstall, install } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(readDismissed);

  if (!canInstall || dismissed || transactions.length === 0) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // 保存できなくても、この画面を開いている間は出さない
    }
  };

  return (
    <Container size="lg" pt="sm" pb={{ base: 8, sm: 0 }}>
      <Group
        component="section"
        aria-label="インストールの案内"
        gap="xs"
        wrap="nowrap"
        pl="md"
        pr={4}
        py={4}
        style={{
          border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--radius-control)',
          background: 'var(--app-surface)',
        }}
      >
        <Text fz={13} style={{ flex: 1, minWidth: 0 }}>
          インストールすると、ホーム画面からすぐに開けます
        </Text>
        <Button variant="subtle" h={44} px="sm" style={{ flexShrink: 0 }} onClick={() => void install()}>
          インストール
        </Button>
        <ActionIcon variant="subtle" color="gray" size={44} onClick={dismiss} aria-label="案内を閉じる">
          <IconX size={16} />
        </ActionIcon>
      </Group>
    </Container>
  );
};
