import type { Page } from '@playwright/test';
import { expect, signUp, test } from './fixtures';

const FIRESTORE = 'http://127.0.0.1:8180';

/** ログイン中の利用者の uid（端末に残した起動の控えから読む） */
const currentUid = async (page: Page): Promise<string> => {
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('kakeibo-startup:transactions') ?? '{}').uid ?? '');
  await expect.poll(read).not.toBe('');
  return read();
};

/** 別の端末で記録した取引として、エミュレータへ直接書く（この端末には保存されていない） */
const addFromOtherDevice = async (uid: string, date: string, amount: number) => {
  const timestamp = { timestampValue: `${date}T03:00:00Z` };
  const response = await fetch(
    `${FIRESTORE}/v1/projects/demo-kakeibo/databases/(default)/documents/transactions`,
    {
      method: 'POST',
      // エミュレータだけで使える、ルールを通らない管理者の印
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          userId: { stringValue: uid },
          type: { stringValue: 'expense' },
          category: { stringValue: '食費' },
          amount: { integerValue: String(amount) },
          transactionType: { stringValue: 'normal' },
          affectsExpense: { booleanValue: true },
          date: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      }),
    }
  );
  expect(response.ok).toBe(true);
};

/** 画面は開けるが、データの通信だけ通らない状態にする。戻り値を呼ぶと元に戻る */
const blockFirestore = async (page: Page) => {
  let blocked = true;
  await page.route(
    (url) => url.origin === FIRESTORE,
    (route) => (blocked ? route.abort() : route.fallback())
  );
  return () => {
    blocked = false;
  };
};

/**
 * 直近13か月より前の取引は、必要な画面を開いたときに読む。サーバーに届かないと端末に保存済みの分しか
 * 無いので、欠けたまま前の年と比べた差を出していた（v7.2.1 まで）
 */
test('過去の取引がそろうまで、前の年との差を出さない', async ({ page, account }) => {
  test.slow();
  // 2026年6月に見ていることにする。直近は2025年6月からで、2025年の途中で分かれる。
  // 時刻は止めずに進める。Firestore は、前のページが握ったままの通信の権利を期限切れ（5秒）で
  // 引き継ぐので、時刻が止まっていると次のページがいつまでも通信できない
  await page.clock.install({ time: new Date('2026-06-15T12:00:00+09:00') });
  await signUp(page, account);
  const uid = await currentUid(page);
  await addFromOtherDevice(uid, '2026-03-10', 5000);
  await addFromOtherDevice(uid, '2025-10-10', 1000);
  await addFromOtherDevice(uid, '2025-02-10', 3000);
  await page.goto('/history?month=2025-10');
  await expect(page.getByRole('button', { name: '食費 -1,000円を編集' })).toBeVisible();

  // 過去の分をまだ読んでいない端末で、通信できない
  let unblock = await blockFirestore(page);
  const notice = page.getByText('この端末に保存済みの分だけを表示しています');
  const spending = page.getByRole('region', { name: 'カテゴリ別の支出' });
  await page.goto('/review?year=2026');
  await expect(notice).toBeVisible({ timeout: 30_000 });
  await expect(spending.getByText('¥5,000')).toBeVisible();
  await expect(spending.getByText('2025年との差')).toHaveCount(0);
  await expect(spending.locator('.amount-diff')).toHaveCount(0);

  // 通信が戻ると、欠けていた分も入れた差になる
  unblock();
  await expect(spending.getByText('+1,000')).toBeVisible({ timeout: 30_000 });
  await expect(notice).toHaveCount(0);

  // 一度そろった端末では、また通信できなくなっても待たずに正しい差を出す
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kakeibo-startup:history'))).toContain('"count":1');
  unblock = await blockFirestore(page);
  await page.goto('/review?year=2026');
  await expect(spending.getByText('+1,000')).toBeVisible({ timeout: 5_000 });
  await expect(notice).toHaveCount(0);
});
