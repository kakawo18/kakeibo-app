'use client';

/**
 * 取引の追加・編集フォーム
 *
 * 金額 → カテゴリ → 保存の3つだけで記録が終わるように、よく使う項目を1画面に収める。
 * モバイルは全画面で、金額は画面の中のテンキーで入れる（OS のキーボードが出入りして
 * 画面が動かないように）。デスクトップはモーダルで、金額はキーボードで打つ。
 *
 * 項目の並びと見た目はどちらも同じ（見た目は globals.css の「取引の入力フォーム」）。
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Button,
  SegmentedControl,
  Text,
  useComputedColorScheme,
} from '@mantine/core';
import { AppModal } from '@/components/ui/AppModal';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconTrash, IconX } from '@/components/icons';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { SwipeArea } from '@/components/ui/SwipeArea';
import { Transaction, TransactionKind } from '@/types';
import { resolveFlagsOnEdit } from '@/domain/transactionRules';
import { DEFAULT_MONTHLY_BUDGET } from '@/domain/budget';
import { calculateRemainingAfter } from '@/domain/monthOverview';
import { suggestPaymentMethod } from '@/domain/paymentSuggestion';
import { activeCategories } from '@/domain/categorySettings';
import { validateAmount, validateDescription } from '@/utils/validation';
import { notifySaved } from '@/contexts/writeResult';
import { appendDigits, formatAmount, parseAmountText } from './amountInput';
import { EntryDateRow } from './EntryDateRow';
import { useDeleteTransaction } from './useDeleteTransaction';

interface TransactionFormProps {
  opened: boolean;
  onClose: () => void;
  editingTransaction?: Transaction | null;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];

/** これより長いメモは左寄せにする（右寄せのまま折り返すと行頭がそろわない） */
const LONG_MEMO_LENGTH = 16;

/** 選択肢に今の値が無ければ末尾に足す（設定から消した名前でも、編集で今の値を失わないように） */
const withCurrent = (names: string[], current: string | undefined): string[] =>
  current && !names.includes(current) ? [...names, current] : names;

interface RowSelectProps {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

/** 「項目名 … 値」の1行。押すと OS の選択画面が開く */
const RowSelect = ({ label, value, options, onChange }: RowSelectProps) => {
  const id = useId();
  return (
    <div className="entry-row">
      <label className="entry-row-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        data-empty={value === '' || undefined}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">選択なし</option>
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </div>
  );
};

/** フォームの中身。開くたびに作り直されるので、初期値は useState の初期値だけで決まる */
const EntryForm = ({
  onClose,
  editing,
  isMobile,
}: {
  onClose: () => void;
  editing: Transaction | null;
  isMobile: boolean;
}) => {
  const { addTransaction, updateTransaction, transactions } = useTransactions();
  const { settings, expenseCategories, incomeCategories, paymentMethods, rules, getColor } = useSettings();
  const confirmDelete = useDeleteTransaction();
  const isDark = useComputedColorScheme('light', { getInitialValueInEffect: true }) === 'dark';

  // 改名前の名前で記録された取引は今の名前で開く（#97）
  const editingCategory = editing ? rules.categoryName(editing) : undefined;
  const editingSubcategory = (editing && rules.subcategoryName(editing)) || undefined;

  const [type, setType] = useState<TransactionKind>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? parseAmountText(String(editing.amount)) : '');
  const [category, setCategory] = useState(editingCategory ?? '');
  const [subcategory, setSubcategory] = useState(editingSubcategory ?? '');
  const [paymentMethod, setPaymentMethod] = useState(editing?.paymentMethod ?? '');
  // 自分で選んだ（または編集中の）支払方法は、カテゴリを変えても上書きしない
  const [paymentTouched, setPaymentTouched] = useState(Boolean(editing));
  const [date, setDate] = useState(() => editing?.date ?? new Date());
  // メモは React に値を持たせない。1文字ごとにフォーム全体を描き直すと、
  // 描画の遅い端末（PWA）で入力に追いつかず文字が重複することがあったため
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const [memoLong, setMemoLong] = useState((editing?.description?.length ?? 0) > LONG_MEMO_LENGTH);
  const [memoFocused, setMemoFocused] = useState(false);

  const [errors, setErrors] = useState<{ amount?: string; category?: string; memo?: string }>({});
  const [saving, setSaving] = useState(false);
  const amountId = useId();
  const memoId = useId();

  // 開いたときにメモの全文が見える高さにする
  const fitMemo = () => {
    const memo = memoRef.current;
    if (!memo) return;
    memo.style.height = 'auto';
    memo.style.height = `${memo.scrollHeight}px`;
  };
  useEffect(fitMemo, []);

  // アーカイブしたカテゴリは選択肢に出さない（#97）
  const categories = useMemo(
    () => activeCategories(type === 'expense' ? expenseCategories : incomeCategories),
    [type, expenseCategories, incomeCategories]
  );
  const categoryNames = withCurrent(
    categories.map((item) => item.name),
    editing?.type === type ? editingCategory : undefined
  );
  const subcategoryNames = withCurrent(
    (categories.find((item) => item.name === category)?.subcategories ?? []).map((item) => item.name),
    editingCategory === category ? editingSubcategory : undefined
  );
  const paymentNames = withCurrent(
    paymentMethods.map((method) => method.name),
    editing?.paymentMethod
  );

  const budget = settings?.monthlyBudget ?? DEFAULT_MONTHLY_BUDGET;

  /** 記録したあとの予算の残り。予算に関わらない取引では null */
  const remainingAfter = useMemo(() => {
    const flags = rules.deriveTransactionFlags(category, paymentMethod || undefined);
    const draft: Transaction = {
      id: 'draft',
      userId: '',
      createdAt: date,
      updatedAt: date,
      type,
      amount: Number(amount),
      category,
      subcategory: subcategory || undefined,
      date,
      ...flags,
    };
    return calculateRemainingAfter(
      editing ? transactions.filter((t) => t.id !== editing.id) : transactions,
      draft,
      budget,
      rules
    );
  }, [transactions, editing, type, amount, category, subcategory, paymentMethod, date, budget, rules]);

  const hint =
    remainingAfter === null || budget <= 0
      ? null
      : (editing ? '保存すると、' : amount ? '記録すると、' : '') +
        (remainingAfter < 0
          ? `今月は予算を ¥${(-remainingAfter).toLocaleString()} ${editing || amount ? '超えます' : '超えています'}`
          : `今月はあと ¥${remainingAfter.toLocaleString()}`);

  const changeAmount = (update: (current: string) => string) => {
    setAmount(update);
    setErrors((current) => ({ ...current, amount: undefined }));
  };

  const changeType = (next: TransactionKind) => {
    // 同じ種別のままなら、カテゴリが消えるだけの空振りになるので何もしない
    if (next === type) return;
    setType(next);
    setCategory('');
    setSubcategory('');
    // 収入に支払方法は無い
    if (next === 'income') setPaymentMethod('');
    setErrors({});
  };

  const changeCategory = (next: string) => {
    setCategory(next);
    if (next !== category) setSubcategory('');
    setErrors((current) => ({ ...current, category: undefined }));
    if (type === 'expense' && !paymentTouched) {
      setPaymentMethod(
        suggestPaymentMethod(transactions, next, paymentMethods.map((method) => method.name), rules)
      );
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const description = memoRef.current?.value.trim() ?? '';
    // 取引・定期取引・CSV で共通の基準（#117）。メモの上限は firestore.rules と同じ（#163）
    const nextErrors = {
      amount: validateAmount(amount) ?? undefined,
      category: category ? undefined : 'カテゴリを選択してください',
      memo: validateDescription(description) ?? undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.amount || nextErrors.category || nextErrors.memo) return;

    setSaving(true);
    try {
      // 編集ではメモを直しただけで集計が変わらないよう、既存の会計上の意味を保つ（#99）
      const flags = editing
        ? resolveFlagsOnEdit(editing, { category, paymentMethod }, rules)
        : rules.deriveTransactionFlags(category, paymentMethod || undefined);

      const data = {
        type,
        amount: Number(amount),
        category,
        date,
        ...flags,
        // 空文字は「その項目を消す」。新規作成では書かず、編集では Firestore から削除する（#98）
        subcategory,
        paymentMethod: type === 'income' ? '' : paymentMethod,
        description,
      };

      // オフラインでは端末に保存した時点で返ってくる（通信が戻ると送信される。#126）
      const result = editing ? await updateTransaction(editing.id, data) : await addTransaction(data);
      onClose();
      notifySaved(result, editing ? '取引を更新しました' : '取引を追加しました');
    } catch (error) {
      console.error('Error saving transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '取引の保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
      setSaving(false);
    }
  };

  const typeSwitch = (
    <SegmentedControl
      data={[
        { label: '支出', value: 'expense' },
        { label: '収入', value: 'income' },
      ]}
      value={type}
      onChange={(value) => changeType(value as TransactionKind)}
      aria-label="種別"
      radius={10}
      w={isMobile ? '100%' : 176}
      mx="auto"
      fullWidth
      styles={{ label: { height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center' } }}
    />
  );

  return (
    <form
      className="entry-form"
      data-desktop={!isMobile || undefined}
      onSubmit={handleSubmit}
      noValidate
    >
      {/* デスクトップの上端。モバイルでは親指の届くテンキーの周りに置く */}
      {!isMobile && (
        <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 44px', alignItems: 'center' }}>
          <ActionIcon variant="subtle" color="gray" size={44} c="var(--ink-1)" ml={-10} onClick={onClose} aria-label="閉じる">
            <IconX size={22} />
          </ActionIcon>
          {typeSwitch}
        </div>
      )}

      {/* 金額 */}
      <div className="entry-amount" onClick={() => document.getElementById(amountId)?.focus()}>
        <span aria-hidden style={{ fontSize: 34 }}>¥</span>
        <span className="entry-amount-field">
          <span aria-hidden>{formatAmount(amount) || '0'}</span>
          <input
            id={amountId}
            aria-label="金額"
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={`${amountId}-note`}
            value={formatAmount(amount)}
            onChange={(event) => {
              const next = parseAmountText(event.currentTarget.value);
              changeAmount(() => next);
            }}
            placeholder="0"
            // モバイルは画面の中のテンキーを使うので、OS のキーボードは出さない
            inputMode={isMobile ? 'none' : 'numeric'}
            autoComplete="off"
            data-autofocus
          />
        </span>
      </div>
      <Text
        id={`${amountId}-note`}
        ta="center"
        fz={13}
        mih={22}
        mb={10}
        className="tabular-nums"
        role={errors.amount ? 'alert' : undefined}
        style={{ color: errors.amount ? 'var(--expense)' : 'var(--ink-2)' }}
      >
        {errors.amount ?? hint}
      </Text>

      <div className="entry-form-scroll">
        {/* スマホでは左右スワイプでも支出／収入を切り替えられる（並び順と同じ向き） */}
        <SwipeArea
          enabled={isMobile}
          onPrevious={() => changeType('expense')}
          onNext={() => changeType('income')}
        >
          {errors.category && (
            <Text fz={13} mb={6} role="alert" style={{ color: 'var(--expense)' }}>{errors.category}</Text>
          )}
          <div className="category-grid" role="radiogroup" aria-label="カテゴリ">
            {categoryNames.map((name) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={name === category}
                className="category-chip"
                onClick={() => changeCategory(name)}
              >
                <span
                  aria-hidden
                  style={{ width: 8, height: 8, borderRadius: '50%', background: getColor(name, isDark), flexShrink: 0 }}
                />
                <span>{name}</span>
              </button>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--hairline)', marginTop: 12 }}>
            {subcategoryNames.length > 0 && (
              <RowSelect label="サブカテゴリ" value={subcategory} options={subcategoryNames} onChange={setSubcategory} />
            )}
            {type === 'expense' && (
              <RowSelect
                label="支払方法"
                value={paymentMethod}
                options={paymentNames}
                onChange={(next) => {
                  setPaymentMethod(next);
                  setPaymentTouched(true);
                }}
              />
            )}
            <EntryDateRow value={date} onChange={setDate} isMobile={isMobile} transactions={transactions} />
            <div className="entry-row">
              <label className="entry-row-label" htmlFor={memoId}>メモ</label>
              <textarea
                id={memoId}
                ref={memoRef}
                rows={1}
                defaultValue={editing?.description ?? ''}
                data-long={memoLong || undefined}
                placeholder="店の名前など"
                onInput={(event) => {
                  setMemoLong(event.currentTarget.value.length > LONG_MEMO_LENGTH);
                  fitMemo();
                }}
                onFocus={() => setMemoFocused(true)}
                onBlur={() => setMemoFocused(false)}
              />
            </div>
            {errors.memo && (
              <Text fz={13} mt={4} role="alert" style={{ color: 'var(--expense)' }}>
                {errors.memo}
              </Text>
            )}
            {editing && (
              <Button
                variant="subtle"
                color="red"
                fullWidth
                h={48}
                mt={4}
                leftSection={<IconTrash size={18} />}
                onClick={() => confirmDelete(editing.id, onClose)}
              >
                この取引を削除
              </Button>
            )}
          </div>
        </SwipeArea>
      </div>

      {/* メモを打っている間は OS のキーボードが出るので、テンキーは隠す */}
      {isMobile && !memoFocused && (
        // 押しても金額の欄からフォーカスを外さない
        <div onMouseDown={(event) => event.preventDefault()}>
          <div style={{ padding: '8px 0' }}>{typeSwitch}</div>
          <div className="keypad" role="group" aria-label="金額のテンキー">
          {KEYS.map((key) => (
            <button key={key} type="button" onClick={() => changeAmount((current) => appendDigits(current, key))}>
              {key}
            </button>
          ))}
          <button type="button" data-plain onClick={() => changeAmount((current) => current.slice(0, -1))}>
            消す
          </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexShrink: 0, marginTop: isMobile ? 10 : 16 }}>
        {isMobile && (
          <ActionIcon variant="default" w={52} h={52} radius={12} c="var(--ink-1)" onClick={onClose} aria-label="閉じる">
            <IconX size={22} />
          </ActionIcon>
        )}
        <Button
          type="submit"
          h={52}
          radius={12}
          fz={16}
          loading={saving}
          style={{ flex: 1, minWidth: 0 }}
          // メモから直接押したとき、フォーカスが外れてテンキーが戻る動きで押し損ねないように
          onMouseDown={(event) => event.preventDefault()}
        >
          {editing ? '変更を保存' : category ? `${category}に記録する` : '記録する'}
        </Button>
      </div>
    </form>
  );
};

export const TransactionForm: React.FC<TransactionFormProps> = ({ opened, onClose, editingTransaction }) => {
  const isMobile = useMediaQuery('(max-width: 768px)') ?? false;

  return (
    <AppModal
      opened={opened}
      onClose={onClose}
      withCloseButton={false}
      fullScreen={isMobile}
      size={460}
      radius={isMobile ? 0 : undefined}
      padding={0}
      centered={!isMobile}
      aria-label={editingTransaction ? '取引を編集' : '取引を追加'}
    >
      <EntryForm
        // 開いている取引が変わったら作り直す
        key={editingTransaction?.id ?? 'new'}
        onClose={onClose}
        editing={editingTransaction ?? null}
        isMobile={isMobile}
      />
    </AppModal>
  );
};
