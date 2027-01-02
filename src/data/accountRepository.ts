/**
 * アカウントの削除で消すデータ（AuthContext の deleteAccount が呼ぶ）
 *
 * 利用者のデータを持つコレクションを足したら、ここでも消す（App Store の審査でも、アカウントと
 * 一緒にデータを消すことが求められる）。
 */
import {
  CollectionReference,
  Firestore,
  Query,
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  limit,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';

/** writeBatch の上限（Firestore の制約） */
const DELETE_BATCH_LIMIT = 500;

/** サーバーから返事が無いときに諦める時間。Firestore の書き込みは、通信が切れると待ち続けるため */
const STEP_TIMEOUT_MS = 30_000;

const withTimeout = <T,>(work: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out while deleting account data')), STEP_TIMEOUT_MS);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

/** 条件に合うドキュメントを、無くなるまでまとめて消す。端末のキャッシュではなくサーバーの内容で確かめる */
const deleteAll = async (db: Firestore, target: CollectionReference | Query, batchSize: number): Promise<void> => {
  for (;;) {
    const snapshot = await withTimeout(getDocsFromServer(query(target, limit(batchSize))));
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((item) => batch.delete(item.ref));
    await withTimeout(batch.commit());
  }
};

/**
 * 利用者の取引・定期取引・設定をすべて消す
 *
 * 途中で失敗したら例外になる。消えた分は戻らないが、もう一度呼べば残りを消せる。
 * 設定は最後に消す（開いている別の端末が、設定が無くなったのを見て初期設定を作り直すことがあるため、
 * アカウントを消すまでの間を短くする）。
 */
export const deleteAccountData = async (
  db: Firestore,
  uid: string,
  batchSize: number = DELETE_BATCH_LIMIT
): Promise<void> => {
  await deleteAll(db, query(collection(db, 'transactions'), where('userId', '==', uid)), batchSize);
  await deleteAll(db, collection(db, 'users', uid, 'recurringTransactions'), batchSize);
  await withTimeout(deleteDoc(doc(db, 'users', uid, 'settings', 'app')));
};

/** Claude との接続をすべて解除する。Claude 連携が無効な環境（404）では、消すものが無い */
export const revokeClaudeConnections = async (idToken: string): Promise<void> => {
  const response = await fetch('/api/oauth/connections', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(STEP_TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Failed to revoke Claude connections (status ${response.status})`);
  }
};
