import { expect, test } from './fixtures/api.fixture';

const destinos = ['Visão geral', 'Minha carteira', 'Movimentações', 'Rentabilidade', 'Proventos',
  'Reserva de emergência', 'Objetivos financeiros', 'Plano de aportes', 'Simuladores'];

for (const width of [1366, 320]) {
  test(`navega pelos submenus de investimentos em ${width}px`, async ({ page, mockApi, authenticateAs, userA }) => {
    await page.setViewportSize({ width, height: 640 });
    await mockApi();
    await authenticateAs(userA);
    await page.route('**/regras-negocio', route => route.fulfill({ json:
      ['metas.mensais', 'investimentos.objetivos'].map(codigo => ({ codigo, efetiva: true }))
    }));
    await page.goto('/dashboard');
    const abrir = async () => {
      if (width <= 980) await page.getByRole('button', { name: 'Abrir menu de navegação' }).click();
    };
    await abrir();
    const toggle = page.getByRole('button', { name: 'Submenus de Investimentos' });
    await toggle.click();
    const links = page.locator('#investimentos-menu a');
    await expect(links).toHaveText(destinos);
    for (const [index, nome] of destinos.entries()) {
      await links.nth(index).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(index ? nome : 'Investimentos');
      await abrir();
      await expect(links.nth(index)).toHaveAttribute('aria-current', 'page');
    }
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
}

test('respeita as regras de metas e objetivos', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  await page.route('**/regras-negocio', route => route.fulfill({ json: [] }));
  await page.goto('/investimento/carteira');
  await expect(page.locator('#investimentos-menu a')).toHaveCount(6);
  await page.goto('/investimento/aportes');
  await expect(page).toHaveURL(/configuracao.*regras/);
});
