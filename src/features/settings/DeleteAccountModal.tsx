'use client';

/**
 * アカウントの削除の確認
 *
 * 取り消せないので、消えるものを示してパスワードを入れてもらう。削除が始まると、タブの画面ごと
 * 「削除しています」に替わる（(tabs)/layout.tsx）ので、ここではパスワードの誤りだけを扱う。
 */
import { useState } from 'react';
import { Button, Group, PasswordInput, Stack, Text } from '@mantine/core';
import { FirebaseError } from 'firebase/app';
import { AppModal } from '@/components/ui/AppModal';
import { useAuth } from '@/contexts/AuthContext';

interface DeleteAccountModalProps {
  opened: boolean;
  onClose: () => void;
}

const passwordErrorMessage = (error: unknown): string => {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'パスワードが違います。';
    case 'auth/too-many-requests':
      return '試行回数が多すぎます。しばらく待ってから、もう一度お試しください。';
    case 'auth/network-request-failed':
      return '通信できませんでした。接続を確認してください。';
    default:
      return 'パスワードを確認できませんでした。もう一度お試しください。';
  }
};

const DeleteAccountForm = ({ onClose }: { onClose: () => void }) => {
  const { user, deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await deleteAccount(password);
    } catch (e) {
      setError(passwordErrorMessage(e));
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={submit}>
      <Stack gap="md">
        <Text fz={15}>
          {user?.email} のアカウントと、すべての取引・定期取引・設定・Claude との接続を消します。元に戻せません。
        </Text>
        <Text fz={15}>
          記録を残したいときは、先に「データの書き出しと読み込み」でバックアップを保存してください。
        </Text>
        <PasswordInput
          label="確認のため、パスワードを入力"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
          error={error}
        />
        <Group justify="flex-end" mt="sm" className="modal-actions">
          <Button variant="default" disabled={submitting} onClick={onClose}>キャンセル</Button>
          <Button type="submit" color="red" loading={submitting} disabled={!password}>アカウントを削除</Button>
        </Group>
      </Stack>
    </form>
  );
};

export const DeleteAccountModal = ({ opened, onClose }: DeleteAccountModalProps) => (
  <AppModal opened={opened} onClose={onClose} title="アカウントを削除">
    {/* 閉じると中身が外れるので、開くたびに空の欄から始まる */}
    <DeleteAccountForm onClose={onClose} />
  </AppModal>
);
