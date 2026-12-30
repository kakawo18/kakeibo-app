/**
 * 取引の検索（全期間）
 *
 * 履歴タブの検索欄と、Claude 連携の search_transactions で同じ一致の規則を使う。
 * 比較の前に表記の揺れをそろえる（normalizeForSearch）:
 * - 全角と半角、英字の大文字と小文字（「ｽﾀﾊﾞ」「ＡＭＡＺＯＮ」）
 * - ひらがなとカタカナ（「らーめん」で「ラーメン」が引ける）
 * - 長音・ハイフンの書き分け（ー / - / ‐ / − など）
 * - 空白と中黒（「airpods」で「Air Pods」、「セブンイレブン」で「セブン・イレブン」）
 */
import { Transaction } from '@/types';
import { TransactionRules } from './transactionRules';

/** カタカナ（ァ〜ヶ）をひらがなに寄せる差 */
const KATAKANA_TO_HIRAGANA = 0x60;
/** 長音やハイフンとして書かれうる文字（NFKC の後に残るもの） */
const DASH_LIKE = /[‐‑‒–—―−\-ｰ]/g;
/** 比較では無視する文字（空白・中黒・句読点の一部） */
const IGNORED = /[\s・･、,。.／/]/g;

const foldKana = (value: string): string =>
  value.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - KATAKANA_TO_HIRAGANA));

/** 比較用に表記の揺れをそろえる */
export const normalizeForSearch = (value: string): string =>
  foldKana(value.normalize('NFKC').toLowerCase())
    .replace(DASH_LIKE, 'ー')
    .replace(IGNORED, '');

/** 取引の中で、文字で探す対象（表示中の名前と、記録された名前の両方） */
const searchableTexts = (t: Transaction, rules: TransactionRules): string[] =>
  [
    t.description,
    rules.categoryName(t),
    rules.subcategoryName(t),
    t.category,
    t.subcategory,
    rules.paymentMethodName(t),
    t.paymentMethod,
  ].filter((value): value is string => Boolean(value));

/**
 * メモ・カテゴリ・サブカテゴリ・支払方法のどれかに、正規化済みのキーワードを含むか。
 * カテゴリと支払方法は、今の名前と、改名前の名前（取引に記録された名前）の両方で引ける（#97）
 */
export const matchesSearchText = (
  t: Transaction,
  normalizedKeyword: string,
  rules: TransactionRules
): boolean =>
  normalizedKeyword === '' ||
  searchableTexts(t, rules).some((value) => normalizeForSearch(value).includes(normalizedKeyword));

/** 「1,300」「¥1300」「1300円」のような金額の入力なら数値を返す */
const parseAmountQuery = (rawTerm: string): number | null => {
  const match = /^[¥￥]?(\d{1,3}(?:,\d{3})+|\d+)円?$/.exec(rawTerm.normalize('NFKC'));
  if (!match) return null;
  const amount = Number(match[1].replace(/,/g, ''));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
};

export interface SearchQuery {
  /** 文字で探す語（正規化済み）。すべてを含むもの（AND） */
  textTerms: string[];
  /** 金額で探す語。すべてに等しいもの（AND。ふつうは1つ） */
  amounts: number[];
}

/**
 * 検索欄の入力を語に分ける。空白で区切り、数字だけの語（カンマ・円・¥ 付きも）は金額として扱う。
 * 金額はメモの文字には一致させない（旅行の内訳メモ「ロッカー300」が「300」で引けてしまうため）
 */
export const parseSearchQuery = (query: string): SearchQuery => {
  const rawTerms = query.normalize('NFKC').split(/\s+/).filter(Boolean);
  const textTerms: string[] = [];
  const amounts: number[] = [];
  rawTerms.forEach((term) => {
    const amount = parseAmountQuery(term);
    if (amount !== null) {
      amounts.push(amount);
      return;
    }
    const normalized = normalizeForSearch(term);
    if (normalized) textTerms.push(normalized);
  });
  return { textTerms, amounts };
};

/** 検索語に一致する取引を新しい順に返す。語はすべてを満たすもの（AND） */
export const searchTransactions = (
  transactions: Transaction[],
  query: string,
  rules: TransactionRules
): Transaction[] => {
  const { textTerms, amounts } = parseSearchQuery(query);
  if (textTerms.length === 0 && amounts.length === 0) return [];

  return transactions
    .filter(
      (t) =>
        amounts.every((amount) => t.amount === amount) &&
        textTerms.every((term) => matchesSearchText(t, term, rules))
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime());
};

/**
 * 文字列の中で検索語に一致した範囲（元の文字列での位置 [start, end)）を返す。重なりはまとめる。
 * 一覧で、なぜ一致したかを示す強調に使う。一文字ずつ正規化して元の位置に戻すので、
 * 半角の濁点のように前後の文字と合わさる表記では、強調が出ないことがある（一致の判定には影響しない）
 */
export const findMatchRanges = (text: string, normalizedTerms: string[]): Array<[number, number]> => {
  const terms = normalizedTerms.filter(Boolean);
  if (terms.length === 0 || !text) return [];

  // 正規化後の1文字ごとに、元の文字列での [開始, 終了) を持つ
  let folded = '';
  const origins: Array<[number, number]> = [];
  let offset = 0;
  for (const ch of Array.from(text)) {
    const normalized = normalizeForSearch(ch);
    for (const c of Array.from(normalized)) {
      folded += c;
      // サロゲートペアは1文字として数えないので、UTF-16 の長さで足す
      for (let k = 0; k < c.length; k++) origins.push([offset, offset + ch.length]);
    }
    offset += ch.length;
  }

  const ranges: Array<[number, number]> = [];
  terms.forEach((term) => {
    let from = folded.indexOf(term);
    while (from !== -1) {
      const to = from + term.length - 1;
      ranges.push([origins[from][0], origins[to][1]]);
      from = folded.indexOf(term, from + term.length);
    }
  });

  ranges.sort((a, b) => a[0] - b[0]);
  return ranges.reduce<Array<[number, number]>>((merged, range) => {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
    return merged;
  }, []);
};
