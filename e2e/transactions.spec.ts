import { test, expect, signUp } from './fixtures';

/**
 * 取引の追加・編集・削除
 *
 * 金額は既定のカテゴリや予算と見分けやすい半端な値にしている。
 * 日付は既定（今日）のままにし、履歴は今月の一覧で確かめる。
 */
test('取引を追加し、履歴で編集・削除できる', async ({ page, account }) => {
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
  const search = page.getByRole('searchbox', { name: '取引を検索' });
  await search.fill('e2e');
  await expect(page.getByText('検索結果（全期間） 1件')).toBeVisible();
  await expect(row).toBeVisible();
  // 一致した部分を強調する（大文字と小文字は区別しない）
  await expect(page.locator('mark.search-hit')).toHaveText('E2E');
  await search.fill('見つからない語');
  await expect(page.getByText('「見つからない語」に一致する取引はありません')).toBeVisible();
  await page.getByRole('button', { name: '検索をやめる' }).click();
  await expect(page.getByText('1件', { exact: true })).toBeVisible();

  // 金額を直す
  await row.click();
  const editForm = page.getByRole('dialog');
  await expect(editForm).toBeVisible();
  await editForm.getByLabel('金額', { exact: true }).fill('2000');
  await editForm.getByRole('button', { name: '変更を保存' }).click();
  await expect(editForm).toBeHidden();
  await expect(page.getByRole('button', { name: '食費 -2,000円を編集' })).toBeVisible();
  await expect(row).toHaveCount(0);

  // 編集フォームから削除する（確認ダイアログを通す）
  await page.getByRole('button', { name: '食費 -2,000円を編集' }).click();
  await page.getByRole('button', { name: 'この取引を削除' }).click();
  const confirm = page.getByRole('dialog', { name: '取引を削除' });
  await confirm.getByRole('button', { name: '削除' }).click();
  await expect(page.getByRole('button', { name: '食費 -2,000円を編集' })).toHaveCount(0);

  // 再読み込みしても戻ってこない（Firestore から消えている）
  await page.reload();
  await expect(page.getByRole('button', { name: 'メニュー' })).toBeVisible();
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
  for (const key of ['1', '2', '3', '00']) await keypad.getByRole('button', { name: key, exact: true }).click();
  await keypad.getByRole('button', { name: '消す' }).click();
  await expect(form.getByLabel('金額', { exact: true })).toHaveValue('1,230');
  // 既定の予算は10万円
  await expect(form.getByText('記録すると、今月はあと ¥98,770')).toBeVisible();

  // カテゴリを選ばずに保存しようとすると、選ぶよう促す
  await form.getByRole('button', { name: '記録する' }).click();
  await expect(form.getByText('カテゴリを選択してください')).toBeVisible();
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();

  // ホームの残りと内訳に反映される
  await expect(page.getByRole('region', { name: '今月あと使えるお金' })).toContainText('98,770');
  await page.getByRole('button', { name: '食費 ¥1,230。取引を見る' }).click();
  await expect(page.getByRole('button', { name: '食費 -1,230円を編集' })).toBeVisible();
});
