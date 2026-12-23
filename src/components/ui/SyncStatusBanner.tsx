'use client';

/**
 * 通信状態と未送信の変更の表示（#110 / #126）
 *
 * オフラインでも記録・編集は端末に保存され、通信が戻ると Firestore が自動で送信する。
 * 保存したのにサーバーへ届いていない状態を利用者が見分けられるよう、
 * オフライン中と、未送信の変更が残っているあいだだけ表示する。
 * 起動の控え（data/startupSnapshot.ts）を出したまま最新の内容が届かないときも、それを示す。
 */
import { useEffect, useState } from 'react';
import { Container, Group, Text } from '@mantine/core';
import { useNetwork } from '@mantine/hooks';
import { IconCloudOff, IconCloudUpload } from '@/components/icons';
import { useTransactions } from '@/contexts/TransactionsContext';
import { usePendingWrites, watchPendingWritesAtStartup } from '@/contexts/pendingWrites';

/** 控えから最新への入れ替わりは普通1秒以内。それより長いときだけ知らせる */
const PROVISIONAL_NOTICE_MS = 2500;

export const SyncStatusBanner = () => {
  const { online } = useNetwork();
  const hasPendingWrites = usePendingWrites();
  const { provisional } = useTransactions();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PROVISIONAL_NOTICE_MS);
    return () => clearTimeout(timer);
  }, []);
  const stale = provisional && slow;

  // 前回オフラインで保存したまま閉じた変更が残っていれば、起動時から表示する
  useEffect(() => {
    watchPendingWritesAtStartup();
  }, []);

  if (online && !hasPendingWrites && !stale) return null;

  const Icon = online ? IconCloudUpload : IconCloudOff;
  const message = online
    ? hasPendingWrites
      ? '未送信の変更を送信しています…'
      : '前回開いたときの内容です。最新の内容を確認しています…'
    : hasPendingWrites
      ? 'オフラインです。未送信の変更はこの端末に保存されていて、通信が戻ると自動で送信します'
      : 'オフラインです。記録・編集はこの端末に保存され、通信が戻ると自動で送信します';

  return (
    <Container size="lg" pt="sm" pb={{ base: 8, sm: 0 }}>
      <Group
        gap={8}
        wrap="nowrap"
        role="status"
        aria-live="polite"
        px="sm"
        py={8}
        style={{
          border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--radius-control)',
          background: 'var(--app-surface-2)',
        }}
      >
        <Icon size={16} style={{ flexShrink: 0, color: 'var(--ink-2)' }} aria-hidden />
        <Text size="xs" style={{ color: 'var(--ink-2)' }}>
          {message}
        </Text>
      </Group>
    </Container>
  );
};
