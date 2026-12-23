import { expect, signUp, test } from './fixtures';

test('定期取引を登録し、編集して、削除できる', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  await page.getByRole('button', { name: '定期取引を追加' }).click();

  const form = page.getByRole('dialog', { name: '定期取引を追加' });
  await form.getByRole('button', { name: '登録する' }).click();
  await expect(form.getByText('実行日を選択してください')).toBeVisible();
  await form.getByLabel('金額', { exact: true }).fill('980');
  await form.getByLabel('名前').fill('動画サービス');
  await form.getByRole('radio', { name: '食費' }).click();
  await form.getByLabel('実行日').selectOption('31');
  await form.getByRole('button', { name: '登録する' }).click();
  await expect(form).toBeHidden();

  const row = page.getByRole('button', { name: '動画サービスを編集' });
  await expect(row).toContainText('¥980');
  await expect(row).toContainText('毎月31日');

  await row.click();
  const editForm = page.getByRole('dialog', { name: '定期取引を編集' });
  await editForm.getByLabel('金額', { exact: true }).fill('1280');
  await editForm.getByRole('button', { name: '変更を保存' }).click();
  await expect(editForm).toBeHidden();
  await expect(row).toContainText('¥1,280');

  // 止めたものは毎月の合計に入れない
  await expect(page.getByRole('region', { name: '定期取引' })).toContainText('毎月の合計¥1,280');
  await page.getByText('毎月の合計').scrollIntoViewIfNeeded();
  await page.locator('label').filter({ has: page.getByRole('switch', { name: '動画サービスを有効にする' }) }).last().click();
  await expect(page.getByRole('region', { name: '定期取引' })).toContainText('毎月の合計¥0');

  // 削除はその場で確かめる。やめれば消えない
  await row.click();
  const remove = editForm.getByRole('button', { name: 'この定期取引を削除' });
  await remove.click();
  await editForm.getByRole('button', { name: 'やめる' }).click();
  await remove.click();
  await editForm.getByRole('button', { name: '削除する' }).click();
  await expect(editForm).toBeHidden();
  await expect(row).toHaveCount(0);
  await expect(page.getByText('家賃やサブスクを登録すると')).toBeVisible();
});
