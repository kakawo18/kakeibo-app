import { expect, signUp, test } from './fixtures';

/**
 * iOS 26 から、ホーム画面に置いたアプリでは、時計の下 約40pt までの中身がぼける。
 * 画面の上端に、固定した不透明な要素が横いっぱいにあれば、ぼかしは出ない。
 * WebKit は上端の中央にある要素を調べるので、同じ場所にあるものを確かめる
 * （疑似要素は、調べる対象にならない）。ぼかしそのものは Chromium では再現できない。
 */
test('スマホの画面の上端を、固定した不透明な帯が覆っている', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'デスクトップは上の帯（AppHeader）がある');
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'ログイン', exact: true })).toBeVisible();

  const strip = await page.evaluate(() => {
    const hit = document.elementFromPoint(innerWidth / 2, 4)!;
    const style = getComputedStyle(hit);
    const { width, height, top } = hit.getBoundingClientRect();
    return { position: style.position, background: style.backgroundColor, full: width >= innerWidth, height, top };
  });
  expect(strip).toMatchObject({ position: 'fixed', full: true, top: 0 });
  // 10px 以下だと、背景の色を見てもらえない。端末の余白（env）が 0 でも足りるようにする
  expect(strip.height).toBeGreaterThan(10);
  // 半透明なら rgba(...) になる
  expect(strip.background).toMatch(/^rgb\(/);
});

test('上端に余白のある端末でも、ログイン画面の文字が帯に隠れない', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'デスクトップは上の帯（AppHeader）がある');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59 } });
  await page.goto('/');
  const title = await page.getByText('家計簿', { exact: true }).boundingBox();
  const strip = await page.locator('.status-strip').boundingBox();
  expect(strip!.height).toBe(71);
  expect(title!.y).toBeGreaterThanOrEqual(strip!.y + strip!.height);
});

test('上端の帯が、ホームでは地と、振り返りでは色の帯（Hero）と同じ色になる', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'デスクトップは上の帯（AppHeader）がある');
  await signUp(page, account);
  await expect(page.locator('.lead-figure')).toBeVisible();
  const stripColor = () =>
    page.evaluate(() => getComputedStyle(document.querySelector('.status-strip')!).backgroundColor);
  expect(await stripColor()).toBe(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));

  // 振り返りは、取引が1件あると帯が出る
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page.locator('.category-chip').first().click();
  await page.locator('.keypad').getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.locator('.area-tile').first()).toBeVisible();
  await page.getByRole('link', { name: '振り返り' }).click();
  await expect(page.locator('.hero')).toBeVisible();
  const colors = await page.evaluate(() => ({
    strip: getComputedStyle(document.querySelector('.status-strip')!).backgroundColor,
    hero: getComputedStyle(document.querySelector('.hero')!, '::before').backgroundColor,
    page: getComputedStyle(document.body).backgroundColor,
  }));
  expect(colors.strip).toBe(colors.hero);
  expect(colors.strip).not.toBe(colors.page);
});
