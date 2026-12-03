import { describe, expect, it } from 'vitest';
import { testRules as rules, testSettings, tx } from '@/test/fixtures';
import { createTransactionRules } from '@/domain/transactionRules';
import { searchTransactions } from '@/domain/transactionSearch';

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

  it('空白だけの検索語は何も返さない', () => {
    expect(searchTransactions(all, '  　', rules)).toEqual([]);
  });
});
