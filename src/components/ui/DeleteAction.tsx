'use client';

/**
 * 編集画面の下に置く「削除」
 *
 * 押すとその場で確認の文とボタンに替わる。編集のモーダルの上に確認のモーダルを重ねない。
 */
import { useState } from 'react';
import { Button, Group, Text } from '@mantine/core';
import { IconTrash } from '@/components/icons';

interface DeleteActionProps {
  /** 「この取引を削除」など */
  label: string;
  /** 押したあとに出す確認の文 */
  question: string;
  /** 確認のボタン。省くと「削除する」 */
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

/** 確認の文とボタンが、下に固定したボタンの列に隠れないようにする */
const reveal = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest' });

export const DeleteAction = ({ label, question, confirmLabel = '削除する', onConfirm }: DeleteActionProps) => {
  const [asking, setAsking] = useState(false);
  const [running, setRunning] = useState(false);

  if (!asking) {
    return (
      <Button
        variant="subtle"
        color="red"
        h={48}
        px={0}
        leftSection={<IconTrash size={17} />}
        style={{ alignSelf: 'flex-start' }}
        onClick={() => setAsking(true)}
      >
        {label}
      </Button>
    );
  }

  const confirm = async () => {
    setRunning(true);
    try {
      await onConfirm();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div ref={reveal} role="group" aria-label={label} style={{ padding: '12px 0', scrollMarginBottom: 90 }}>
      <Text fz={14} mb={10} role="alert">{question}</Text>
      <Group gap={8}>
        <Button variant="light" color="red" h={44} loading={running} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
        <Button variant="subtle" h={44} disabled={running} onClick={() => setAsking(false)}>
          やめる
        </Button>
      </Group>
    </div>
  );
};
