/**
 * 取引の購読を「直近」と「過去」に分ける境界（#125）
 *
 * 起動時に全期間を読むと、端末キャッシュ（IndexedDB）への書き込みと読み出しが
 * 取引件数に比例して遅くなる。直近13か月（今月を含む）だけを常に購読し、
 * それより古い分は必要になったときに2本目の購読で読む。
 *
 * 13か月あれば、今年の年間 KPI（1月から）・前年同月との比較・今月の定期取引をまかなえる。
 */
import { Transaction } from '@/types';
import { formatMonthLocal } from '@/utils/dateUtils';

/** 直近として常に購読する月数（今月を含む） */
const RECENT_MONTHS = 13;

/**
 * 直近の購読の開始日時（この日時以降が直近、より前が過去）
 *
 * 今月を含めて RECENT_MONTHS か月前の月初 0:00（端末のローカル時刻）。
 */
export const recentWindowStart = (now: Date): Date =>
  new Date(now.getFullYear(), now.getMonth() - (RECENT_MONTHS - 1), 1);

/**
 * 直近と過去の取引を1つの配列にする（日付の新しい順）
 *
 * どちらも日付の新しい順で、直近はすべて境界以降・過去はすべて境界より前なので、
 * つなげるだけで全体も新しい順になる。期間が重ならないので重複もしない。
 */
export const mergeTransactionRanges = (
  recent: Transaction[],
  older: Transaction[]
): Transaction[] => (older.length === 0 ? recent : recent.length === 0 ? older : [...recent, ...older]);

/**
 * その月を表示するのに過去の取引が要るか
 *
 * 直近のいちばん古い月も「要る」とする。前月比の前月と、カレンダーに並ぶ前月の日付が
 * 直近の外になるため。
 */
export const monthNeedsHistory = (month: string, recentFrom: Date): boolean =>
  month <= formatMonthLocal(recentFrom);

/** その年（1〜12月）を集計するのに過去の取引が要るか */
export const yearNeedsHistory = (year: number, recentFrom: Date): boolean =>
  new Date(year, 0, 1).getTime() < recentFrom.getTime();

/**
 * 過去の取引の読み込み状態
 *
 * partial は、サーバーに確かめられず端末に保存済みの分だけの状態。欠けている分があり得るので、
 * 表示するときは注記を添え、期間どうしの差のように欠けると間違う値は出さない
 */
export type HistoryStatus = 'idle' | 'loading' | 'partial' | 'loaded';

/** サーバーの返事を待つ時間。これを過ぎたら、端末に保存済みの分だけでも出す */
export const HISTORY_WAIT_MS = 8000;

/**
 * 過去の取引をどう扱うか
 *
 * 購読は、サーバーの返事より先に端末に保存済みの分だけ（0件のこともある）を届ける。
 * それだけで「読み込み済み」とすると、欠けた分を0円とみなした金額が出てしまう。
 */
export const historyStatusOf = ({ requested, received, confirmed, online, waited }: {
  /** 読むよう頼まれたか */
  requested: boolean;
  /** 端末に保存済みの分だけでも届いたか */
  received: boolean;
  /** 欠けていないと分かったか（サーバーと同期できた、または前に同期し終えた件数が端末にそろっている） */
  confirmed: boolean;
  online: boolean;
  /** HISTORY_WAIT_MS を過ぎたか */
  waited: boolean;
}): HistoryStatus => {
  if (!requested) return 'idle';
  if (!received) return 'loading';
  if (confirmed) return 'loaded';
  return !online || waited ? 'partial' : 'loading';
};
