import { expect, test } from './fixtures/api.fixture';

test('blurs the background only while the expense modal is open', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  await page.goto('/despesas');
  await page.getByRole('button', { name: /Nova despesa$/ }).click();

  const backdrop = page.locator('.modal-backdrop');
  const modal = page.locator('#modalDespesa');
  await expect(backdrop).toHaveCSS('backdrop-filter', /blur\([1-9]/);
  await expect(modal).toHaveCSS('filter', 'none');
  await modal.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(backdrop).toHaveCount(0);
  await expect(modal).not.toBeVisible();
});
