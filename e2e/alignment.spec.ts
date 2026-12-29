import type { Locator } from '@playwright/test';
import { expect, signUp, test } from './fixtures';

/** スマホの幅での --page-gutter */
const GUTTER = 24;

const edges = async (locator: Locator, width: number) => {
  const box = (await locator.boundingBox())!;
  return { left: box.x, right: width - box.x - box.width };
};

test('画面・パネル・シート・入力フォームの左右の端が同じ線にそろう', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'スマホの余白の確認');
  await signUp(page, account);
  const width = page.viewportSize()!.width;
  const line = { left: GUTTER, right: GUTTER };

  // ホームの帯のグラフ
  expect(await edges(page.locator('.chart-frame').first(), width)).toEqual(line);

  // 入力フォームは、スクロールする中身と、下に固定したテンキーが同じ幅になる
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.locator('.category-grid')).toBeVisible();
  await expect.poll(() => edges(page.locator('.category-grid'), width)).toEqual(line);
  expect(await edges(page.locator('.keypad'), width)).toEqual(line);

  // 支出を1件記録し、帯のパネルと、下から出るシートを確かめる
  await page.locator('.category-chip').first().click();
  await page.locator('.keypad').getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.locator('.hero-panel .figures')).toBeVisible();
  expect(await edges(page.locator('.hero-panel .figures'), width)).toEqual(line);

  await page.locator('.amount-cell').first().click();
  const total = page.locator('.half-sheet .day-head').first();
  await expect(total).toBeVisible();
  expect((await edges(page.locator('.half-sheet .mantine-Modal-title'), width)).left).toBe(GUTTER);
});

test('設定の白い面と、下に浮かせたタブバーの左右の端がそろう', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'スマホの余白の確認');
  await signUp(page, account);
  const width = page.viewportSize()!.width;
  await page.getByRole('link', { name: '設定' }).click();
  await expect(page.locator('.section-body').first()).toBeVisible();
  expect(await edges(page.locator('.section-body').first(), width)).toEqual({ left: 16, right: 16 });
  expect(await edges(page.locator('.app-tabbar-bar'), width)).toEqual({ left: 16, right: 16 });
});
