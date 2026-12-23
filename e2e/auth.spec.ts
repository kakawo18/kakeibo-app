import { test, expect, expectSignedIn, signUp, waitForLoginForm } from './fixtures';
import type { Page } from '@playwright/test';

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
