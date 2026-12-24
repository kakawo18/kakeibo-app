import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testSettings, tx } from '@/test/fixtures';

const createStorage = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

const FROM = new Date(2025, 11, 1);

describe('起動の控え', () => {
  let storage: ReturnType<typeof createStorage>;
  let snapshot: typeof import('@/data/startupSnapshot');

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    storage = createStorage();
    snapshot = await import('@/data/startupSnapshot');
  });
  afterEach(() => vi.useRealTimers());

  it('取引を、日時も含めて元のまま読み戻す', () => {
    const list = [
      tx('2026-12-21', 'expense', 1751, '食費', { description: 'パン屋', paymentMethod: '楽天カード' }),
      tx('2026-12-10', 'income', 420000, '給与'),
    ];
    snapshot.saveStartupSnapshot('transactions', 'u1', list, storage);
    expect(storage.items.size).toBe(0); // 落ち着くまで書かない
    vi.runAllTimers();
    const read = snapshot.readTransactionsSnapshot('u1', FROM, storage);
    expect(read).toHaveLength(2);
    list.forEach((item, i) => expect(read![i]).toMatchObject(JSON.parse(JSON.stringify({ ...item, date: undefined, createdAt: undefined, updatedAt: undefined }))));
    expect(read!.map((t) => t.date)).toEqual(list.map((t) => t.date));
  });

  it('月が変わって直近の範囲から外れた取引は出さない（過去の購読と重なるため）', () => {
    snapshot.saveStartupSnapshot('transactions', 'u1', [tx('2026-01-05', 'expense', 1, '食費'), tx('2025-11-30', 'expense', 2, '食費')], storage);
    vi.runAllTimers();
    expect(snapshot.readTransactionsSnapshot('u1', FROM, storage)!.map((t) => t.amount)).toEqual([1]);
  });

  it('続けて届いたら最後の内容だけを書く', () => {
    snapshot.saveStartupSnapshot('transactions', 'u1', [tx('2026-12-01', 'expense', 1, '食費')], storage);
    snapshot.saveStartupSnapshot('transactions', 'u1', [tx('2026-12-01', 'expense', 2, '食費')], storage);
    vi.runAllTimers();
    expect(snapshot.readTransactionsSnapshot('u1', FROM, storage)!.map((t) => t.amount)).toEqual([2]);
  });

  it('別のユーザーの控えは使わずに捨てる', () => {
    snapshot.saveStartupSnapshot('transactions', 'u1', [tx('2026-12-01', 'expense', 1, '食費')], storage);
    vi.runAllTimers();
    expect(snapshot.readTransactionsSnapshot('u2', FROM, storage)).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it.each([
    ['JSON でない', '{'],
    ['形の版が違う', JSON.stringify({ version: 0, uid: 'u1', data: [] })],
    ['必須の項目が欠けている', JSON.stringify({ version: 1, uid: 'u1', data: [{ id: 'a', date: '2026-12-01', createdAt: 0, updatedAt: 0 }] })],
    ['日時が読めない', JSON.stringify({ version: 1, uid: 'u1', data: [{ id: 'a', type: 'expense', amount: 1, category: '食費', date: 'x', createdAt: 0, updatedAt: 0 }] })],
  ])('壊れた控えは使わずに捨てる: %s', (_, raw) => {
    storage.items.set('kakeibo-startup:transactions', raw);
    expect(snapshot.readTransactionsSnapshot('u1', FROM, storage)).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it('設定と定期取引も読み戻す', () => {
    const recurring = {
      id: 'r1', userId: 'u1', name: '家賃', amount: 72000, category: '固定費', dayOfMonth: 2, isEnabled: true,
      createdAt: new Date(2026, 0, 1), updatedAt: new Date(2026, 0, 1),
    };
    snapshot.saveStartupSnapshot('settings', 'u1', testSettings, storage);
    snapshot.saveStartupSnapshot('recurring', 'u1', [recurring], storage);
    vi.runAllTimers();
    expect(snapshot.readSettingsSnapshot('u1', storage)).toEqual(testSettings);
    expect(snapshot.readRecurringSnapshot('u1', storage)).toEqual([recurring]);
  });

  it('過去の取引は同期し終えた件数だけを残し、月が変わったら使わない', () => {
    expect(snapshot.readSyncedHistoryCount('u1', FROM, storage)).toBeNull();
    snapshot.saveStartupSnapshot('history', 'u1', { before: FROM, count: 0 }, storage);
    vi.runAllTimers();
    expect(snapshot.readSyncedHistoryCount('u1', FROM, storage)).toBe(0);
    expect(snapshot.readSyncedHistoryCount('u1', new Date(2026, 0, 1), storage)).toBeNull();
    expect(snapshot.readSyncedHistoryCount('u2', FROM, storage)).toBeNull();
  });

  it('容量を超えて書けないときは、古い控えも消す', () => {
    storage.items.set('kakeibo-startup:transactions', 'old');
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    snapshot.saveStartupSnapshot('transactions', 'u1', [], storage);
    vi.runAllTimers();
    expect(storage.items.size).toBe(0);
  });

  it('ログアウトで全部消し、待っていた分も後から書かない', () => {
    snapshot.saveStartupSnapshot('settings', 'u1', testSettings, storage);
    vi.runAllTimers();
    snapshot.saveStartupSnapshot('transactions', 'u1', [], storage);
    snapshot.clearStartupSnapshots(storage);
    snapshot.saveStartupSnapshot('recurring', 'u1', [], storage);
    vi.runAllTimers();
    expect(storage.items.size).toBe(0);
  });

  it('消したあとも、もう一度ログインすれば控えられる', () => {
    snapshot.clearStartupSnapshots(storage);
    snapshot.allowStartupSnapshots();
    snapshot.saveStartupSnapshot('transactions', 'u2', [], storage);
    vi.runAllTimers();
    expect(snapshot.readTransactionsSnapshot('u2', FROM, storage)).toEqual([]);
  });
});
