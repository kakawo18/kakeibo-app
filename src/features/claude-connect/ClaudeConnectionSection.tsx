'use client';

/**
 * 設定画面の「Claude との接続」欄（docs/claude-connector/仕様書.md 5.10）
 *
 * まだ使える接続（家計簿の側に使えるリフレッシュトークンがある接続）を、許可した日時と最後に使った時期つきで並べ、
 * 1つずつ、またはまとめて解除できるようにする。パスワードが漏れて他人に接続を作られたときに
 * 気づけるよう一覧で見せる（#178）。
 * Claude の側でコネクタを削除しても家計簿の側のトークンは残るので、ここで消す。
 * Claude 連携が無効な環境（API が 404）では欄ごと出さない。
 */
import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Group, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { Section } from '@/components/ui/Section';
import { useAuth } from '@/contexts/AuthContext';

interface Connection {
  id: string;
  connectedAt: string;
  lastActiveAt: string;
}

type ConnectionState =
  | { status: 'loading' | 'unavailable' | 'error' }
  | { status: 'loaded'; connections: Connection[] };

const formatDateTime = (iso: string) => dayjs(iso).format('YYYY年M月D日 H:mm');

export const ClaudeConnectionSection = () => {
  const { user } = useAuth();
  const [state, setState] = useState<ConnectionState>({ status: 'loading' });
  /** 解除中の接続の id（'all' はまとめて解除） */
  const [revoking, setRevoking] = useState<string | null>(null);

  const request = useCallback(
    async (method: 'GET' | 'DELETE', connectionId?: string) => {
      if (!user) throw new Error('not signed in');
      const idToken = await user.getIdToken();
      const query = connectionId ? `?id=${encodeURIComponent(connectionId)}` : '';
      // 接続の状態は常に最新を取る（Service Worker も /api/ はキャッシュしない。#180）
      return fetch(`/api/oauth/connections${query}`, {
        method,
        headers: { Authorization: `Bearer ${idToken}` },
        cache: 'no-store',
      });
    },
    [user]
  );

  const load = useCallback(async (): Promise<ConnectionState> => {
    try {
      const response = await request('GET');
      if (response.status === 404) return { status: 'unavailable' };
      if (!response.ok) return { status: 'error' };
      const body = (await response.json()) as { connections?: Connection[] };
      return { status: 'loaded', connections: body.connections ?? [] };
    } catch {
      return { status: 'error' };
    }
  }, [request]);

  useEffect(() => {
    let active = true;
    void load().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [load]);

  const revoke = async (connectionId?: string) => {
    setRevoking(connectionId ?? 'all');
    try {
      const response = await request('DELETE', connectionId);
      if (!response.ok) throw new Error(`status ${response.status}`);
      notifications.show({
        title: '接続を解除しました',
        message: 'Claude からは1時間以内に使えなくなります。Claude の側のコネクタも削除してください。',
        color: 'green',
      });
    } catch {
      notifications.show({
        title: 'エラー',
        message: '接続を解除できませんでした。時間をおいてもう一度お試しください。',
        color: 'red',
      });
    }
    setRevoking(null);
    setState(await load());
  };

  const confirmRevoke = (connection?: Connection) =>
    modals.openConfirmModal({
      title: connection ? 'この接続を解除' : 'Claude との接続をすべて解除',
      children: (
        <Text size="sm">
          {(connection
            ? `${formatDateTime(connection.connectedAt)} に許可した接続を解除します。`
            : 'Claude から家計簿を使えないようにします。') +
            'すでに渡した通行証が切れるまで、最長1時間は使えることがあります。' +
            'もう一度使うときは、Claude のコネクタの画面から接続し直してください。'}
        </Text>
      ),
      labels: { confirm: '解除する', cancel: 'やめる' },
      confirmProps: { color: 'red' },
      onConfirm: () => void revoke(connection?.id),
    });

  if (state.status === 'unavailable') return null;
  const connections = state.status === 'loaded' ? state.connections : [];

  return (
    <Section
      title="Claude との接続"
      help={
        <>
          <Text fz={13} lh={1.7} mb={8}>
            {'Claude（claude.ai）のチャットから、この家計簿を検索したり集計したりできます。記録も許可した接続では、' +
              '内容を確かめたうえで取引の追加と編集もできます。取引の削除と設定の変更はできません。'}
          </Text>
          <Text fz={13} lh={1.7}>
            心当たりの無い接続があれば解除してください。パスワードを変えると、それより前に許可した接続は1時間ほどで切れます。
          </Text>
        </>
      }
    >
      {state.status === 'loading' && <Text fz={14} c="dimmed">読み込み中…</Text>}
      {state.status === 'error' && (
        <Text fz={14} role="alert">接続の状態を確認できませんでした。時間をおいて開き直してください。</Text>
      )}
      {state.status === 'loaded' && connections.length === 0 && (
        <Text fz={14} c="dimmed">接続していません。Claude のコネクタの画面から接続できます。</Text>
      )}

      {connections.map((connection) => (
        <Group
          key={connection.id}
          justify="space-between"
          wrap="nowrap"
          gap="sm"
          py={6}
          style={{ borderTop: '1px solid var(--hairline)' }}
        >
          <Box style={{ minWidth: 0 }}>
            <Text fz={14}>{formatDateTime(connection.connectedAt)} に許可</Text>
            <Text fz={13} c="dimmed">最後に使ったのは {formatDateTime(connection.lastActiveAt)} ごろ</Text>
          </Box>
          <Button
            variant="subtle"
            color="red"
            h={44}
            px="sm"
            style={{ flexShrink: 0 }}
            loading={revoking === connection.id}
            disabled={revoking !== null && revoking !== connection.id}
            onClick={() => confirmRevoke(connection)}
          >
            解除
          </Button>
        </Group>
      ))}
      {connections.length > 1 && (
        <Button
          variant="light"
          color="red"
          h={44}
          mt="sm"
          loading={revoking === 'all'}
          disabled={revoking !== null && revoking !== 'all'}
          onClick={() => confirmRevoke()}
        >
          すべて解除
        </Button>
      )}
    </Section>
  );
};
