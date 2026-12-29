import type { Locator } from '@playwright/test';
import { expect, signUp, test } from './fixtures';

/** 下から出るシートの --page-gutter（スマホの幅） */
const GUTTER = 24;

const edges = async (locator: Locator, width: number) => {
  const box = (await locator.boundingBox())!;
  return { left: box.x, right: width - box.x - box.width };
};

test('画面・パネル・シート・入力フォームの左右の端が同じ線にそろう', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'スマホの余白の確認');
  await signUp(page, account);
  const width = page.viewportSize()!.width;
  const face = { left: 16, right: 16 };
  // 白い面の内側（面の外 16px + 面の中 16px）
  const inside = { left: 32, right: 32 };

  // ホームの予算のグラフ
  expect(await edges(page.locator('.chart-frame').first(), width)).toEqual(inside);

  // 入力フォームは、スクロールする中身と、下に固定したテンキーが同じ幅になる
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.locator('.category-grid')).toBeVisible();
  await expect.poll(() => edges(page.locator('.category-grid'), width)).toEqual(face);
  expect(await edges(page.locator('.keypad'), width)).toEqual(face);
  expect(await edges(page.locator('.entry-face'), width)).toEqual(face);

  // 支出を1件記録し、収入と支出の面と、下から出るシートを確かめる
  await page.locator('.category-chip').first().click();
  await page.locator('.keypad').getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: '記録する' }).click();
  const totals = page.getByRole('region', { name: '収入と支出' }).locator('.figures');
  await expect(totals).toBeVisible();
  expect(await edges(totals, width)).toEqual(inside);

  const figure = page.getByRole('region', { name: '支出の内訳' }).locator('.area-figure');
  expect(await edges(figure, width)).toEqual(inside);
  await figure.locator('.area-tile').first().click();
  const total = page.locator('.half-sheet .day-head').first();
  await expect(total).toBeVisible();
  expect((await edges(page.locator('.half-sheet .mantine-Modal-title'), width)).left).toBe(GUTTER);
});

test('履歴と設定の白い面と、下に浮かせたタブバーの左右の端がそろう', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'スマホの余白の確認');
  await signUp(page, account);
  const width = page.viewportSize()!.width;
  const outer = { left: 16, right: 16 };
  await page.goto('/history?view=calendar');
  await expect(page.locator('.spending-calendar')).toBeVisible();
  expect(await edges(page.locator('.spending-calendar'), width)).toEqual(outer);
  expect(await edges(page.locator('.view-switch'), width)).toEqual(outer);

  await page.getByRole('link', { name: '設定' }).click();
  const face = page.getByRole('region', { name: '月間予算' }).locator('.section-body');
  await expect(face).toBeVisible();
  expect(await edges(face, width)).toEqual(outer);
  expect(await edges(page.locator('.app-tabbar-bar'), width)).toEqual(outer);
});
