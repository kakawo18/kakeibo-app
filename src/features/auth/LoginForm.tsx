'use client';

import { useState, useEffect, useRef } from 'react';
import { Button, Container, Group, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from '@/lib/firebase';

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
    <Container size={360} px={0} mt={{ base: 'calc(24px + env(safe-area-inset-top))', sm: 72 }} mb={{ base: 24, sm: 72 }}>
      <Text component="h1" fz={15} fw={600} mb={4}>家計簿</Text>
      <Title order={2} fz={26} mb="xl">
        {isLogin ? 'ログイン' : 'アカウント作成'}
      </Title>

      {/* ブラウザの吹き出し（英語になることがある）ではなく、欄の下に日本語で出す */}
      <form noValidate onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="lg">
          <TextInput
            ref={emailInputRef}
            label="メールアドレス"
            required
            withAsterisk={false}
            {...form.getInputProps('email')}
            type="email"
            autoComplete="email"
          />

          <PasswordInput
            label={isLogin ? 'パスワード' : `パスワード（${MIN_SIGNUP_PASSWORD_LENGTH}文字以上）`}
            required
            withAsterisk={false}
            {...form.getInputProps('password')}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />

          {error && (
            <Text fz={14} role="alert" style={{ color: 'var(--expense)' }}>{error}</Text>
          )}

          <Button type="submit" loading={loading} fullWidth h={48} fz={16}>
            {isLogin ? 'ログイン' : '登録する'}
          </Button>
        </Stack>
      </form>

      <Group mt="lg" gap={4}>
        <Text fz={14}>
          {isLogin ? 'はじめて使うときは' : '登録が済んでいるときは'}
        </Text>
        <Button variant="subtle" h={44} px={8} td="underline" onClick={switchMode}>
          {isLogin ? '新規登録' : 'ログイン'}
        </Button>
      </Group>
    </Container>
  );
};
