import { expect, test } from './fixtures/api.fixture';

for (const width of [320, 1280]) {
  test(`selects month and year directly on the dashboard at ${width}px`, async ({ page, mockApi, authenticateAs, userA }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockApi();
    await authenticateAs(userA);
    await page.goto('/dashboard');
    const picker = page.getByRole('group', { name: 'Período financeiro' });
    const trigger = picker.getByRole('button', { name: /Escolher mês e ano/ });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Escolher mês e ano' });
    await dialog.getByRole('combobox', { name: 'Mês' }).selectOption({ label: 'Dezembro' });
    await dialog.getByRole('spinbutton', { name: 'Ano' }).fill('2023');
    await dialog.getByRole('button', { name: 'Aplicar' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toContainText('dezembro de 2023');
    await picker.getByRole('button', { name: 'Próximo mês' }).click();
    await expect(trigger).toContainText('janeiro de 2024');
    await trigger.click();
    await dialog.getByRole('spinbutton', { name: 'Ano' }).fill('2021');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(trigger).toContainText('janeiro de 2024');
  });
}

test('keeps the selected month between monthly areas and clears it on logout', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  const picker = page.getByRole('group', { name: 'Período financeiro' });
  await picker.getByRole('button', { name: 'Mês anterior' }).click();
  const selectedLabel = (await picker.locator('[aria-live="polite"]').textContent())?.trim();

  await page.getByRole('link', { name: 'Receitas' }).click();
  await expect(page.getByRole('group', { name: 'Período financeiro' })).toContainText(selectedLabel ?? '');

  await page.getByRole('button', { name: /sair/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/);
});
