'use client';

/** 画面全体の読み込み中の表示 */
import { useEffect, useState } from 'react';
import { Container, Loader, Stack, Text } from '@mantine/core';

/** この時間を過ぎても読み込み中なら、時間がかかっている理由を添える */
const SLOW_LOADING_MS = 4000;

interface PageLoadingProps {
  message?: string;
  /** 読み込みが長引いたときに添える説明 */
  slowHint?: string;
  /** 灰色の地の画面（.grouped）を待つあいだも、地の色を同じにする */
  grouped?: boolean;
}

export const PageLoading = ({ message = 'データを読み込み中...', slowHint, grouped }: PageLoadingProps) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!slowHint) return;
    const timer = setTimeout(() => setSlow(true), SLOW_LOADING_MS);
    return () => clearTimeout(timer);
  }, [slowHint]);

  return (
    <Container size="lg" py={80} className={grouped ? 'grouped' : undefined}>
      <Stack align="center" gap="sm" role="status">
        <Loader size="sm" />
        <Text size="sm" c="dimmed">{message}</Text>
        {slow && slowHint && (
          <Text size="xs" c="dimmed" ta="center" maw={320}>
            {slowHint}
          </Text>
        )}
      </Stack>
    </Container>
  );
};
