import { test, expect, expectSignedIn, signUp, waitForLoginForm } from './fixtures';
import type { Page } from '@playwright/test';

/** firebase.e2e.json のポート */
const AUTH_EMULATOR = 'http://127.0.0.1:9199';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8180';

/**
 * ログアウトする。アプリは端末の Firestore のキャッシュを消してからページを読み込み直すので（#126）、
 * 読み込み直しが終わるのを待ってから次の入力をする。待たないと、入力した内容が読み込み直しで消える
 */
const logout = async (page: Page, isMobile: boolean) => {
  // デスクトップは右上の「⋮」、モバイルは設定タブにある
  if (isMobile) await page.getByRole('link', { name: '設定' }).click();
  else await page.getByRole('button', { name: 'メニュー' }).click();
  const reloaded = page.waitForEvent('load');
  await page.getByRole(isMobile ? 'button' : 'menuitem', { name: 'ログアウト' }).click();
  await reloaded;
  await expect(page.getByRole('heading', { name: 'ログイン' })).toBeVisible();
  await waitForLoginForm(page);
};

test('新規登録して、ログアウトし、もう一度ログインできる', async ({ page, account, isMobile }) => {
  await signUp(page, account);
  await logout(page, isMobile);

  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByLabel('パスワード').fill(account.password);
  await page.getByRole('button', { name: 'ログイン', exact: true }).click();
  await expectSignedIn(page);
});

test('パスワードが違うとログインできない', async ({ page, account, isMobile }) => {
  await signUp(page, account);
  await logout(page, isMobile);

  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByLabel('パスワード').fill('wrong-password-123');
  await page.getByRole('button', { name: 'ログイン', exact: true }).click();

  await expect(page.getByText('メールアドレスまたはパスワードが正しくありません。')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'メインナビゲーション' })).toHaveCount(0);
});

test('入力を始めたら、メールアドレスの欄へフォーカスを移さない', async ({ page }) => {
  // 表示した少し後にメールアドレスの欄を選ぶ処理が、パスワードを入れている途中に割り込んでいた。
  // 表示と同時に入力を始めた状態を作るため、パスワードの欄が出たらすぐに選ぶ
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const password = document.querySelector<HTMLInputElement>('input[type="password"]');
      if (!password) return;
      observer.disconnect();
      password.focus();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  await expect(page.getByLabel('パスワード')).toBeFocused();
  await page.waitForTimeout(400);
  await expect(page.getByLabel('パスワード')).toBeFocused();
});

test('忘れたパスワードを、メールのリンクから決め直せる', async ({ page, account, isMobile, request }) => {
  await signUp(page, account);
  await logout(page, isMobile);

  await page.getByRole('button', { name: 'パスワードを忘れたとき' }).click();
  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByRole('button', { name: '再設定のメールを送る' }).click();
  await expect(page.getByRole('status')).toContainText('再設定のメールが届きます');

  // メールの代わりに、エミュレータが控えているリンクを使う
  const { oobCodes } = await (await request.get(`${AUTH_EMULATOR}/emulator/v1/projects/demo-kakeibo/oobCodes`)).json();
  const mail = oobCodes.find(
    (code: { email: string; requestType: string }) =>
      code.email === account.email && code.requestType === 'PASSWORD_RESET'
  );
  const newPassword = 'e2e-new-password-456';
  expect((await request.get(`${mail.oobLink}&newPassword=${newPassword}`)).ok()).toBe(true);

  await page.getByRole('button', { name: 'ログインに戻る' }).click();
  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByLabel('パスワード').fill(newPassword);
  await page.getByRole('button', { name: 'ログイン', exact: true }).click();
  await expectSignedIn(page);
});

test('未登録のアドレスでも、再設定の画面からは登録の有無が分からない', async ({ page, account }) => {
  await page.goto('/');
  await waitForLoginForm(page);
  await page.getByRole('button', { name: 'パスワードを忘れたとき' }).click();
  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByRole('button', { name: '再設定のメールを送る' }).click();
  await expect(page.getByRole('status')).toContainText('再設定のメールが届きます');
  await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
});

test('Claude との接続を解除できないときは、アカウントもデータも消さずに知らせる', async ({ page, account }) => {
  await signUp(page, account);
  await page.route('**/api/oauth/connections', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/settings');
  await page.getByRole('button', { name: 'アカウントを削除' }).click();
  const dialog = page.getByRole('dialog', { name: 'アカウントを削除' });
  await dialog.getByLabel('確認のため、パスワードを入力').fill(account.password);
  await dialog.getByRole('button', { name: 'アカウントを削除' }).click();

  await expect(page.getByText('アカウントを削除できませんでした')).toBeVisible();
  await expectSignedIn(page);
  await expect(page.getByRole('textbox', { name: '月間予算', exact: true })).toHaveValue('100,000');
});

test('パスワードを確かめてアカウントを削除すると、データも消えてログインできなくなる', async ({
  page,
  account,
  request,
}) => {
  await signUp(page, account);
  await page.goto('/settings');
  const open = page.getByRole('button', { name: 'アカウントを削除' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'アカウントを削除' });
  const submit = dialog.getByRole('button', { name: 'アカウントを削除' });

  await dialog.getByLabel('確認のため、パスワードを入力').fill('wrong-password-123');
  await submit.click();
  await expect(dialog.getByText('パスワードが違います。')).toBeVisible();

  const uid = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kakeibo-startup:settings') ?? '{}').uid as string
  );
  const settingsUrl = `${FIRESTORE_EMULATOR}/v1/projects/demo-kakeibo/databases/(default)/documents/users/${uid}/settings/app`;
  const asAdmin = { headers: { Authorization: 'Bearer owner' } };
  expect((await request.get(settingsUrl, asAdmin)).status()).toBe(200);

  await dialog.getByLabel('確認のため、パスワードを入力').fill(account.password);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'アカウントを削除しました' })).toBeVisible();
  // 消した設定が、初期設定として作り直されていない
  expect((await request.get(settingsUrl, asAdmin)).status()).toBe(404);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('kakeibo-startup:')))).toEqual([]);

  await page.getByRole('button', { name: 'ログイン画面へ' }).click();
  await waitForLoginForm(page);
  await page.getByLabel('メールアドレス').fill(account.email);
  await page.getByLabel('パスワード').fill(account.password);
  await page.getByRole('button', { name: 'ログイン', exact: true }).click();
  await expect(page.getByText('メールアドレスまたはパスワードが正しくありません。')).toBeVisible();
});
