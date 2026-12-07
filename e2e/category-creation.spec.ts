import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const categories = [
  { id: 'type-essential', descricao: 'Essencial', tipoTransacao: 1, tipoMovimentacao: 'Despesa', icone: 'outros', categoriaPaiId: null },
  { id: 'nature-home', descricao: 'Moradia', tipoTransacao: 1, tipoMovimentacao: 'Despesa', icone: 'casa', categoriaPaiId: 'type-essential' },
];

async function openConfiguration(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright.test.token');
    localStorage.setItem('expires_at', String(Date.now() + 60 * 60 * 1000));
    localStorage.setItem('user_email', 'test@example.invalid');
    localStorage.setItem('username', 'Teste');
    localStorage.setItem('user_roles', '[]');
  });
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/Categoria/openfinance-defaults')) return route.fulfill({ status: 200, json: categories });
    if (url.pathname.endsWith('/Categoria')) return route.fulfill({ status: 200, json: categories });
    if (url.pathname.toLowerCase().includes('externalauth') && url.pathname.toLowerCase().includes('status')) {
      return route.fulfill({ status: 200, json: { googleAvailable: false, googleLinked: false } });
    }
    if (url.pathname.toLowerCase().includes('regra')) return route.fulfill({ status: 200, json: [] });
    return route.fulfill({ status: 200, json: [] });
  });
  await page.goto('/configuracao');
  await expect(page.getByRole('heading', { name: 'Minhas categorias' })).toBeVisible();
}

test('dialog supports keyboard focus, validation and returns focus to its opener', async ({ page }) => {
  await openConfiguration(page);
  const opener = page.getByRole('button', { name: 'Nova categoria' }).first();
  await opener.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog', { name: 'Nova categoria' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('#categoriaDescricao')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Fechar diálogo de categoria' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Salvar categoria' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Fechar diálogo de categoria' })).toBeFocused();

  await page.getByRole('button', { name: 'Salvar categoria' }).click();
  await expect(page.getByText('Informe um nome para a categoria.')).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(axe.violations.map(violation => violation.id), JSON.stringify(axe.violations, null, 2)).toEqual([]);

  await page.getByRole('button', { name: 'Fechar diálogo de categoria' }).click();
  await expect(opener).toBeFocused();
});

test('keeps entered category after API failure and announces an error', async ({ page }) => {
  await openConfiguration(page);
  await page.route('**/api/Categoria', async route => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 500, json: { message: 'failure' } });
    }
    return route.fulfill({ status: 200, json: categories });
  });
  await page.getByRole('button', { name: 'Nova categoria' }).first().click();
  await page.getByLabel('Nome da categoria').fill('Benefício mensal');
  await page.getByRole('button', { name: 'Receita Dinheiro que entrou' }).click();
  await page.getByRole('button', { name: 'Saúde' }).click();
  await page.getByRole('button', { name: 'Salvar categoria' }).click();

  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.locator('#categoriaDescricao')).toHaveValue('Benefício mensal');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('saves a revenue category and shows its persisted icon in the list', async ({ page }) => {
  await openConfiguration(page);
  const userCategories = [...categories];
  let sentPayload: Record<string, unknown> | null = null;
  await page.route('**/api/Categoria', async route => {
    if (route.request().method() === 'POST') {
      sentPayload = route.request().postDataJSON() as Record<string, unknown>;
      const created = { id: 'income-benefit', ...sentPayload };
      userCategories.push(created as typeof categories[number]);
      return route.fulfill({ status: 201, json: created });
    }
    return route.fulfill({ status: 200, json: userCategories });
  });

  await page.getByRole('button', { name: 'Nova categoria' }).first().click();
  await page.getByLabel('Nome da categoria').fill('Benefício mensal');
  await page.getByRole('button', { name: 'Receita Dinheiro que entrou' }).click();
  await page.getByRole('button', { name: 'Saúde' }).click();
  await expect(page.getByText('Benefício mensal', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Salvar categoria' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Receitas' })).toBeVisible();
  const savedCategory = page.locator('.ym-list-item').filter({ hasText: 'Benefício mensal' });
  await expect(savedCategory).toBeVisible();
  await expect(savedCategory.locator('i.bi-heart-pulse')).toBeVisible();
  expect(sentPayload).toMatchObject({
    descricao: 'Benefício mensal',
    tipoMovimentacao: 'Receita',
    icone: 'saude',
    categoriaPaiId: null,
  });
});

test('remains usable without horizontal overflow at mobile width in dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openConfiguration(page);
  await page.evaluate(() => { document.documentElement.dataset['theme'] = 'dark'; });
  await page.getByRole('button', { name: 'Nova categoria' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Nova categoria' });
  await expect(dialog).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    pageWidth: document.documentElement.scrollWidth,
    dialogWidth: document.querySelector<HTMLElement>('[role="dialog"]')!.clientWidth,
    dialogContentWidth: document.querySelector<HTMLElement>('[role="dialog"]')!.scrollWidth,
  }));
  expect(dimensions.pageWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.dialogContentWidth).toBeLessThanOrEqual(dimensions.dialogWidth);

  await page.getByRole('button', { name: 'Salvar categoria' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Salvar categoria' })).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(axe.violations.map(violation => violation.id), JSON.stringify(axe.violations, null, 2)).toEqual([]);
});
