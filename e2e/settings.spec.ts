import { composeText, expect, signUp, test } from './fixtures';

test('カテゴリを追加し、サブカテゴリを足して、削除できる', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'カテゴリを追加' }).click();

  const addForm = page.getByRole('dialog', { name: '新しいカテゴリを追加' });
  await addForm.getByRole('textbox', { name: 'カテゴリ名', exact: true }).fill('ペット');
  for (const name of ['えさ', '病院', '保険', '用品', '']) {
    await addForm.getByRole('button', { name: 'サブカテゴリを追加' }).click();
    await addForm.getByLabel('サブカテゴリ名').last().fill(name);
  }
  const save = addForm.getByRole('button', { name: 'カテゴリを追加', exact: true });
  await save.click();
  await expect(addForm.getByText('名前が空のサブカテゴリがあります')).toBeInViewport();
  await addForm.getByRole('button', { name: 'サブカテゴリを削除' }).click();
  await save.click();
  await expect(addForm).toBeHidden();

  const row = page.getByRole('button', { name: 'ペットを編集' });
  await expect(row).toContainText('えさ、病院、保険、用品');

  // サブカテゴリが複数あると、役割の選択欄の位置の計算が終わらず、開いただけで画面が固まることがあった
  const editForm = page.getByRole('dialog', { name: 'カテゴリを編集' });
  for (let i = 0; i < 6; i++) {
    await row.click();
    await editForm.getByRole('button', { name: 'サブカテゴリを追加' }).click();
    await expect(editForm.getByLabel('サブカテゴリ名')).toHaveCount(5);
    await editForm.getByRole('button', { name: 'キャンセル' }).click();
    await expect(editForm).toBeHidden();
  }

  await row.click();
  await editForm.getByRole('button', { name: 'このカテゴリを削除' }).click();
  await editForm.getByRole('button', { name: '削除する' }).click();
  await expect(editForm).toBeHidden();
  await expect(row).toHaveCount(0);
});

test('予算は、日本語入力でも数字が重ならず、打っている途中の額を保存しない', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  const budget = page.getByRole('textbox', { name: '月間予算', exact: true });
  await expect(budget).toHaveValue('100,000');

  await budget.fill('');
  await composeText(page, ['1', '11', '115']);
  // 途中で止まっても保存しない（以前は 600ms で保存していた）
  await page.waitForTimeout(1000);
  await expect(page.getByText('保存しました')).toHaveCount(0);
  await budget.pressSequentially('000');
  await expect(budget).toHaveValue('115000');
  await budget.press('Enter');
  await expect(page.getByText('保存しました')).toBeVisible();
  await expect(budget).toHaveValue('115,000');

  // 空欄のまま離れると、保存済みの額に戻る
  await budget.fill('');
  await budget.blur();
  await expect(budget).toHaveValue('115,000');

  // 入力欄からほかの画面へ直接移っても保存する
  await budget.fill('120000');
  await page.getByRole('link', { name: 'ホーム' }).click();
  await expect(page.getByText('予算 12万円')).toBeVisible();
  await page.goto('/settings');
  await expect(budget).toHaveValue('120,000');
});

test('源泉徴収票の支払金額は、日本語入力でも数字が重ならない', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  await page.getByRole('combobox', { name: '支払金額を入力する年' }).click();
  await page.getByRole('option').first().click();
  const amount = page.getByRole('textbox', { name: /年の支払金額$/ });
  await amount.click();
  await composeText(page, ['4', '43', '432', '4321', '43210', '432100', '4321000']);
  await expect(amount).toHaveValue('4321000');
  await amount.blur();
  await expect(amount).toHaveValue('4,321,000');
  await page.getByRole('button', { name: '変更を保存' }).click();
  await expect(page.getByText('振り返りの額面に反映しました')).toBeVisible();
});

test('カードの名前を変えても、過去の取引とポイントがつながったままになる', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  await page.getByRole('button', { name: '支払方法を追加' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('textbox', { name: '名前', exact: true }).fill('旧カード');
  await form.getByLabel('ポイント還元率（%）').fill('2');
  await form.getByRole('button', { name: '支払方法を追加', exact: true }).click();
  await expect(page.getByRole('button', { name: '旧カードを編集' })).toContainText('還元率 2%');

  await page.goto('/');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await form.getByLabel('金額', { exact: true }).fill('10000');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByLabel('支払方法').selectOption('旧カード');
  await form.getByRole('button', { name: '食費に記録する' }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText('200pt')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: '旧カードを編集' }).click();
  await form.getByRole('textbox', { name: '名前', exact: true }).fill('新カード');
  await form.getByRole('button', { name: '変更を保存' }).click();
  await expect(page.getByText(/「旧カード」で記録した.*取引も「新カード」として扱います/)).toBeVisible();
  await expect(page.getByRole('button', { name: '新カードを編集' })).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('200pt')).toBeVisible();
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await form.getByRole('radio', { name: '食費' }).click();
  await expect(form.getByLabel('支払方法')).toHaveValue('新カード');

  await page.goto('/history');
  const row = page.getByRole('button', { name: '食費 -10,000円を編集' });
  await expect(row).toContainText('新カード');
  await row.click();
  await expect(form.getByLabel('支払方法')).toHaveValue('新カード');
  await expect(form.getByLabel('支払方法').locator('option', { hasText: '旧カード' })).toHaveCount(0);
});
