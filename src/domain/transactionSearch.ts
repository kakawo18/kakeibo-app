/**
 * 取引の検索（全期間）
 *
 * 履歴タブの検索欄と、Claude 連携の search_transactions で同じ一致の規則を使う。
 * 比較は全角と半角・英字の大文字と小文字をそろえてから行う（「ｽﾀﾊﾞ」でも「スタバ」が引ける）。
 */
import { Transaction } from '@/types';
import { TransactionRules } from './transactionRules';

/** 部分一致の比較用。全角と半角・英字の大文字と小文字をそろえる */
export const normalizeForSearch = (value: string): string => value.normalize('NFKC').toLowerCase();

/**
 * メモ・カテゴリ・サブカテゴリ・支払方法のどれかに、正規化済みのキーワードを含むか。
 * カテゴリは今の名前と、改名前の名前（取引に記録された名前）の両方で引ける（#97）
 */
export const matchesSearchText = (
  t: Transaction,
  normalizedKeyword: string,
  rules: TransactionRules
): boolean =>
  [
    t.description,
    rules.categoryName(t),
    rules.subcategoryName(t),
    t.category,
    t.subcategory,
    t.paymentMethod,
  ]
    .filter((value): value is string => Boolean(value))
    .some((value) => normalizeForSearch(value).includes(normalizedKeyword));

/** 「1,300」「¥1300」「1300円」のような金額の入力なら数値を返す */
const parseAmountQuery = (normalizedQuery: string): number | null => {
  const match = /^[¥￥]?([\d,]+)円?$/.exec(normalizedQuery);
  if (!match) return null;
  const amount = Number(match[1].replace(/,/g, ''));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
};

/**
 * 検索語に一致する取引を新しい順に返す。
 * 空白で区切った語はすべてを含むもの（AND）。金額だけの語は金額が等しい取引にも一致する
 */
export const searchTransactions = (
  transactions: Transaction[],
  query: string,
  rules: TransactionRules
): Transaction[] => {
  const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  return transactions
    .filter((t) =>
      terms.every((term) => {
        if (matchesSearchText(t, term, rules)) return true;
        const amount = parseAmountQuery(term);
        return amount !== null && t.amount === amount;
      })
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime());
};
