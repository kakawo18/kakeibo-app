import { describe, expect, it } from 'vitest';
import { testRules as rules, testSettings, tx } from '@/test/fixtures';
import { createTransactionRules } from '@/domain/transactionRules';
import { findMatchRanges, normalizeForSearch, parseSearchQuery, searchTransactions } from '@/domain/transactionSearch';

const lunch = tx('2025-04-10', 'expense', 1_300, '食費', { subcategory: '外食', description: 'スタバ 渋谷', paymentMethod: '楽天カード' });
const rent = tx('2026-01-27', 'expense', 80_000, '固定費', { subcategory: '家賃' });
const coffee = tx('2026-03-02', 'expense', 450, '食費', { description: 'スターバックス', paymentMethod: '現金' });
const salary = tx('2026-03-25', 'income', 300_000, '給与', { subcategory: '給料' });
const all = [lunch, rent, coffee, salary];

const ids = (result: ReturnType<typeof searchTransactions>) => result.map((t) => t.id);

describe('searchTransactions', () => {
  it('年をまたいで探し、新しい順に返す', () => {
    expect(ids(searchTransactions(all, '食費', rules))).toEqual([coffee.id, lunch.id]);
  });

  it('メモ・サブカテゴリ・支払方法でも引ける', () => {
    expect(ids(searchTransactions(all, 'スタバ', rules))).toEqual([lunch.id]);
    expect(ids(searchTransactions(all, '家賃', rules))).toEqual([rent.id]);
    expect(ids(searchTransactions(all, '楽天', rules))).toEqual([lunch.id]);
  });

  it('全角と半角、英字の大文字と小文字を区別しない', () => {
    const latin = tx('2026-02-01', 'expense', 990, '食費', { description: 'Amazon' });
    expect(ids(searchTransactions([lunch, latin], 'ｽﾀﾊﾞ', rules))).toEqual([lunch.id]);
    expect(ids(searchTransactions([lunch, latin], 'ＡＭＡＺＯＮ', rules))).toEqual([latin.id]);
  });

  it('空白で区切った語はすべてを含むもの（AND）', () => {
    expect(ids(searchTransactions(all, 'スタ 現金', rules))).toEqual([coffee.id]);
  });

  it('金額だけの語は、金額が等しい取引にも一致する（カンマ・円・¥ 付きでも）', () => {
    for (const query of ['1300', '1,300', '¥1,300', '1300円', '１３００']) {
      expect(ids(searchTransactions(all, query, rules))).toEqual([lunch.id]);
    }
    // 金額と言葉を組み合わせる
    expect(ids(searchTransactions(all, '450 食費', rules))).toEqual([coffee.id]);
  });

  it('改名前の名前で記録された取引も、今の名前で引ける（#97）', () => {
    const renamedRules = createTransactionRules({
      ...testSettings,
      categories: testSettings.categories.map((c) => (c.name === '食費' ? { ...c, aliases: ['食料品'] } : c)),
    });
    const old = tx('2024-05-01', 'expense', 2_000, '食料品');
    expect(ids(searchTransactions([old], '食費', renamedRules))).toEqual([old.id]);
    expect(ids(searchTransactions([old], '食料品', renamedRules))).toEqual([old.id]);
  });

  it('ひらがなとカタカナを区別しない', () => {
    const ramen = tx('2026-05-01', 'expense', 900, '食費', { description: '豚骨ラーメン' });
    const udon = tx('2026-05-02', 'expense', 500, '食費', { description: 'はなまるうどん' });
    expect(ids(searchTransactions([ramen, udon], 'らーめん', rules))).toEqual([ramen.id]);
    expect(ids(searchTransactions([ramen, udon], 'ウドン', rules))).toEqual([udon.id]);
  });

  it('空白・中黒・長音やハイフンの書き分けを区別しない', () => {
    const earphones = tx('2026-05-03', 'expense', 15_000, '趣味', { description: 'Air Pods Pro3' });
    const conbini = tx('2026-05-04', 'expense', 300, '食費', { description: 'セブン・イレブン' });
    const tshirt = tx('2026-05-05', 'expense', 2_000, '趣味', { description: 'Tシャツ‐黒' });
    expect(ids(searchTransactions([earphones, conbini, tshirt], 'airpods', rules))).toEqual([earphones.id]);
    expect(ids(searchTransactions([earphones, conbini, tshirt], 'セブンイレブン', rules))).toEqual([conbini.id]);
    expect(ids(searchTransactions([earphones, conbini, tshirt], 'tシャツ-黒', rules))).toEqual([tshirt.id]);
    expect(normalizeForSearch('ｾﾌﾞﾝ－イレブン')).toBe(normalizeForSearch('せぶんーいれぶん'));
  });

  it('数字だけの語は金額だけで探し、メモの中の数字には一致させない', () => {
    const trip = tx('2026-05-06', 'expense', 48_000, '旅行', { description: '旅行 ロッカー300、ラーメン780' });
    const coin = tx('2026-05-07', 'expense', 300, '食費', { description: 'ガチャ' });
    expect(ids(searchTransactions([trip, coin], '300', rules))).toEqual([coin.id]);
    // 数字を含む言葉はメモで探す
    expect(ids(searchTransactions([trip, coin], 'ロッカー300', rules))).toEqual([trip.id]);
    expect(parseSearchQuery('¥1,300 らーめん')).toEqual({ textTerms: ['らーめん'], amounts: [1_300] });
  });

  it('空白だけの検索語は何も返さない', () => {
    expect(searchTransactions(all, '  　', rules)).toEqual([]);
  });
});

describe('findMatchRanges', () => {
  const terms = (query: string) => parseSearchQuery(query).textTerms;

  it('表記が違っても、元の文字列での一致した範囲を返す', () => {
    const text = '旅行 新幹線、ラーメン780、そば';
    const [range] = findMatchRanges(text, terms('らーめん'));
    expect(text.slice(...range)).toBe('ラーメン');
  });

  it('無視した空白をまたいで一致した範囲も返し、重なりはまとめる', () => {
    const text = 'Air Pods Pro3';
    expect(findMatchRanges(text, terms('airpods'))).toEqual([[0, 8]]);
    expect(findMatchRanges(text, terms('air pods'))).toEqual([[0, 3], [4, 8]]);
    expect(findMatchRanges('ラーメン', terms('ラー ーメン'))).toEqual([[0, 4]]);
  });

  it('一致が無ければ空', () => {
    expect(findMatchRanges('うどん', terms('そば'))).toEqual([]);
  });
});
