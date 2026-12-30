import { describe, expect, it } from 'vitest';
import { testSettings, tx } from '@/test/fixtures';
import { RecurringTransaction, UserSettings } from '@/types';
import {
  BackupParseError,
  backupFileName,
  buildBackup,
  parseBackup,
  planRestore,
} from '@/data/backup';

const settings: UserSettings = {
  ...testSettings,
  categories: testSettings.categories.map((c) =>
    c.name === '食費' ? { ...c, aliases: ['食料品'] } : c
  ),
  paymentMethods: testSettings.paymentMethods.map((m) =>
    m.name === '楽天カード' ? { ...m, aliases: ['旧カード'] } : m
  ),
  chartPreferences: { categoryTrendCategories: ['食費'] },
  grossEstimate: { birthYear: 1990, actualGrossByYear: { '2025': 4_700_000 } },
};

const rent: RecurringTransaction = {
  id: 'rec-rent',
  userId: 'test-user',
  name: '家賃',
  amount: 80_000,
  category: '固定費',
  subcategory: '家賃',
  dayOfMonth: 27,
  isEnabled: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const lunch = tx('2026-03-02', 'expense', 1_300, '食費', { description: 'スタバ', paymentMethod: '楽天カード' });
const rentPaid = tx('2026-03-27', 'expense', 80_000, '固定費', {
  subcategory: '家賃',
  recurringTransactionId: 'rec-rent',
  recurringMonth: '2026-03',
});
const salary = tx('2026-03-25', 'income', 300_000, '給与');
const oldCard = tx('2025-01-10', 'expense', 5_000, '食費', {
  transactionType: 'card_withdrawal',
  affectsExpense: false,
});
const all = [lunch, rentPaid, salary, oldCard];

const roundTrip = () =>
  parseBackup(JSON.stringify(buildBackup(settings, [rent], all, new Date('2026-12-04T10:00:00Z'))));

describe('buildBackup → parseBackup', () => {
  it('設定・定期取引・取引がそのまま戻る', () => {
    const backup = roundTrip();
    expect(backup.exportedAt.toISOString()).toBe('2026-12-04T10:00:00.000Z');
    expect(backup.settings).toEqual({
      monthlyBudget: settings.monthlyBudget,
      categories: settings.categories,
      paymentMethods: settings.paymentMethods,
      chartPreferences: { categoryTrendCategories: ['食費'] },
      grossEstimate: { birthYear: 1990, actualGrossByYear: { '2025': 4_700_000 } },
    });
    expect(backup.recurringTransactions).toEqual([
      { id: 'rec-rent', name: '家賃', amount: 80_000, category: '固定費', subcategory: '家賃', dayOfMonth: 27, isEnabled: true },
    ]);
    // 古い順に並ぶ。日時・定期取引とのつながり・過去の集計フラグも残る
    expect(backup.transactions.map((t) => t.amount)).toEqual([5_000, 1_300, 300_000, 80_000]);
    expect(backup.transactions[0]).toMatchObject({ transactionType: 'card_withdrawal', affectsExpense: false });
    expect(backup.transactions[3]).toMatchObject({
      date: rentPaid.date,
      subcategory: '家賃',
      recurringTransactionId: 'rec-rent',
      recurringMonth: '2026-03',
    });
    expect(backup.transactions[1]).toMatchObject({ description: 'スタバ', paymentMethod: '楽天カード' });
  });

  it('グラフの表示設定が無ければ、今の選択を変えない', () => {
    const { chartPreferences: _omit, ...withoutPreferences } = settings;
    void _omit;
    const backup = parseBackup(JSON.stringify(buildBackup(withoutPreferences, [], [])));
    expect(backup.settings).not.toHaveProperty('chartPreferences');
  });

  it('ファイル名は書き出した日付', () => {
    expect(backupFileName(new Date(2026, 11, 4, 9))).toBe('kakeibo-backup-2026-12-04.json');
  });
});

describe('parseBackup の検証', () => {
  const valid = () => buildBackup(settings, [rent], all) as unknown as Record<string, unknown>;
  const errorOf = (text: string) => {
    try {
      parseBackup(text);
    } catch (error) {
      return error instanceof BackupParseError ? error.message : `unexpected: ${String(error)}`;
    }
    return null;
  };

  it('JSON でないファイル・別の形式・未対応の版を断る', () => {
    expect(errorOf('日付,種別')).toBe('JSON として読めないファイルです');
    expect(errorOf('{"format":"other"}')).toBe('この家計簿のバックアップファイルではありません');
    expect(errorOf(JSON.stringify({ ...valid(), version: 2 }))).toMatch('対応していない版');
  });

  it('保存できない値（ルールで弾かれる値）を含む取引を断り、何件目かを示す', () => {
    const transactions = (valid().transactions as Record<string, unknown>[]).map((t, i) =>
      i === 1 ? { ...t, amount: -5 } : t
    );
    expect(errorOf(JSON.stringify({ ...valid(), transactions }))).toBe('2件目の取引の金額が不正です');
    const longMemo = [{ ...(valid().transactions as object[])[0], description: 'あ'.repeat(201) }];
    expect(errorOf(JSON.stringify({ ...valid(), transactions: longMemo }))).toBe('1件目の取引のメモが不正です');
  });

  it('額面推定の設定の不正な値を断る', () => {
    const bad = { ...(valid().settings as object), grossEstimate: { actualGrossByYear: { '25': 1 } } };
    expect(errorOf(JSON.stringify({ ...valid(), settings: bad }))).toBe('源泉徴収票の支払金額が不正です');
  });

  it('定期取引の ID はドキュメント ID に使える文字だけ', () => {
    const recurringTransactions = [{ ...(valid().recurringTransactions as object[])[0], id: '../x' }];
    expect(errorOf(JSON.stringify({ ...valid(), recurringTransactions }))).toBe('定期取引が不正です');
  });
});

describe('planRestore', () => {
  it('空のアカウントには全部を戻す', () => {
    const plan = planRestore(roundTrip(), { recurringTransactions: [], transactions: [] });
    expect(plan.recurringToRestore.map((r) => r.id)).toEqual(['rec-rent']);
    expect(plan.transactionsToAdd).toHaveLength(4);
    expect(plan).toMatchObject({ recurringSkipped: 0, transactionsSkipped: 0 });
  });

  it('同じアカウントに戻しても重複しない（今ある取引・定期取引は飛ばす）', () => {
    const plan = planRestore(roundTrip(), { recurringTransactions: [rent], transactions: all });
    expect(plan.recurringToRestore).toEqual([]);
    expect(plan.transactionsToAdd).toEqual([]);
    expect(plan).toMatchObject({ recurringSkipped: 1, transactionsSkipped: 4 });
  });

  it('消えた取引だけを戻す。同じ内容の取引が複数あれば、足りない件数だけ足す', () => {
    const coffee1 = tx('2026-04-01', 'expense', 450, '食費', { description: 'コーヒー' });
    const coffee2 = tx('2026-04-01', 'expense', 450, '食費', { description: 'コーヒー' });
    const backup = parseBackup(JSON.stringify(buildBackup(settings, [], [...all, coffee1, coffee2])));
    // 2杯のうち1件と、給与が消えた
    const plan = planRestore(backup, {
      recurringTransactions: [],
      transactions: [lunch, rentPaid, oldCard, coffee1],
    });
    expect(plan.transactionsToAdd.map((t) => t.amount).sort((a, b) => a - b)).toEqual([450, 300_000]);
    expect(plan.transactionsSkipped).toBe(4);
  });

  it('同じ日なら時刻が違っても同じ取引とみなす', () => {
    const backup = parseBackup(JSON.stringify(buildBackup(settings, [], [lunch])));
    const sameDayLater = { ...lunch, date: new Date(2026, 2, 2, 21, 30) };
    expect(planRestore(backup, { recurringTransactions: [], transactions: [sameDayLater] }).transactionsToAdd).toEqual([]);
  });
});
