import { expect, test } from './fixtures/api.fixture';

for (const width of [320, 1024, 1536]) {
  test(`internal pages follow dashboard alignment at ${width}px`, async ({ page, mockApi, authenticateAs, userA }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi();
    await authenticateAs(userA);
    await page.route('**/regras-negocio', route => route.fulfill({ json:
      ['metas.mensais', 'investimentos.objetivos'].map(codigo => ({ codigo, efetiva: true }))
    }));
    let dashboard: number[] | undefined;
    for (const route of ['dashboard', 'receitas', 'despesas', 'disponivel', 'movimentacoes', 'metas', 'configuracao', 'investimento']) {
      await page.goto('/' + route);
      const header = page.locator('app-page-header header');
      await expect(header.locator('h1')).toBeVisible();
      await expect(page).toHaveURL(new RegExp('/' + route + '($|[?])'));
      const metrics = await header.evaluate(element => {
        const { x, y, width } = element.getBoundingClientRect();
        return { bounds: [x, y, width], overflow: element.scrollWidth - element.clientWidth };
      });
      dashboard ??= metrics.bounds;
      expect.soft(metrics.bounds[2], route).toBeLessThanOrEqual(1120);
      expect.soft(metrics.bounds, route).toEqual(dashboard);
      expect.soft(metrics.overflow, route).toBeLessThanOrEqual(1);
    }
  });
}
