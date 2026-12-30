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
import { Button, SegmentedControl, Text } from '@mantine/core';
import {
  AmountField,
  CategoryGrid,
  EntryFooter,
  EntryHeader,
  EntryModal,
  Keypad,
  RowSelect,
  withCurrent,
} from '@/components/entry/EntryParts';
import { parseAmountText } from '@/components/entry/amountInput';
import { useIsMobile } from '@/hooks/useIsMobile';
import { notifications } from '@mantine/notifications';
import { useAuth } from '@/contexts/AuthContext';
import { useTransactions } from '@/contexts/TransactionsContext';
import { useSettings } from '@/contexts/SettingsContext';
import { DeleteAction } from '@/components/ui/DeleteAction';
import { SwipeArea } from '@/components/ui/SwipeArea';
import { Transaction, TransactionKind } from '@/types';
import { resolveFlagsOnEdit } from '@/domain/transactionRules';
import { DEFAULT_MONTHLY_BUDGET } from '@/domain/budget';
import { calculateRemainingAfter } from '@/domain/monthOverview';
import { suggestPaymentMethod } from '@/domain/paymentSuggestion';
import { activeCategories } from '@/domain/categorySettings';
import { validateAmount, validateDescription } from '@/utils/validation';
import { notifySaved } from '@/contexts/writeResult';
import { formatYen } from '@/utils/money';
import { EntryDateRow } from './EntryDateRow';
import { clearEntryDraft, loadEntryDraft, saveEntryDraft } from './entryDraft';

interface TransactionFormProps {
  opened: boolean;
  onClose: () => void;
  editingTransaction?: Transaction | null;
  /** 追加のときの日付の初期値。省くと今日 */
  initialDate?: Date | null;
}

/** これより長いメモは左寄せにする（右寄せのまま折り返すと行頭がそろわない） */
const LONG_MEMO_LENGTH = 16;

/** フォームの中身。開くたびに作り直されるので、初期値は useState の初期値だけで決まる */
const EntryForm = ({
  onClose,
  editing,
  initialDate,
  isMobile,
  onReset,
}: {
  onClose: () => void;
  editing: Transaction | null;
  initialDate: Date | null;
  isMobile: boolean;
  /** 何も入っていない状態から作り直す */
  onReset: () => void;
}) => {
  const uid = useAuth().user?.uid ?? '';
  const { addTransaction, updateTransaction, deleteTransaction, createTransactionId, transactions } = useTransactions();
  const { settings, expenseCategories, incomeCategories, paymentMethods, rules } = useSettings();

  // 改名前の名前で記録された取引は今の名前で開く（#97）
  const editingCategory = editing ? rules.categoryName(editing) : undefined;
  const editingSubcategory = (editing && rules.subcategoryName(editing)) || undefined;
  const editingPayment = editing ? rules.paymentMethodName(editing) : undefined;

  // 途中で閉じた内容があれば、続きから始める
  const [draft] = useState(() => {
    const kept = editing ? null : loadEntryDraft(uid);
    if (!kept) return null;
    // 閉じているあいだに設定から消したカテゴリと支払方法は、選び直してもらう
    const names = activeCategories(kept.type === 'expense' ? expenseCategories : incomeCategories).map((c) => c.name);
    const paymentKept = paymentMethods.some((method) => method.name === kept.paymentMethod);
    return {
      ...kept,
      ...(names.includes(kept.category) ? null : { category: '', subcategory: '' }),
      ...(paymentKept ? null : { paymentMethod: '', paymentTouched: false }),
    };
  });

  const [type, setType] = useState<TransactionKind>(editing?.type ?? draft?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? parseAmountText(String(editing.amount)) : draft?.amount ?? '');
  const [category, setCategory] = useState(editingCategory ?? draft?.category ?? '');
  const [subcategory, setSubcategory] = useState(editingSubcategory ?? draft?.subcategory ?? '');
  const [paymentMethod, setPaymentMethod] = useState(editingPayment ?? draft?.paymentMethod ?? '');
  // 自分で選んだ（または編集中の）支払方法は、カテゴリを変えても上書きしない
  const [paymentTouched, setPaymentTouched] = useState(Boolean(editing) || Boolean(draft?.paymentTouched));
  const [date, setDate] = useState(() => editing?.date ?? initialDate ?? draft?.date ?? new Date());
  // メモは React に値を持たせない。1文字ごとにフォーム全体を描き直すと、
  // 描画の遅い端末（PWA）で入力に追いつかず文字が重複することがあったため
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const initialMemo = editing?.description ?? draft?.description ?? '';
  const [memoLong, setMemoLong] = useState(initialMemo.length > LONG_MEMO_LENGTH);
  const [memoFocused, setMemoFocused] = useState(false);

  const [errors, setErrors] = useState<{ amount?: string; memo?: string }>({});
  const [saving, setSaving] = useState(false);
  const memoId = useId();

  // 開いたときにメモの全文が見える高さにする
  const fitMemo = () => {
    const memo = memoRef.current;
    if (!memo) return;
    memo.style.height = 'auto';
    memo.style.height = `${memo.scrollHeight}px`;
  };
  useEffect(fitMemo, []);

  // 閉じ方（ボタン・Esc・外側を押す）によらず残るよう、変わるたびに覚えておく
  const keepDraft = (description = memoRef.current?.value ?? '') => {
    // 保存中に触っても、記録し終わった内容を残さない
    if (editing || saving) return;
    saveEntryDraft(uid, {
      type,
      amount,
      category,
      subcategory,
      paymentMethod,
      paymentTouched,
      date,
      description,
    });
  };
  const latestKeepDraft = useRef(keepDraft);
  useEffect(() => {
    latestKeepDraft.current = keepDraft;
  });
  useEffect(() => {
    latestKeepDraft.current();
  }, [type, amount, category, subcategory, paymentMethod, paymentTouched, date]);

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
    editingPayment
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
          ? `今月は予算を ${formatYen(-remainingAfter)} ${editing || amount ? '超えます' : '超えています'}`
          : `今月はあと ${formatYen(remainingAfter)}`);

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
    if (type === 'expense' && !paymentTouched) {
      setPaymentMethod(
        suggestPaymentMethod(transactions, next, paymentMethods.map((method) => method.name), rules)
      );
    }
  };

  /** 記録した直後の「取り消す」 */
  const undoAdding = async (id: string) => {
    try {
      notifySaved(await deleteTransaction(id), '取引を取り消しました');
    } catch (error) {
      console.error('Error undoing transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '取り消せませんでした。履歴から削除してください。',
        color: 'red',
      });
    }
  };

  // 保存できるようになるまで、保存のボタンに次にすることを出す
  const nextStep = !amount ? '金額を入れる' : !category ? 'カテゴリを選ぶ' : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || nextStep) return;

    const description = memoRef.current?.value.trim() ?? '';
    // 取引・定期取引・CSV で共通の基準（#117）。メモの上限は firestore.rules と同じ（#163）
    const nextErrors = {
      amount: validateAmount(amount) ?? undefined,
      memo: validateDescription(description) ?? undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.amount || nextErrors.memo) return;

    setSaving(true);
    // 保存を待つあいだに閉じて開き直しても、同じ内容を2回記録しないように、先に忘れる
    if (!editing) clearEntryDraft();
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
      if (editing) {
        const result = await updateTransaction(editing.id, data);
        onClose();
        notifySaved(result, '取引を更新しました');
      } else {
        const id = createTransactionId();
        const result = await addTransaction(data, { id });
        onClose();
        notifySaved(result, '取引を追加しました', () => undoAdding(id));
      }
    } catch (error) {
      console.error('Error saving transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '取引の保存に失敗しました。もう一度お試しください。',
        color: 'red',
      });
      keepDraft(description);
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const result = await deleteTransaction(id);
      onClose();
      notifySaved(result, '取引を削除しました');
    } catch (error) {
      console.error('Error deleting transaction:', error);
      notifications.show({
        title: 'エラー',
        message: '削除に失敗しました。もう一度お試しください。',
        color: 'red',
      });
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
      w={isMobile ? '100%' : 176}
      mx="auto"
      fullWidth
      radius="xl"
      className="entry-type"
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
      {!isMobile && <EntryHeader onClose={onClose}>{typeSwitch}</EntryHeader>}

      <AmountField value={amount} onChange={changeAmount} isMobile={isMobile} error={errors.amount} hint={hint} />

      <div className="entry-form-scroll">
        {draft && (
          <div className="entry-draft">
            <span>前に閉じた内容の続き</span>
            <Button
              variant="subtle"
              h={44}
              px={8}
              onClick={() => {
                clearEntryDraft();
                onReset();
              }}
            >
              消して新しく入れる
            </Button>
          </div>
        )}
        {/* スマホでは左右スワイプでも支出／収入を切り替えられる（並び順と同じ向き） */}
        <SwipeArea
          enabled={isMobile}
          onPrevious={() => changeType('expense')}
          onNext={() => changeType('income')}
        >
          <CategoryGrid names={categoryNames} value={category} onChange={changeCategory} />

          <div className="entry-face">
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
                defaultValue={initialMemo}
                data-long={memoLong || undefined}
                placeholder="店の名前など"
                onInput={(event) => {
                  setMemoLong(event.currentTarget.value.length > LONG_MEMO_LENGTH);
                  fitMemo();
                  keepDraft();
                }}
                onFocus={() => setMemoFocused(true)}
                onBlur={() => setMemoFocused(false)}
              />
            </div>
            {errors.memo && (
              <Text fz={13} py={8} role="alert" style={{ color: 'var(--expense)' }}>
                {errors.memo}
              </Text>
            )}
          </div>
          {editing && (
            <DeleteAction
              label="この取引を削除"
              question="削除すると元に戻せません。"
              onConfirm={() => handleDelete(editing.id)}
            />
          )}
        </SwipeArea>
      </div>

      {/* メモを打っている間は OS のキーボードが出るので、テンキーは隠す */}
      {isMobile && !memoFocused && (
        // 押しても金額の欄からフォーカスを外さない
        <div onMouseDown={(event) => event.preventDefault()}>
          <div style={{ padding: '8px 0' }}>{typeSwitch}</div>
          <Keypad onChange={changeAmount} />
        </div>
      )}

      <EntryFooter
        label={nextStep ?? (editing ? '変更を保存' : `${category}に記録する`)}
        disabled={nextStep !== null}
        saving={saving}
        isMobile={isMobile}
        onClose={onClose}
      />
    </form>
  );
};

export const TransactionForm: React.FC<TransactionFormProps> = ({
  opened,
  onClose,
  editingTransaction,
  initialDate = null,
}) => {
  const isMobile = useIsMobile();
  const [resetCount, setResetCount] = useState(0);

  return (
    <EntryModal
      opened={opened}
      onClose={onClose}
      isMobile={isMobile}
      label={editingTransaction ? '取引を編集' : '取引を追加'}
    >
      <EntryForm
        // 開いている取引が変わったとき、途中の内容を消したときに作り直す
        key={editingTransaction?.id ?? `new-${resetCount}`}
        onClose={onClose}
        editing={editingTransaction ?? null}
        initialDate={initialDate}
        isMobile={isMobile}
        onReset={() => setResetCount((count) => count + 1)}
      />
    </EntryModal>
  );
};
