import type { Locator, Page } from '@playwright/test';
import { composeText, test, expect, signUp } from './fixtures';

/** 指で from を押さえたまま下へ引く */
const dragDown = async (page: Page, from: Locator, distance: number) => {
  // 出てくる動きが終わって、位置が決まってから触る
  await from.click({ trial: true });
  const box = (await from.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 8; step++) {
    await page.waitForTimeout(30);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (distance * step) / 8 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

/**
 * 取引の追加・編集・削除
 *
 * 金額は既定のカテゴリや予算と見分けやすい半端な値にしている。
 * 日付は既定（今日）のままにし、履歴は今月の一覧で確かめる。
 */
test('取引を追加し、履歴で編集・削除できる', async ({ page, account, isMobile }) => {
  await signUp(page, account);

  // ダッシュボードの追加ボタンから支出を記録する
  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  await expect(form).toBeVisible();
  await form.getByLabel('金額', { exact: true }).fill('12345');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByLabel('メモ').fill('E2E のテスト');
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  // 履歴の一覧に出る
  await page.goto('/history');
  const row = page.getByRole('button', { name: '食費 -12,345円を編集' });
  await expect(row).toBeVisible();
  await expect(page.getByText('E2E のテスト')).toBeVisible();

  // 検索欄でメモから探せる（全期間の検索）。一致しない語では出ない
  // モバイルでは見出しの検索ボタンで欄を開き、そのまま入力できる
  if (isMobile) await page.getByRole('button', { name: '検索', exact: true }).click();
  const search = page.getByRole('searchbox', { name: '取引を検索' });
  if (isMobile) await expect(search).toBeFocused();
  await search.fill('e2e');
  await expect(page.getByText('検索結果（全期間） 1件')).toBeVisible();
  await expect(row).toBeVisible();
  // 一致した部分を強調する（大文字と小文字は区別しない）
  await expect(page.locator('mark.search-hit')).toHaveText('E2E');
  await search.fill('見つからない語');
  await expect(page.getByText('「見つからない語」に一致する取引はありません')).toBeVisible();
  await page.getByRole('button', { name: '検索をやめる' }).click();
  await expect(page.getByText('検索結果')).toHaveCount(0);
  await expect(row).toBeVisible();

  // 金額を直す
  await row.click();
  const editForm = page.getByRole('dialog');
  await expect(editForm).toBeVisible();
  await editForm.getByLabel('金額', { exact: true }).fill('2000');
  await editForm.getByRole('button', { name: '変更を保存' }).click();
  await expect(editForm).toBeHidden();
  await expect(page.getByRole('button', { name: '食費 -2,000円を編集' })).toBeVisible();
  await expect(row).toHaveCount(0);

  // 編集フォームから削除する（その場の確認を通す）
  await page.getByRole('button', { name: '食費 -2,000円を編集' }).click();
  await editForm.getByRole('button', { name: 'この取引を削除' }).click();
  await editForm.getByRole('button', { name: '削除する' }).click();
  await expect(editForm).toBeHidden();
  await expect(page.getByRole('button', { name: '食費 -2,000円を編集' })).toHaveCount(0);

  // 再読み込みしても戻ってこない（Firestore から消えている）
  await page.reload();
  await expect(page.getByRole('button', { name: '追加', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /食費 .*円を編集/ })).toHaveCount(0);
});

test('収入を記録すると、ダッシュボードに金額が出る', async ({ page, account }) => {
  await signUp(page, account);

  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  // SegmentedControl の radio は見えない位置に置かれているので、表示されているラベルを押す
  await form.locator('label').filter({ hasText: /^収入$/ }).click();
  await expect(form.getByRole('radio', { name: '収入' })).toBeChecked();
  await form.getByLabel('金額', { exact: true }).fill('321000');
  await form.getByRole('radio', { name: '給与' }).click();
  await form.getByRole('button', { name: '給与に記録する' }).click();
  await expect(form).toBeHidden();

  await expect(page.getByText('321,000').first()).toBeVisible();
});

test('スマホではテンキーで金額を入れ、記録したあとの残りを確かめられる', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'テンキーはモバイルの幅だけに出る');
  await signUp(page, account);

  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  const keypad = form.getByRole('group', { name: '金額のテンキー' });
  await expect(form.getByRole('button', { name: '金額を入れる' })).toBeDisabled();
  for (const key of ['1', '2', '3', '00']) await keypad.getByRole('button', { name: key, exact: true }).click();
  await keypad.getByRole('button', { name: '消す' }).click();
  await expect(form.getByLabel('金額', { exact: true })).toHaveValue('1,230');
  // 既定の予算は10万円
  await expect(form.getByText('記録すると、今月はあと ¥98,770')).toBeVisible();

  // カテゴリを選ぶまでは保存できず、ボタンに次にすることが出る
  await expect(form.getByRole('button', { name: 'カテゴリを選ぶ' })).toBeDisabled();
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  // ホームの残りと内訳に反映される
  await expect(page.getByRole('region', { name: '今月あと使えるお金' })).toContainText('98,770');
  await page.getByRole('button', { name: '食費 ¥1,230。取引を見る' }).click();
  await expect(page.getByRole('button', { name: '食費 -1,230円を編集' })).toBeVisible();
});

test('スマホでは、ホームも履歴も見出しで月を切り替え、履歴は見出しから絞り込める', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'デスクトップでは同じ操作が上の帯とページの中にある');
  await signUp(page, account);

  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('金額', { exact: true }).fill('780');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  // ホームは、画面の見出しになっている月から切り替える
  const heading = page.getByRole('group', { name: '見ている月' });
  await heading.getByRole('button', { name: '前の月へ' }).click();
  await expect(page).toHaveURL(/month=\d{4}-\d{2}/);
  await heading.getByRole('button', { name: '今月に戻る' }).click();
  await expect(heading.getByRole('button', { name: '今月に戻る' })).toHaveCount(0);

  await page.getByRole('link', { name: '履歴' }).click();
  await heading.getByRole('button', { name: '前の月へ' }).click();
  await expect(page).toHaveURL(/history\?month=\d{4}-\d{2}/);
  await heading.getByRole('button', { name: '次の月へ' }).click();

  await heading.getByRole('button', { name: '絞り込み' }).click();
  await page.getByRole('dialog', { name: '絞り込み' }).getByRole('button', { name: '食費' }).click();
  await expect(page.getByText('「食費」だけを表示中')).toBeVisible();
  await expect(page.getByRole('button', { name: '食費 -780円を編集' })).toBeVisible();
});

test('スマホのシートは下へ引いて閉じられる', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'デスクトップではシートにならない');
  await signUp(page, account);
  await page.getByRole('link', { name: '設定' }).click();
  await page.getByRole('button', { name: 'データの書き出しと読み込み' }).click();
  const sheet = page.getByRole('dialog', { name: 'データの書き出しと読み込み' });
  await expect(sheet).toBeVisible();

  const title = sheet.getByRole('heading', { name: 'データの書き出しと読み込み' });
  // 少し引いただけなら元に戻る
  await dragDown(page, title, 20);
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();

  await dragDown(page, title, 200);
  await expect(sheet).toBeHidden();
});

test('支出の内訳を押すと、画面を移らずに取引を見て直せる', async ({ page, account, isMobile }) => {
  await signUp(page, account);
  await page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('金額', { exact: true }).fill('3210');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  const home = page.url();
  await page.getByRole('button', { name: '食費 ¥3,210。取引を見る' }).click();
  const sheet = page.getByRole('dialog', { name: '食費', exact: true });
  const row = sheet.getByRole('button', { name: '食費 -3,210円を編集' });
  await expect(row).toBeVisible();
  expect(page.url()).toBe(home);

  // 編集のあいだはシートを引っ込め、保存するとシートに戻る
  await row.click();
  const editForm = page.getByRole('dialog', { name: '取引を編集' });
  await expect(editForm).toBeVisible();
  await expect(sheet).toBeHidden();
  await editForm.getByLabel('金額', { exact: true }).fill('4000');
  await editForm.getByRole('button', { name: '変更を保存' }).click();
  await expect(editForm).toBeHidden();
  const edited = sheet.getByRole('button', { name: '食費 -4,000円を編集' });
  await expect(edited).toBeVisible();

  if (isMobile) {
    // 上に元の画面が見えていて、一覧の上からでも下へ払えば閉じる
    await edited.click({ trial: true });
    expect((await sheet.boundingBox())!.y).toBeGreaterThan(page.viewportSize()!.height * 0.4);
    await dragDown(page, edited, 90);
  } else {
    await sheet.getByRole('button', { name: '閉じる' }).click();
  }
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: '食費 ¥4,000。取引を見る' })).toBeVisible();
  expect(page.url()).toBe(home);
});

test('履歴のカレンダーで日を選んで、その日に記録できる', async ({ page, account }) => {
  // 前後の日が必ず今月にある日にする。時刻は止めずに進める（理由は history.spec.ts）
  await page.clock.install({ time: new Date('2026-06-15T12:00:00+09:00') });
  await signUp(page, account);
  await page.getByRole('link', { name: '履歴' }).click();

  // 最初は一覧で、切り替えは URL に残る
  await expect(page.getByRole('radio', { name: '一覧' })).toBeChecked();
  await page.locator('.view-switch label').filter({ hasText: 'カレンダー' }).click();
  await expect(page).toHaveURL(/view=calendar/);

  // 今日が開いていて、先の日には使える目安（10万円 ÷ 残り16日）が出る
  await expect(page.getByRole('button', { name: '15日に記録する' })).toBeVisible();
  await page.getByRole('button', { name: '6月20日、使える目安6,250円' }).click();
  await expect(page.getByText('使える目安は ¥6,250')).toBeVisible();

  // 選んだ日の日付で記録され、その日の下に出る
  await page.getByRole('button', { name: '6月3日、取引なし' }).click();
  await page.getByRole('button', { name: '3日に記録する' }).click();
  const form = page.getByRole('dialog');
  await expect(form.getByRole('button', { name: '日付 6月3日。選び直す' })).toBeVisible();
  await form.getByLabel('金額', { exact: true }).fill('4320');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('button', { name: '6月3日、支出4,320円' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '食費 -4,320円を編集' }).click();
  await expect(form.getByRole('button', { name: '日付 6月3日。選び直す' })).toBeVisible();
});

test('スマホの履歴は、左右のスワイプで一覧とカレンダーが切り替わる', async ({ page, account, isMobile }) => {
  test.skip(!isMobile, 'スワイプはスマホの幅だけ');
  await signUp(page, account);
  await page.goto('/history?month=2026-05');
  const list = page.getByRole('radio', { name: '一覧' });
  const calendar = page.getByRole('radio', { name: 'カレンダー' });
  await expect(list).toBeChecked();

  const cdp = await page.context().newCDPSession(page);
  const swipe = async (locator: Locator, distance: number) => {
    const box = (await locator.boundingBox())!;
    const x = page.viewportSize()!.width / 2 - distance / 2;
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 6; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (distance * step) / 6, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  const empty = page.getByText('この月の取引はまだありません');
  // 一覧より左には何も無いので、右へ払っても動かない
  await swipe(empty, 160);
  await swipe(empty, -160);
  await expect(calendar).toBeChecked();
  await swipe(page.locator('.spending-calendar'), 160);
  await expect(list).toBeChecked();
  await expect(empty).toBeVisible();
  // 月は変わらない
  await expect(page).toHaveURL(/month=2026-05/);
});

test('途中で閉じた内容は次に開いたときに残り、記録した直後なら取り消せる', async ({ page, account }) => {
  await signUp(page, account);
  const open = () => page.getByRole('button', { name: '追加', exact: true }).click();
  const form = page.getByRole('dialog');

  await open();
  await form.getByLabel('金額', { exact: true }).fill('2580');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByLabel('メモ').fill('続きのテスト');
  await form.getByRole('button', { name: '閉じる' }).click();
  await expect(form).toBeHidden();

  // ほかのタブへ移っても残っている
  await page.getByRole('link', { name: '履歴' }).click();
  await open();
  await expect(form.getByLabel('金額', { exact: true })).toHaveValue('2,580');
  await expect(form.getByLabel('メモ')).toHaveValue('続きのテスト');
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole('button', { name: '食費 -2,580円を編集' });
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: '取り消す' }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText('取引を取り消しました')).toBeVisible();

  // 記録したら、途中の内容は残らない
  await open();
  await expect(form.getByLabel('金額', { exact: true })).toHaveValue('');
  await expect(form.getByText('前に閉じた内容の続き')).toHaveCount(0);

  // 続きが要らなければ、まとめて消せる
  await form.getByLabel('金額', { exact: true }).fill('999');
  await form.getByRole('button', { name: '閉じる' }).click();
  await expect(form).toBeHidden();
  await open();
  await form.getByRole('button', { name: '消して新しく入れる' }).click();
  await expect(form.getByLabel('金額', { exact: true })).toHaveValue('');
});

test('取引の金額は、日本語入力でも数字が重ならない', async ({ page, account }) => {
  await signUp(page, account);
  await page.getByRole('button', { name: '追加', exact: true }).click();
  const amount = page.getByRole('dialog').getByLabel('金額', { exact: true });
  await amount.click();
  await composeText(page, ['1', '11', '115', '1150']);
  await expect(amount).toHaveValue('1,150');
  await amount.press('5');
  await expect(amount).toHaveValue('11,505');
});
