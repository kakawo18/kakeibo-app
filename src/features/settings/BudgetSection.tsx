'use client';

/**
 * 月間予算セクション
 *
 * ホームの「今月あと使えるお金」と支出ペースのグラフで使う月間予算を設定する。
 * 保存のボタンは無く、入力欄から離れたときに保存する。
 *
 * - 打っている途中の額は保存しない。以前は 600ms 止まると保存していたので、
 *   「115000」の途中の「115」が予算になることがあった
 * - 画面を離れたとき・アプリを隠したときも保存する（#106）
 * - 保存中 / 保存しました / 失敗 を入力欄の下に出す
 * - 空欄・0 以下はエラーを出して保存しない。入力欄から離れると保存済みの値に戻す
 * - 入力していないあいだは保存済みの値（他の端末での変更を含む）をそのまま表示する
 */
import { useEffect, useRef, useState } from 'react';
import { Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Section } from '@/components/ui/Section';
import { useSettings } from '@/contexts/SettingsContext';
import { DEFAULT_MONTHLY_BUDGET } from '@/domain/budget';
import { validateAmount } from '@/utils/validation';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const STATUS_TEXT: Record<Exclude<SaveStatus, 'idle'>, string> = {
  saving: '保存中…',
  saved: '保存しました',
  error: '保存に失敗しました。もう一度入力してください',
};

export const BudgetSection = () => {
  const { settings, updateSettings } = useSettings();
  const savedBudget = settings?.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET;

  // 入力中の値。null のあいだは保存済みの値を表示する
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const inputError = draft === null ? null : validateAmount(draft);

  const save = async () => {
    if (draft === null || inputError) return;
    const budget = Number(draft);
    if (budget === savedBudget) {
      setDraft(null);
      return;
    }
    setStatus('saving');
    try {
      await updateSettings({ monthlyBudget: budget });
      setStatus('saved');
      // 保存しているあいだに打ち直していなければ、保存済みの値の表示に戻す
      setDraft((current) => (current === draft ? null : current));
    } catch {
      setStatus('error');
      notifications.show({
        title: 'エラー',
        message: '予算の保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
    }
  };

  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  });
  // 入力欄から離れずにアプリを閉じても、ほかの画面へ移っても、入れた額を失わない
  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') void latestSave.current();
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      void latestSave.current();
    };
  }, []);

  const handleChange = (next: string) => {
    setDraft(next);
    setStatus('idle');
  };

  const handleBlur = () => {
    // 空欄のまま離れたら、保存済みの値に戻す
    if (inputError) setDraft(null);
    else void save();
  };

  return (
    <Section
      title="月間予算"
      help="ホームの「今月あと使えるお金」は、この額から今月の支出を引いたものです。「予算の外」にしたカテゴリ、投資、立替金は引きません。"
    >
      <MoneyInput
        value={draft ?? savedBudget}
        onChange={handleChange}
        onBlur={handleBlur}
        maw={240}
        aria-label="月間予算"
        error={inputError}
      />
      {status !== 'idle' && !inputError && (
        <Text
          fz={13}
          mt={6}
          c={status === 'error' ? 'red' : 'dimmed'}
          role="status"
          aria-live="polite"
        >
          {STATUS_TEXT[status]}
        </Text>
      )}
    </Section>
  );
};
