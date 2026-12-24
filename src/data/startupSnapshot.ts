/**
 * 起動の控え: 前回の画面のデータを1つにまとめて端末に置き、次の起動で先に出す
 *
 * Firestore の端末キャッシュ（IndexedDB）は取引を1件ずつ読むので、件数に比例して起動が遅くなる
 * （13か月で約380件のとき、遅めの端末で1秒以上）。控えは1回で読めるので、購読の最初の結果が
 * 届くまでの間だけ、控えの内容で画面を出す。正しい値は必ず購読の結果で上書きされる。
 *
 * 過去の取引は控えず、この端末でサーバーと同期し終えたときの件数だけを残す（SyncedHistory）。
 *
 * - 控えは無くてもよい。読めない・形が違う・別のユーザーのものなら使わずに捨てる
 * - 中身は家計データなので、ログインが切れたら clearStartupSnapshots で消す（AuthContext が呼ぶ）
 * - 保存形式の検査は Firestore から読むときと同じ関数（from〜Doc・deserializeSettings）で行う
 */
import { DocumentData, Timestamp } from 'firebase/firestore';
import { RecurringTransaction, Transaction, UserSettings } from '@/types';
import { fromRecurringDoc } from '@/data/recurringTransactionSerializer';
import { deserializeSettings } from '@/data/settingsSerializer';
import { fromTransactionDoc } from '@/data/transactionSerializer';

/** 中身の形を変えたら上げる。前の形の控えは捨てられる */
const VERSION = 1;
const PREFIX = 'kakeibo-startup:';
/** データが続けて届く間は書かず、落ち着いてから1回だけ書く */
const SAVE_DELAY_MS = 1000;

type Part = 'transactions' | 'settings' | 'recurring' | 'history';
const PARTS: Part[] = ['transactions', 'settings', 'recurring', 'history'];

type SnapshotStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** 使えない環境（ビルド時・プライベートブラウズなど）では null */
const browserStorage = (): SnapshotStorage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

const remove = (part: Part, storage: SnapshotStorage) => {
  try {
    storage.removeItem(PREFIX + part);
  } catch {
    // 消せなくても、読むときに uid と形を確かめるので使われない
  }
};

/** JSON では日時が文字列になるので、Firestore の保存形式（Timestamp）に戻す */
const reviveDates = (data: DocumentData, keys: string[]): DocumentData => {
  const revived = { ...data };
  keys.forEach((key) => {
    const date = new Date(data[key]);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid date in snapshot');
    revived[key] = Timestamp.fromDate(date);
  });
  return revived;
};

const read = <T>(
  part: Part,
  uid: string,
  convert: (data: unknown) => T,
  storage: SnapshotStorage | null
): T | null => {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PREFIX + part);
    if (raw === null) return null;
    const saved = JSON.parse(raw);
    if (saved.version === VERSION && saved.uid === uid) return convert(saved.data);
  } catch {
    // 下で捨てる
  }
  remove(part, storage);
  return null;
};

const REQUIRED_DATES = ['createdAt', 'updatedAt'];

/** 直近の取引の控え。from より前の取引は「過去」の購読と重なるので除く（月が変わったとき） */
export const readTransactionsSnapshot = (
  uid: string,
  from: Date,
  storage = browserStorage()
): Transaction[] | null =>
  read(
    'transactions',
    uid,
    (data) =>
      (data as DocumentData[]).map((item) => {
        const transaction = fromTransactionDoc(item.id, reviveDates(item, ['date', ...REQUIRED_DATES]));
        if (!transaction) throw new Error('Incomplete snapshot');
        return transaction;
      }),
    storage
  )?.filter((transaction) => transaction.date >= from) ?? null;

export const readSettingsSnapshot = (uid: string, storage = browserStorage()): UserSettings | null =>
  read('settings', uid, (data) => deserializeSettings(reviveDates(data as DocumentData, REQUIRED_DATES)), storage);

export const readRecurringSnapshot = (
  uid: string,
  storage = browserStorage()
): RecurringTransaction[] | null =>
  read(
    'recurring',
    uid,
    (data) =>
      (data as DocumentData[]).map((item) => fromRecurringDoc(item.id, uid, reviveDates(item, REQUIRED_DATES))),
    storage
  );

/** 過去の取引（before より前）を、この端末でサーバーと同期し終えたときの件数 */
interface SyncedHistory {
  before: Date;
  count: number;
}

/**
 * 端末に保存済みの過去の取引が、これだけあれば欠けていないといえる件数
 *
 * 同期し終えたことが無いときと、before が違うとき（月が変わったあと）は null
 */
export const readSyncedHistoryCount = (
  uid: string,
  before: Date,
  storage = browserStorage()
): number | null => {
  const saved = read('history', uid, (data) => data as { before: string; count: number }, storage);
  return saved && new Date(saved.before).getTime() === before.getTime() ? saved.count : null;
};

const waiting = new Map<Part, { timer: ReturnType<typeof setTimeout>; write: () => void }>();
let cleared = false;

const flush = () => {
  waiting.forEach(({ timer, write }) => {
    clearTimeout(timer);
    write();
  });
  waiting.clear();
};

if (typeof document !== 'undefined') {
  // 記録してすぐアプリを閉じても、次の起動で記録する前の額を出さないように、隠れるときに書く
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

interface SnapshotData {
  transactions: Transaction[];
  settings: UserSettings;
  recurring: RecurringTransaction[];
  history: SyncedHistory;
}

/** 購読で届いた内容を控える（少し待ってから書く） */
export const saveStartupSnapshot = <P extends Part>(
  part: P,
  uid: string,
  data: SnapshotData[P],
  storage = browserStorage()
): void => {
  if (!storage || cleared) return;
  clearTimeout(waiting.get(part)?.timer);
  const write = () => {
    try {
      storage.setItem(PREFIX + part, JSON.stringify({ version: VERSION, uid, data }));
    } catch {
      // 容量を超えたとき。古い控えを残すと次の起動で古い額を出すので消す
      remove(part, storage);
    }
  };
  const timer = setTimeout(() => {
    waiting.delete(part);
    write();
  }, SAVE_DELAY_MS);
  waiting.set(part, { timer, write });
};

/** 控えを消す（ログインが切れたとき）。次にログインする（allowStartupSnapshots）まで、新しく書かない */
export const clearStartupSnapshots = (storage = browserStorage()): void => {
  cleared = true;
  waiting.forEach(({ timer }) => clearTimeout(timer));
  waiting.clear();
  if (storage) PARTS.forEach((part) => remove(part, storage));
};

/** ログインしたので、控えてよい */
export const allowStartupSnapshots = (): void => {
  cleared = false;
};
