import { expect, signUp, test } from './fixtures';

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
