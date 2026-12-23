'use client';

/**
 * Claude との接続の同意画面（docs/claude-connector/仕様書.md 5.5）
 *
 * 表示する前の検証はページ（サーバー）が済ませている。「許可する」を押すと Firebase の ID トークンと
 * クエリをそのまま送り、返ってきた redirectTo（claude.ai のコールバック）へ移動する。
 * フォーム送信 + 302 にしないのは、CSP の form-action 'self' が送信後のリダイレクト先にも効くため。
 *
 * 同意には直近のログインが要る（サーバーは最後のログインから5分以内でなければ reauthentication_required を返す。#178）。
 * ログインしたままのセッションなら、パスワードを入れ直してもらってから送る。
 */
import { useEffect, useState } from 'react';
import { Box, Button, Container, Group, List, Loader, PasswordInput, Stack, Text, Title } from '@mantine/core';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { useAuth } from '@/contexts/AuthContext';
import { LoginForm } from '@/features/auth';

interface ConsentScreenProps {
  /** /oauth/authorize のクエリ（サーバーで検証済み）。そのままサーバーへ送り返す */
  query: Record<string, string>;
  /** 許可した後に戻る先のホスト名（claude.ai） */
  redirectHost: string;
  /** 取引の追加と編集も許可するか（scope に kakeibo.write を含む。docs/claude-connector/書き込み仕様書.md 8.2 節） */
  canWrite?: boolean;
  /** キャンセルしたときに戻る URL（error=access_denied 付き） */
  cancelUrl: string;
}

/**
 * パスワードを入れ直さずに同意できる、ログインからの時間（ミリ秒）
 * サーバーの上限（5分。authorizeEndpoint.ts の CONSENT_MAX_AUTH_AGE_SECONDS）より短くし、
 * ボタンを押すまでの時間と時計のずれの分だけ余裕を持たせる。
 */
const FRESH_LOGIN_MS = 3 * 60 * 1000;

export const ConsentScreen: React.FC<ConsentScreenProps> = ({ query, redirectHost, canWrite = false, cancelUrl }) => {
  const { user, loading } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');

  // ログインから時間がたっていれば、最初からパスワードの欄を出す
  useEffect(() => {
    if (!user) return;
    let active = true;
    user
      .getIdTokenResult()
      .then((result) => {
        if (active && Date.now() - Date.parse(result.authTime) > FRESH_LOGIN_MS) setNeedsPassword(true);
      })
      .catch(() => {
        // 確かめられなくても、サーバーが reauthentication_required を返せば欄を出す
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <Container size="xs" py={80}>
        <Group justify="center">
          <Loader size="sm" />
        </Group>
      </Container>
    );
  }

  // ログインしたら同じ画面のまま同意に進む
  if (!user) {
    return (
      <Container size="xs">
        <LoginForm />
      </Container>
    );
  }

  const reauthenticate = async (): Promise<boolean> => {
    if (!user.email) return false;
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      return true;
    } catch (e) {
      const code = e instanceof FirebaseError ? e.code : '';
      setError(
        code === 'auth/invalid-credential' || code === 'auth/wrong-password'
          ? 'パスワードが違います。'
          : code === 'auth/too-many-requests'
            ? '試行回数が多すぎます。しばらく待ってから、もう一度試してください。'
            : 'パスワードを確認できませんでした。もう一度試してください。'
      );
      return false;
    }
  };

  const approve = async () => {
    setSubmitting(true);
    setError(null);
    try {
      if (needsPassword && !(await reauthenticate())) {
        setSubmitting(false);
        return;
      }
      // ログインし直した直後は、新しいログイン時刻の入った ID トークンを取り直す
      const idToken = await user.getIdToken(needsPassword);
      const response = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, query }),
      });
      const body = (await response.json().catch(() => ({}))) as { redirectTo?: string; error?: string };
      if (response.ok && body.redirectTo) {
        window.location.assign(body.redirectTo);
        return;
      }
      if (body.error === 'reauthentication_required') {
        setNeedsPassword(true);
        setPassword('');
        setError('安全のため、パスワードをもう一度入力してから許可してください。');
        setSubmitting(false);
        return;
      }
      setError(
        response.status === 401
          ? 'ログインの確認に失敗しました。ログアウトしてログインし直してから、もう一度試してください。'
          : '接続を許可できませんでした。Claude の画面からもう一度接続し直してください。'
      );
    } catch {
      setError('通信に失敗しました。接続を確かめて、もう一度試してください。');
    }
    setSubmitting(false);
  };

  return (
    <Container size={440} py={48} px="md">
      <Stack gap="xl">
        <Stack gap={8}>
          <Title order={1} fz={24}>Claude との接続</Title>
          <Text fz={15}>
            {canWrite
              ? 'Claude が、この家計簿のデータの読み取りと、取引の記録をしようとしています。'
              : 'Claude が、この家計簿のデータを読み取ろうとしています。'}
          </Text>
        </Stack>

        <Box>
          <Text fz={15} fw={600} mb={6}>許可すると、Claude は次のことができます</Text>
          <List fz={15} spacing={4}>
            <List.Item>取引の検索と、月・年ごとの集計の読み取り</List.Item>
            <List.Item>カテゴリ・支払方法・月間予算・定期取引の読み取り</List.Item>
            {canWrite && <List.Item>取引の追加と、金額・メモなどの編集</List.Item>}
          </List>
          <Text fz={15} mt={8}>
            {canWrite
              ? '取引の削除と、設定の変更はできません。記録と編集の前に、Claude が内容を見せて確認を求めます。'
              : '取引や設定の追加・変更・削除はできません。'}
          </Text>
        </Box>

        <Stack gap={4}>
          <Text fz={15}>
            ログイン中: <Text span inherit fw={600}>{user.email}</Text>
          </Text>
          <Text fz={15}>
            許可した後の移動先: <Text span inherit fw={600}>{redirectHost}</Text>
          </Text>
        </Stack>

        {needsPassword && (
          <PasswordInput
            label="確認のため、パスワードをもう一度入力"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && password) void approve();
            }}
          />
        )}

        {error && (
          <Text fz={14} role="alert" style={{ color: 'var(--expense)' }}>{error}</Text>
        )}

        <Stack gap="xs">
          <Button h={48} fz={16} onClick={approve} loading={submitting} disabled={needsPassword && !password} fullWidth>
            許可する
          </Button>
          <Button
            h={48}
            fz={16}
            variant="default"
            fullWidth
            disabled={submitting}
            onClick={() => window.location.assign(cancelUrl)}
          >
            キャンセル
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
};

/** 検証に失敗した（client_id や redirect_uri が違う）ときの画面。どこへも移動しない */
export const ConsentError: React.FC<{ message: string }> = ({ message }) => (
  <Container size={440} py={48} px="md">
    <Stack gap="sm">
      <Title order={1} fz={24}>接続できません</Title>
      <Text fz={15}>{message}</Text>
      <Text fz={15}>
        Claude の画面に戻り、コネクタの URL と OAuth の Client ID が正しいか確かめてください。
      </Text>
    </Stack>
  </Container>
);
