import { expect, test } from './fixtures/api.fixture';

const destinos = ['Visão geral', 'Minha carteira'];
const desabilitadas = ['movimentacoes', 'rentabilidade', 'proventos', 'reserva', 'objetivos', 'aportes', 'simuladores'];

for (const width of [1366, 320]) {
  test(`navega pelos submenus de investimentos em ${width}px`, async ({ page, mockApi, authenticateAs, userA }) => {
    await page.setViewportSize({ width, height: 640 });
    await mockApi();
    await authenticateAs(userA);
    await page.route('**/regras-negocio', route => route.fulfill({ json:
      ['metas.mensais', 'investimentos.objetivos'].map(codigo => ({ codigo, efetiva: true }))
    }));
    await page.goto('/dashboard');
    if (width === 320) {
      const atalhos = page.locator('.ym-mobile-nav');
      await expect(atalhos.locator('a[href="/metas"]')).toBeVisible();
      expect(await atalhos.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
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

test('omitir a regra de metas remove o atalho sem alterar as seções disponíveis de investimentos', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  await page.route('**/regras-negocio', route => route.fulfill({ json: [] }));
  await page.goto('/investimento/carteira');
  await expect(page.locator('#investimentos-menu a')).toHaveText(destinos);
  await expect(page.locator('.ym-mobile-nav a[href="/metas"]')).toHaveCount(0);
});

test('redireciona URLs desabilitadas de investimentos mesmo com as regras ativas', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  await page.route('**/regras-negocio', route => route.fulfill({ json:
    ['metas.mensais', 'investimentos.objetivos'].map(codigo => ({ codigo, efetiva: true }))
  }));
  for (const caminho of desabilitadas) {
    await page.goto('/investimento/' + caminho);
    await expect(page).toHaveURL(/\/investimento$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Investimentos');
  }
  await page.goto('/movimentacoes');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Movimentações');
});
