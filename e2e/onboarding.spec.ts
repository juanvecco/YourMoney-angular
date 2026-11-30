import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/identidade/metodos', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ google: false, apple: false })
  }));
});

for (const width of [320, 390]) {
  test(`short signup stays usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto('/cadastro');
    await expect(page.getByRole('heading', { name: 'Crie sua conta' })).toBeVisible();
    await expect(page.getByLabel('Seu nome')).toBeVisible();
    await expect(page.getByLabel('Seu e-mail')).toBeVisible();
    await expect(page.getByLabel('Criar senha')).toBeVisible();
    await expect(page.getByText('Onde ouviu falar da gente?')).toBeVisible();
    await expect(page.getByText('Passo 1 de 5')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Criar com Google' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Criar com Apple' })).toHaveCount(0);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(hasOverflow).toBe(false);
    await page.getByRole('button', { name: /Criar minha conta/ }).click();
    await expect(page.getByRole('alert')).toContainText('Informe um nome');
  });
}

test('signup preserves unanswered source and distinguishes explicit refusal', async ({ page }) => {
  let captured: Record<string, unknown> | null = null;
  await page.route('**/api/identidade/nova-conta', async route => {
    captured = route.request().postDataJSON();
    await route.fulfill({
      status: 400, contentType: 'application/json',
      body: JSON.stringify({ errors: { Mensagens: ['Falha temporária no cadastro.'] } })
    });
  });
  await page.goto('/cadastro');
  await page.getByLabel('Seu nome').fill('Maria');
  await page.getByLabel('Seu e-mail').fill('maria@example.test');
  await page.getByLabel('Criar senha').fill('Senha123');
  await page.getByLabel('Confirmar senha').fill('Senha123');
  await page.getByRole('button', { name: /Criar minha conta/ }).click();
  await expect(page.getByRole('alert')).toContainText('Falha temporária');
  expect(captured?.['objetivoInicial']).toBeUndefined();
  expect(captured?.['objetivosIniciais']).toBeUndefined();
  expect(captured?.['origemConhecimento']).toBeUndefined();
  await page.locator('#cadastroOrigem').selectOption('prefiro-nao-responder');
  await page.getByRole('button', { name: /Criar minha conta/ }).click();
  expect(captured?.['origemConhecimento']).toBe('prefiro-nao-responder');
});

test('valid and invalid invitations keep registration available', async ({ page }) => {
  await page.route('**/api/identidade/convites/validar?**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ valido: new URL(route.request().url()).searchParams.get('codigo') === 'VALID', motivo: 'Convite expirado.' })
  }));
  await page.goto('/cadastro?convite=VALID');
  await expect(page.getByText('Convite aplicado')).toBeVisible();
  await page.getByRole('button', { name: 'Tenho um convite' }).click();
  await expect(page.getByRole('heading', { name: 'Você recebeu um convite?' })).toBeFocused();
  await page.getByLabel('Link ou código do convite').fill('INVALID');
  await page.getByRole('button', { name: 'Usar convite' }).click();
  await expect(page.getByRole('alert')).toContainText('expirado');
  await page.getByRole('button', { name: 'Continuar sem convite' }).click();
  await expect(page.getByRole('heading', { name: 'Crie sua conta' })).toBeVisible();
});
