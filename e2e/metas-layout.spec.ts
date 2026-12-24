import { expect, test } from './fixtures/api.fixture';

function meta(nome: string, valorCalculado: number, valorConfirmado: number, percentualReceita?: number) {
  return {
    id: nome, nome, valorCalculado, valorConfirmado, valorRestante: valorCalculado - valorConfirmado,
    tipoDefinicao: percentualReceita ? 'Percentual' : 'Valor',
    valorMeta: percentualReceita ? null : valorCalculado, percentualReceita: percentualReceita ?? null
  };
}

for (const width of [1280, 1024, 390, 320]) {
  test(`Metas exibe o planejamento e preserva a privacidade em ${width}px`, async ({
    page, mockApi, authenticateAs, userA
  }, testInfo) => {
    await page.setViewportSize({ width, height: width > 640 ? 1024 : 1450 });
    await mockApi();
    await authenticateAs(userA);
    await page.addInitScript(theme => localStorage.setItem('ym_theme_v1', theme), width === 390 ? 'dark' : 'light');
    await page.route('**/regras-negocio', route => route.fulfill({ json:
      ['metas.mensais', 'investimentos.objetivos'].map(codigo => ({ codigo, efetiva: true }))
    }));
    await page.route('**/api/Metas/resumo**', route => route.fulfill({ json: {
      receitaTotal: 6000, receitaElegivelMetas: 6000, despesaTotal: 3000,
      valorTotalReservado: 1800, saldoFinal: 1200, alertas: [],
      metas: [meta('Reserva de emergência', 900, 750, 15), meta('Viagem', 450, 450),
        meta('Casa própria', 300, 200, 5), meta('Cursos', 150, 100)]
    }}));
    await page.goto('/metas');
    const tela = page.locator('app-metas-page');
    await expect(tela.getByRole('heading', { level: 1 })).toHaveText('Metas');
    await expect(tela.locator('.linha-meta')).toHaveCount(4);
    await expect(tela.locator('.anel')).toHaveText('83,3%');
    await expect(tela.locator('.indicadores b')).toHaveText(['R$ 300,00', '1 de 4']);
    await expect(tela.locator('.concluida')).toHaveText('100%');
    await expect(tela.locator('.bi-shield-check')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const cabeNaTela = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await cabeNaTela()).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('metas-' + width + '.png'), fullPage: true });
    await tela.getByRole('button', { name: /Cursos/ }).click();
    await tela.getByRole('button', { name: 'Editar meta' }).click();
    await expect(tela.getByLabel('Valor da meta')).toHaveValue('150');
    expect(await cabeNaTela()).toBe(true);
    await page.getByRole('button', { name: 'Ocultar valores' }).click();
    await expect(tela.locator('.anel, .linha-meta .progresso, .barra, input[name=valorMeta]')).toHaveCount(0);
    await expect(tela).not.toContainText('R$');
    await expect(tela).not.toContainText('%');
    await page.getByRole('button', { name: 'Mostrar valores' }).click();
    await tela.getByRole('button', { name: 'Mês anterior' }).click();
    await expect(tela.getByRole('button', { name: 'Nova meta', exact: true })).toBeVisible();
  });
}
