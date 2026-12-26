import { expect, signUp, test } from './fixtures';

test('予算のグラフをなぞるとその日までの額が出て、離すと今の残りに戻る。月は変わらない', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, '指でなぞる操作の確認');
  await signUp(page, account);
  const chart = page.getByRole('slider', { name: /支出のペース/ });
  await expect(chart).toBeVisible();
  const label = page.locator('.hero-label');
  await expect(label).toHaveText('今月あと使えるお金');
  const top = (await chart.boundingBox())!;

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y = top.y + 60) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });

  const from = top.x + top.width * 0.8;
  await touch('touchStart', from);
  for (let i = 1; i <= 10; i += 1) await touch('touchMove', from + ((top.x + 2 - from) * i) / 10);
  await expect(label).toHaveText(/^\d+月1日まで$/);
  // なぞっているあいだに、グラフが上下に動かない（小数の丸めの差は見えないので 0.5px まで許す）
  expect(Math.abs((await chart.boundingBox())!.y - top.y)).toBeLessThan(0.5);

  await touch('touchEnd', 0);
  await expect(label).toHaveText('今月あと使えるお金');
  // 横に大きく動かしても、月の切り替えとは受け取らない
  expect(new URL(page.url()).searchParams.get('month')).toBeNull();
});
