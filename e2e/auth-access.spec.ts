import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures/api.fixture';

const authResponse = {
  data: {
    accessToken: 'access-token-e2e',
    expiresIn: 3600,
    usuarioToken: { id: 'user-e2e', nome: 'Maria', email: 'maria@example.test', claims: [], roles: [] },
  },
};

test('shows the public landing sections and navigation anchors', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Veja quanto entrou/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Criar minha conta' }).first()).toHaveAttribute('href', '/cadastro');
  await page.getByRole('link', { name: 'Como funciona' }).click();
  await expect(page).toHaveURL(/#como-funciona$/);
  await expect(page.locator('#como-funciona')).toBeVisible();
  await page.getByRole('link', { name: 'Segurança' }).click();
  await expect(page).toHaveURL(/#seguranca$/);
  await expect(page.locator('#seguranca')).toContainText('Conexão é opcional');
});

test('uses the shared public access shell on every account route', async ({ page }) => {
  for (const route of ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha']) {
    await page.goto(route);
    await expect(page.locator('.public-auth-layout')).toBeVisible();
    await expect(page.locator('.auth-brand-panel')).toBeVisible();
    await expect(page.locator('.auth-public-footer')).toBeVisible();
    await expect(page.locator('app-menu')).toBeHidden();
    await expect(page.locator('app-footer')).toBeHidden();
  }
});

test('keeps public landing and access screens free of serious accessibility violations', async ({ page }) => {
  for (const route of ['/', '/login', '/cadastro', '/recuperar-senha', '/redefinir-senha']) {
    await page.goto(route);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical');
    expect(blocking, `${route}: ${blocking.map(item => item.id).join(', ')}`).toEqual([]);
  }
});

test('fits public pages at the 320 px minimum viewport without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const route of ['/', '/login', '/cadastro', '/recuperar-senha', '/redefinir-senha']) {
    await page.goto(route);
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflows, `${route} must fit 320 px`).toBe(false);
  }
});

test('requires legal acceptance before registration can be submitted', async ({ page, mockApi }) => {
  await mockApi();
  let registrationRequests = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/identidade/nova-conta')) registrationRequests += 1;
  });
  await page.goto('/cadastro');
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByText('Aceite os termos e a política para continuar.')).toBeVisible();
  expect(registrationRequests).toBe(0);
});

test('shows a neutral password recovery confirmation', async ({ page, mockApi }) => {
  await mockApi();
  await page.route('**/api/identidade/esqueci-minha-senha', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    json: { data: { mensagem: 'Se a conta existir, enviaremos as instruções.' } },
  }));
  await page.goto('/recuperar-senha');
  await page.getByLabel('E-mail').fill('maria@example.test');
  await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
  await expect(page.getByRole('status')).toContainText('Se a conta existir');
});

test('returns to the requested protected page after login', async ({ page, mockApi }) => {
  await mockApi();
  await page.route('**/api/identidade/autenticar', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    json: authResponse,
  }));
  await page.goto('/investimento');
  await expect(page).toHaveURL(/\/login\?returnUrl=%2Finvestimento$/);
  await page.getByLabel('E-mail').fill('maria@example.test');
  await page.locator('#loginSenha').fill('Senha123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/investimento$/);
});
