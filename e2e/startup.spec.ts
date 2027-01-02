import { expect, expectSignedIn, signUp, test } from './fixtures';

const SNAPSHOT_KEY = 'kakeibo-startup:transactions';

/** 起動の控え（src/data/startupSnapshot.ts）。2回目以降の起動で、前回の内容を先に出すためのもの */
test('起動の控えは正しい値で上書きされ、ログアウトすると端末から消える', async ({ page, account, isMobile }) => {
  await signUp(page, account);
  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('金額', { exact: true }).fill('4321');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), SNAPSHOT_KEY))
    .toContain('"amount":4321');

  // 控えが古くても、届いた内容で置き換わる
  await page.evaluate((key) => {
    localStorage.setItem(key, localStorage.getItem(key)!.replace('"amount":4321', '"amount":9999'));
  }, SNAPSHOT_KEY);
  await page.goto('/history');
  await expect(page.getByRole('button', { name: '食費 -4,321円を編集' })).toBeVisible();
  await expect(page.getByRole('button', { name: '食費 -9,999円を編集' })).toHaveCount(0);

  if (isMobile) await page.getByRole('link', { name: '設定' }).click();
  else await page.getByRole('button', { name: 'メニュー' }).click();
  const reloaded = page.waitForEvent('load');
  await page.getByRole(isMobile ? 'button' : 'menuitem', { name: 'ログアウト' }).click();
  await reloaded;
  await expect(page.getByRole('heading', { name: 'ログイン' })).toBeVisible();
  const left = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kakeibo-startup:')));
  expect(left).toEqual([]);
});

test('ログインが切れたら、起動の控えを消す', async ({ page, account }) => {
  await signUp(page, account);
  const count = () =>
    page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kakeibo-startup:')).length);
  await expect.poll(count).toBe(3);

  // 端末に保存されたログインの情報が無くなった状態で開き直す
  await page.goto('/manifest.json');
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase('firebaseLocalStorageDb');
        request.onsuccess = resolve;
        request.onerror = reject;
        request.onblocked = reject;
      })
  );
  expect(await count()).toBe(3);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ログイン' })).toBeVisible();
  await expect.poll(count).toBe(0);
});

test('ログインしたまま開き直せる', async ({ page, account }) => {
  await signUp(page, account);
  await page.reload();
  await expectSignedIn(page);
});

test('設定を作った知らせが届かなくても、新規登録のあと画面が開く', async ({ page, account }) => {
  // 変更の知らせ（Listen）だけを止める。設定の作成と確認は別の通信なので成功する。
  // 以前は知らせが届くまで待っていたので、「データを読み込み中...」のまま開かなかった
  await page.route(/\/google\.firestore\.v1\.Firestore\/Listen\//, (route) => route.abort());
  const created = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/documents:commit') && response.ok());
  await signUp(page, account);
  await created;

  // 作った設定（既定のカテゴリ）で入力できる
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('radio', { name: '食費' })).toBeVisible();
});
