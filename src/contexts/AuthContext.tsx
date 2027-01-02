'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signOut,
} from 'firebase/auth';
import { waitForPendingWrites } from 'firebase/firestore';
import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { auth, db, clearLocalFirestoreCache } from '@/lib/firebase';
import { deleteAccountData, revokeClaudeConnections } from '@/data/accountRepository';
import { allowStartupSnapshots, clearStartupSnapshots } from '@/data/startupSnapshot';

/** 未送信の変更が送れるのを待つ時間。これを過ぎたら未送信があるとみなす */
const PENDING_WRITES_WAIT_MS = 1500;

/** 未送信の変更が無い（または待つあいだに送れた）か */
const pendingWritesFlushed = (): Promise<boolean> =>
  Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), PENDING_WRITES_WAIT_MS)),
  ]);

const confirmDiscardPendingWrites = (): Promise<boolean> =>
  new Promise((resolve) => {
    modals.openConfirmModal({
      title: '未送信の変更があります',
      children: (
        <Text size="sm">
          オフライン中に記録・編集した内容がまだ送信されていません。今ログアウトすると、その変更は失われます。通信が戻ってから（上の「未送信」の表示が消えてから）ログアウトしてください。
        </Text>
      ),
      labels: { confirm: '変更を捨ててログアウト', cancel: 'キャンセル' },
      confirmProps: { color: 'red' },
      onConfirm: () => resolve(true),
      // 最初に呼ばれた方が有効（確定のときも最後に onClose が呼ばれる）
      onClose: () => resolve(false),
    });
  });

/** アカウントの削除の進み具合。deleted のあとは、ページを読み込み直すまで Firestore を使えない */
type AccountDeletion = 'none' | 'deleting' | 'deleted';

interface AuthContextType {
  /** ログイン中の利用者。アカウントを削除しているあいだは null（データの購読を止めるため） */
  user: User | null;
  loading: boolean;
  logout: () => Promise<void>;
  accountDeletion: AccountDeletion;
  /** アカウントとデータを消す。パスワードを確かめられなければ例外（何も消さない） */
  deleteAccount: (password: string) => Promise<void>;
}

// デフォルト値を持たせるとProvider外で使ってもエラーにならず気づけないため null にする
const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountDeletion, setAccountDeletion] = useState<AccountDeletion>('none');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // ログアウトのほか、別のタブでのログアウトやパスワードの変更でログインが切れたときにも控えを消す
      if (user) allowStartupSnapshots();
      else clearStartupSnapshots();
      setUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  /**
   * ログアウト（#126）
   *
   * 端末に残した Firestore のキャッシュと起動の控え（どちらも家計データ）も消す。共有端末で次の人に残さないため。
   * 未送信の変更があるとキャッシュと一緒に消えてしまうので、先に確認する。
   * キャッシュを消すと Firestore を使えなくなるため、最後にページを読み込み直す。
   */
  const logout = useCallback(async () => {
    if (!(await pendingWritesFlushed()) && !(await confirmDiscardPendingWrites())) return;
    await signOut(auth);
    clearStartupSnapshots();
    await clearLocalFirestoreCache();
    window.location.reload();
  }, []);

  /**
   * アカウントの削除
   *
   * 先にパスワードを確かめる（直近のログインが無いと、最後の deleteUser が拒否されるため）。
   * Claude との接続とデータを消してから、アカウントを消す。逆にすると、データを消す権限が無くなる。
   * 消しているあいだは user を null にして購読を止める。続けていると、設定が無くなったのを見て
   * SettingsContext が初期設定を作り直してしまう。
   */
  const deleteAccount = useCallback(
    async (password: string) => {
      if (!user?.email) throw new Error('User not authenticated');
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));

      setAccountDeletion('deleting');
      try {
        await revokeClaudeConnections(await user.getIdToken());
        await deleteAccountData(db, user.uid);
        await deleteUser(user);
      } catch (error) {
        console.error('Failed to delete account:', error);
        setAccountDeletion('none');
        notifications.show({
          title: 'アカウントを削除できませんでした',
          message:
            '途中で止まったため、データの一部がすでに消えていることがあります。通信状態を確認して、もう一度削除してください。',
          color: 'red',
          autoClose: false,
        });
        return;
      }
      setAccountDeletion('deleted');
      clearStartupSnapshots();
      await clearLocalFirestoreCache();
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user: accountDeletion === 'none' ? user : null,
      loading,
      logout,
      accountDeletion,
      deleteAccount,
    }),
    [user, loading, logout, accountDeletion, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};