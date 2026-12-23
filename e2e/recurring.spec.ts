import { expect, signUp, test } from './fixtures';

test('定期取引を登録し、編集して、削除できる', async ({ page, account }) => {
  await signUp(page, account);
  await page.goto('/settings');
  await page.getByRole('button', { name: '管理' }).click();
  await page.getByRole('button', { name: '新しく追加' }).click();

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

  await row.click();
  await editForm.getByRole('button', { name: 'この定期取引を削除' }).click();
  await page.getByRole('dialog', { name: '定期取引を削除' }).getByRole('button', { name: '削除' }).click();
  await expect(page.getByText('定期取引が登録されていません').first()).toBeVisible();
});
