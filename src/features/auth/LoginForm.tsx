'use client';

import { useState, useEffect, useRef } from 'react';
import { Button, TextInput, Stack, Paper, Title, Text, Alert, PasswordInput, Container, Group, Box } from '@mantine/core';
import { useForm } from '@mantine/form';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from '@/lib/firebase';
import { IconMail, IconLock } from '@/components/icons';

/**
 * ユーザー入力起因で発生しうる既知の認証エラーコードとユーザー向けメッセージ。
 * ここにあるコードは正常系として扱い、コンソールにエラー出力しない
 * （Next.js の dev オーバーレイが console.error をエラー表示するため）
 */
const KNOWN_AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'このメールアドレスは既に登録されています。ログインをお試しください。',
  'auth/invalid-email': 'メールアドレスの形式が正しくありません。',
  'auth/weak-password': 'パスワードが弱すぎます。もっと長いものか、推測されにくいものにしてください。',
  'auth/too-many-requests': '試行回数が多すぎます。しばらく時間をおいてお試しください。',
  'auth/network-request-failed': 'ネットワークエラーが発生しました。接続を確認してください。',
  // 「未登録」と「パスワード違い」は区別しない。
  // 区別すると、任意のメールアドレスが登録済みかを外部から判定できてしまう（アカウント列挙）。
  'auth/invalid-credential': 'メールアドレスまたはパスワードが正しくありません。',
  'auth/user-not-found': 'メールアドレスまたはパスワードが正しくありません。',
  'auth/wrong-password': 'メールアドレスまたはパスワードが正しくありません。',
};

/** 新規登録時に要求するパスワードの最小文字数 */
const MIN_SIGNUP_PASSWORD_LENGTH = 10;

/** ログイン時の最小文字数。以前は Firebase の既定の6文字で登録できたので、それより長くは求めない */
const MIN_LOGIN_PASSWORD_LENGTH = 6;

const isKnownAuthError = (error: unknown): error is FirebaseError =>
  error instanceof FirebaseError && error.code in KNOWN_AUTH_ERROR_MESSAGES;

/** Firebaseの認証エラーコードをユーザー向けメッセージに変換する */
const getAuthErrorMessage = (error: unknown): string => {
  if (isKnownAuthError(error)) {
    return KNOWN_AUTH_ERROR_MESSAGES[error.code];
  }
  return 'エラーが発生しました。もう一度お試しください。';
};

export const LoginForm = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  // ホーム画面のアプリでは、表示した直後の focus が効かないことがあるので少し待つ
  useEffect(() => {
    const timer = setTimeout(() => {
      // 先に欄へ入力し始めていたら動かさない。途中で移すと、パスワードの続きがメールアドレスの欄に見える形で入る
      if (document.activeElement === document.body) emailInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const minPasswordLength = isLogin ? MIN_LOGIN_PASSWORD_LENGTH : MIN_SIGNUP_PASSWORD_LENGTH;
  const form = useForm({
    initialValues: {
      email: '',
      password: '',
    },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : 'メールアドレスの形式が正しくありません',
      password: (value) =>
        value.length < minPasswordLength ? `パスワードは${minPasswordLength}文字以上で入力してください` : null,
    },
  });

  const handleSubmit = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, values.email, values.password);
      } else {
        await createUserWithEmailAndPassword(auth, values.email, values.password);
      }
    } catch (error) {
      if (!isKnownAuthError(error)) {
        console.error(error);
      }
      setError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  /** ログインと新規登録を切り替える。前の画面のエラーは、切り替えた先では当てはまらないので消す */
  const switchMode = () => {
    setIsLogin(!isLogin);
    setError(null);
    form.clearErrors();
  };

  return (
    <Container size="xs" my={{ base: 32, sm: 60 }}>
      <Stack align="center" mb="lg" gap={8}>
        <Group gap={10}>
          <Box
            w={36}
            h={36}
            style={{
              borderRadius: 10,
              background: 'var(--accent-fill)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 700,
              fontSize: 18,
            }}
          >
            ¥
          </Box>
          <Title order={1} size="h2" style={{ letterSpacing: '-0.02em' }}>
            家計簿
          </Title>
        </Group>
        <Text c="dimmed" size="sm">
          シンプルで使いやすい家計簿アプリ
        </Text>
      </Stack>

      <Paper
        className="ledger-card"
        p={30}
      >
        <Title order={2} ta="center" mb="md" size="h3">
          {isLogin ? 'ログイン' : 'アカウント作成'}
        </Title>

        {error && (
          <Alert color="red" mb="md" variant="light" radius="md" role="alert">
            {error}
          </Alert>
        )}

        {/* ブラウザの吹き出し（英語になることがある）ではなく、欄の下に日本語で出す */}
        <form noValidate onSubmit={form.onSubmit(handleSubmit)}>
          <Stack gap="md">
            <TextInput
              ref={emailInputRef}
              label="メールアドレス"
              placeholder="hello@example.com"
              required
              {...form.getInputProps('email')}
              leftSection={<IconMail size={16} />}
              type="email"
              autoComplete="email"
            />

            <PasswordInput
              label="パスワード"
              placeholder={isLogin ? 'パスワード' : `パスワード（${MIN_SIGNUP_PASSWORD_LENGTH}文字以上）`}
              required
              {...form.getInputProps('password')}
              leftSection={<IconLock size={16} />}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />

            <Button
              type="submit"
              loading={loading}
              fullWidth
              size="md"
            >
              {isLogin ? 'ログイン' : '登録する'}
            </Button>
          </Stack>
        </form>

        <Group justify="center" mt="xl" gap="xs">
          <Text size="sm" c="dimmed">
            {isLogin ? 'アカウントをお持ちでない方は' : 'すでにアカウントをお持ちの方は'}
          </Text>
          <Button
            variant="subtle"
            size="sm"
            onClick={switchMode}
          >
            {isLogin ? '新規登録' : 'ログイン'}
          </Button>
        </Group>
      </Paper>
    </Container>
  );
};
