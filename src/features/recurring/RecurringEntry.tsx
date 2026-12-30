'use client';

/**
 * 定期取引の入力画面の中身（登録・編集と、今月の分の記録で共用する）
 *
 * 取引の入力と同じ部品を使う。違うのは、名前（記録ではメモ）が1行の欄になることと、
 * 日付の代わりに実行日の行を呼び出し側が渡すこと。
 */
import { useId, useMemo, useState } from 'react';
import { Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  AmountField,
  CategoryGrid,
  EntryFooter,
  EntryHeader,
  Keypad,
  RowSelect,
  withCurrent,
} from '@/components/entry/EntryParts';
import { parseAmountText } from '@/components/entry/amountInput';
import { useSettings } from '@/contexts/SettingsContext';
import { activeCategories } from '@/domain/categorySettings';
import { RecurringTransaction } from '@/types';
import { validateAmount } from '@/utils/validation';

export interface RecurringEntryValues {
  amount: number;
  category: string;
  /** 空文字は「なし」 */
  subcategory: string;
  paymentMethod: string;
  /** 名前またはメモ（前後の空白は除いてある） */
  text: string;
}

interface RecurringEntryProps {
  title: string;
  /** 編集・記録の元になる定期取引。新規の登録では null */
  recurring: RecurringTransaction | null;
  textLabel: string;
  textPlaceholder: string;
  validateText: (value: string) => string | null;
  submitLabel: string;
  /** 実行日の行 */
  dateRow: React.ReactNode;
  /** 実行日の欄の検査。問題があれば文を返す */
  validateDate?: () => string | null;
  /** いちばん下に置くもの（削除のボタンなど） */
  extra?: React.ReactNode;
  isMobile: boolean;
  onClose: () => void;
  /** 保存する。失敗したら例外を投げる（画面は開いたままにする） */
  onSubmit: (values: RecurringEntryValues) => Promise<void>;
}

const ErrorNote = ({ children }: { children?: string | null }) =>
  children ? (
    <Text fz={13} my={4} role="alert" style={{ color: 'var(--expense)' }}>{children}</Text>
  ) : null;

export const RecurringEntry = ({
  title,
  recurring,
  textLabel,
  textPlaceholder,
  validateText,
  submitLabel,
  dateRow,
  validateDate,
  extra,
  isMobile,
  onClose,
  onSubmit,
}: RecurringEntryProps) => {
  const { expenseCategories, paymentMethods, rules } = useSettings();
  // 改名前の名前で登録した定期取引は今の名前で開く（#97）
  const currentCategory = recurring ? rules.categoryName(recurring) : undefined;
  const currentSubcategory = (recurring && rules.subcategoryName(recurring)) || undefined;
  const currentPayment = recurring ? rules.paymentMethodName(recurring) : undefined;

  const [amount, setAmount] = useState(recurring ? parseAmountText(String(recurring.amount)) : '');
  const [text, setText] = useState(recurring?.name ?? '');
  const [category, setCategory] = useState(currentCategory ?? '');
  const [subcategory, setSubcategory] = useState(currentSubcategory ?? '');
  const [paymentMethod, setPaymentMethod] = useState(currentPayment ?? '');
  const [errors, setErrors] = useState<{
    amount?: string | null;
    text?: string | null;
    category?: string | null;
    date?: string | null;
  }>({});
  const [typing, setTyping] = useState(false);
  const [saving, setSaving] = useState(false);
  const textId = useId();

  // アーカイブしたカテゴリは選択肢に出さない（#97）
  const categories = useMemo(() => activeCategories(expenseCategories), [expenseCategories]);
  const categoryNames = withCurrent(categories.map((item) => item.name), currentCategory);
  const subcategoryNames = withCurrent(
    (categories.find((item) => item.name === category)?.subcategories ?? []).map((item) => item.name),
    currentCategory === category ? currentSubcategory : undefined
  );
  const paymentNames = withCurrent(
    paymentMethods.map((method) => method.name),
    currentPayment
  );

  const changeAmount = (update: (current: string) => string) => {
    setAmount(update);
    setErrors((current) => ({ ...current, amount: null }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = {
      amount: validateAmount(amount),
      text: validateText(text),
      category: category ? null : 'カテゴリを選択してください',
      date: validateDate?.() ?? null,
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSaving(true);
    try {
      await onSubmit({ amount: Number(amount), category, subcategory, paymentMethod, text: text.trim() });
    } catch (error) {
      console.error('Error saving recurring transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
      setSaving(false);
    }
  };

  const heading = <Text component="h2" ta="center" fz={16} fw={600} truncate>{title}</Text>;

  return (
    <form className="entry-form" data-desktop={!isMobile || undefined} onSubmit={handleSubmit} noValidate>
      {isMobile ? heading : <EntryHeader onClose={onClose}>{heading}</EntryHeader>}

      <AmountField value={amount} onChange={changeAmount} isMobile={isMobile} error={errors.amount ?? undefined} />

      <div className="entry-form-scroll">
        <div className="entry-face" style={{ margin: '0 0 12px' }}>
          <div className="entry-row">
            <label className="entry-row-label" htmlFor={textId}>{textLabel}</label>
            <input
              id={textId}
              value={text}
              onChange={(event) => {
                setText(event.currentTarget.value);
                setErrors((current) => ({ ...current, text: null }));
              }}
              placeholder={textPlaceholder}
              autoComplete="off"
              enterKeyHint="done"
              onKeyDown={(event) => {
                // キーボードの「完了」で保存せず、キーボードを閉じて続きを入れられるようにする
                if (event.key !== 'Enter' || event.nativeEvent.isComposing || !isMobile) return;
                event.preventDefault();
                event.currentTarget.blur();
              }}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
            />
          </div>
          <ErrorNote>{errors.text}</ErrorNote>
        </div>

        <CategoryGrid
          names={categoryNames}
          value={category}
          onChange={(next) => {
            setCategory(next);
            if (next !== category) setSubcategory('');
            setErrors((current) => ({ ...current, category: null }));
          }}
          error={errors.category ?? undefined}
        />

        <div className="entry-face">
          {subcategoryNames.length > 0 && (
            <RowSelect label="サブカテゴリ" value={subcategory} options={subcategoryNames} onChange={setSubcategory} />
          )}
          <RowSelect label="支払方法" value={paymentMethod} options={paymentNames} onChange={setPaymentMethod} />
          {dateRow}
          <ErrorNote>{errors.date}</ErrorNote>
        </div>
        {extra}
      </div>

      {/* 名前を打っている間は OS のキーボードが出るので、テンキーは隠す */}
      {isMobile && !typing && (
        <div onMouseDown={(event) => event.preventDefault()} style={{ paddingTop: 8 }}>
          <Keypad onChange={changeAmount} />
        </div>
      )}

      <EntryFooter label={submitLabel} saving={saving} isMobile={isMobile} onClose={onClose} />
    </form>
  );
};
