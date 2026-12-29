/**
 * 記録の途中で閉じた取引の内容
 *
 * アプリを開いているあいだだけ覚えておき、次に「追加」を開いたときに続きから入れられるようにする。
 * 家計の内容を端末に残さないよう、localStorage などには書かない。
 * 追加の画面は複数の場所にある（共通の「追加」と履歴のカレンダー）ので、コンポーネントの外に1つだけ持つ。
 */
import { TransactionKind } from '@/types';

export interface EntryDraft {
  type: TransactionKind;
  amount: string;
  category: string;
  subcategory: string;
  paymentMethod: string;
  /** 支払方法を自分で選んだか */
  paymentTouched: boolean;
  date: Date;
  description: string;
}

let stored: { uid: string; draft: EntryDraft } | null = null;

/** 金額・カテゴリ・メモのどれも無ければ、続きから入れるものが無いので覚えない */
export const saveEntryDraft = (uid: string, draft: EntryDraft): void => {
  stored = draft.amount || draft.category || draft.description.trim() ? { uid, draft } : null;
};

/** 別のアカウントの内容は返さない */
export const loadEntryDraft = (uid: string): EntryDraft | null => (stored?.uid === uid ? stored.draft : null);

export const clearEntryDraft = (): void => {
  stored = null;
};
