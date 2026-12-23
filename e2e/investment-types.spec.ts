import { expect, test, consolidatedOrganizationFixture, organizationGroupFixture, organizationInvestmentFixture } from './fixtures/api.fixture';

const ativos = [
  { nome: 'Reserva de emergência', tipo: 'Tesouro Selic 2029', tipoAtivo: 'RendaFixa', valorAtual: 12500 },
  { nome: 'Petrobras', tipo: 'PETR4', tipoAtivo: 'Acoes', valorAtual: 3000 },
  { nome: 'Fundo imobiliário', tipo: 'FII', tipoAtivo: 'FundoInvestimento', valorAtual: 2500 },
  { nome: 'Aplicação antiga', tipo: 'CDB', tipoAtivo: null, valorAtual: 2000 },
];

for (const width of [320, 1366]) {
  test(`filtra a carteira por tipo e preserva a busca e a privacidade em ${width}px`, async ({
    page, mockApi, authenticateAs, userA,
  }) => {
    await page.setViewportSize({ width, height: 840 });
    await mockApi();
    await authenticateAs(userA);
    const distribuicao = ativos.map(({ tipoAtivo, valorAtual }) => ({ tipoAtivo, valorAtual, quantidadeInvestimentos: 1 }));
    await page.route('**/api/Investimento/consolidado**', route => {
      const params = new URL(route.request().url()).searchParams;
      const itens = ativos.filter(item => params.has('naoClassificado') ? !item.tipoAtivo :
        !params.has('tipoAtivo') || item.tipoAtivo === params.get('tipoAtivo'));
      return route.fulfill({ json: {
        ...consolidatedOrganizationFixture(itens.map(item => organizationInvestmentFixture({
          ...item, id: item.nome, grupoObjetivo: null, grupoObjetivoId: null,
        }))),
        totalInvestido: 20000, distribuicaoPorTipoAtivo: distribuicao,
        subtotaisPorTipoAtivo: distribuicao.filter(tipo => itens.some(i => i.tipoAtivo === tipo.tipoAtivo)),
      } });
    });
    await page.goto('/investimento/carteira');
    const resumo = page.getByRole('region', { name: 'Carteira por tipo' });
    const itens = page.locator('.ym-list-item');
    const busca = page.getByRole('searchbox', { name: 'Buscar investimentos' });
    const seletor = page.locator('#filtroTipoAtivo');
    const rendaFixa = resumo.getByRole('button', { name: 'Filtrar por Renda fixa' });
    const semTipo = resumo.getByRole('button', { name: 'Filtrar por Não classificado' });
    await expect(itens).toHaveCount(4);
    await expect(rendaFixa).toContainText('12.500,00');
    await expect(rendaFixa).toContainText('62,5%');
    await expect(itens.first().locator('.bi-bank')).toBeVisible();
    await expect(itens.last()).toContainText('Não classificado');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await busca.fill('aplicacao');
    await semTipo.click();
    await expect(seletor).toHaveValue('naoClassificado');
    await expect(page.locator('.total-filtrado')).toContainText('2.000,00');
    await expect(busca).toHaveValue('aplicacao');
    await expect(itens).toHaveCount(1);
    await expect(itens.first()).toContainText('CDB');
    await rendaFixa.click();
    await expect(page.locator('.total-filtrado')).toContainText('12.500,00');
    await expect(page.getByText('Nenhum investimento corresponde à busca.')).toBeVisible();
    await rendaFixa.click();
    await expect(seletor).toHaveValue('todos');
    await expect(busca).toHaveValue('aplicacao');
    await expect(itens).toHaveCount(1);
    await busca.clear();
    await expect(itens).toHaveCount(4);
    await seletor.selectOption('Acoes');
    await expect(resumo.getByRole('button', { name: 'Filtrar por Ações' })).toHaveAttribute('aria-pressed', 'true');
    await expect(itens).toHaveCount(1);
    await expect(itens.first()).toContainText('Petrobras');
    await expect(rendaFixa).toContainText('62,5%');
    await resumo.getByRole('button', { name: 'Ver todos' }).click();
    await expect(itens).toHaveCount(4);
    await page.getByRole('button', { name: 'Ocultar valores' }).click();
    await expect(resumo).not.toContainText(/R\$|%/);
    await expect(resumo.locator('.barra')).toHaveCount(0);
    await expect(itens.first()).toContainText('....');
    await page.getByRole('button', { name: 'Mostrar valores' }).click();

    await itens.first().getByRole('button', { name: /Detalhes de/ }).click();
    await itens.first().getByRole('button', { name: 'Editar investimento' }).click();
    const modal = page.locator('#modalInvestimento');
    const tipos = modal.getByRole('group', { name: 'Tipo de ativo (opcional)' });
    await expect(tipos.getByRole('button')).toHaveCount(6);
    await expect(tipos.getByRole('button', { name: 'Renda fixa' })).toHaveAttribute('aria-pressed', 'true');
    await expect(tipos).toContainText('Tesouro Selic');
    await expect(tipos).toContainText('Bitcoin');
    await expect(modal).toHaveClass(/show/);
    const cripto = tipos.getByRole('button', { name: 'Criptomoeda' });
    await cripto.click();
    await expect(cripto).toHaveAttribute('aria-pressed', 'true');
    await expect(tipos.locator('[aria-pressed="true"]')).toHaveCount(1);
    expect(await modal.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(width);
    await cripto.click();
    await expect(tipos.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(modal.locator('#modalidadeInvestimento')).toHaveValue('Tesouro Selic 2029');
    await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(modal).toBeHidden();
    await page.getByRole('button', { name: 'Novo investimento' }).click();
    await expect(tipos.locator('[aria-pressed="true"]')).toHaveCount(0);
    await tipos.getByRole('button', { name: 'Renda fixa' }).click();
    await expect(modal.locator('#modalidadeInvestimento')).toHaveValue('');
    await expect(modal.locator('#modalidadeInvestimento')).toHaveAttribute('placeholder', /Tesouro Selic/);
    await expect(modal.getByRole('button', { name: 'Salvar Investimento' })).toBeInViewport();
  });
}

test('separa a parcela de um objetivo da carteira completa mesmo sem resultados', async ({
  page, mockApi, authenticateAs, userA,
}) => {
  await page.setViewportSize({ width: 1024, height: 820 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await mockApi();
  await authenticateAs(userA);
  await page.route('**/regras-negocio', route => route.fulfill({ json: [{ codigo: 'investimentos.objetivos', efetiva: true }] }));
  await page.route('**/api/InvestimentoGrupos**', route => route.fulfill({
    json: route.request().url().includes('/resumo') ? [] : [organizationGroupFixture()],
  }));
  const reserva = { grupoObjetivoId: 'grupo-reserva', nomeObjetivo: 'Reserva de emergência', destino: 'João', valorAlocado: 40 };
  const viagem = { grupoObjetivoId: 'grupo-viagem', nomeObjetivo: 'Viagem', destino: 'Ana', valorAlocado: 60 };
  const rendaFixa = { tipoAtivo: 'RendaFixa', nome: 'Renda fixa', valorAtual: 100, quantidadeInvestimentos: 1 };
  const acoes = { tipoAtivo: 'Acoes', nome: 'Ações', valorAtual: 300, quantidadeInvestimentos: 1 };
  await page.route('**/api/Investimento/consolidado**', route => {
    const params = new URL(route.request().url()).searchParams;
    const porObjetivo = params.get('grupoObjetivoId') === 'grupo-reserva';
    const semResultado = porObjetivo && params.get('tipoAtivo') === 'Acoes';
    const itens = [organizationInvestmentFixture({ alocacoesObjetivos: [reserva, viagem] })];
    if (!porObjetivo) itens.push(organizationInvestmentFixture({ ...ativos[1], id: 'i2', valorAtual: 300, grupoObjetivoId: null, grupoObjetivo: null }));
    return route.fulfill({ json: {
      ...consolidatedOrganizationFixture(semResultado ? [] : itens),
      totalInvestido: 400, totalFiltrado: semResultado ? 0 : porObjetivo ? 40 : 400,
      distribuicaoPorTipoAtivo: [rendaFixa, acoes],
      subtotaisPorTipoAtivo: semResultado ? [] : porObjetivo ? [rendaFixa] : [rendaFixa, acoes],
      subtotaisPorGrupo: semResultado ? [] : [reserva, viagem].map(item => ({
        grupoObjetivoId: item.grupoObjetivoId, nome: item.nomeObjetivo, valorAtual: item.valorAlocado, quantidadeInvestimentos: 1,
      })),
    } });
  });
  await page.goto('/investimento/carteira');
  await page.locator('#filtroObjetivo').selectOption('grupo-reserva');
  await expect(page.locator('.total-filtrado')).toContainText('40,00');
  await expect(page.locator('.ym-list-item')).toContainText('João');
  const tipos = page.getByRole('region', { name: 'Carteira por tipo' });
  await expect(tipos.getByRole('button', { name: 'Filtrar por Renda fixa' })).toContainText('25%');
  await expect(tipos).toContainText('400,00');
  expect(await page.locator('app-subtotais-investimentos strong').evaluateAll(valores =>
    valores.every(valor => valor.clientHeight <= parseFloat(getComputedStyle(valor).lineHeight) + 1)
  )).toBe(true);
  await tipos.getByRole('button', { name: 'Filtrar por Ações' }).click();
  await expect(page.getByText('Nenhum investimento corresponde aos filtros selecionados.')).toBeVisible();
  await expect(tipos).toContainText('400,00');
  await tipos.getByRole('button', { name: 'Ver todos' }).click();
  await expect(page.locator('.total-filtrado')).toContainText('40,00');
  await expect(page.locator('#filtroObjetivo')).toHaveValue('grupo-reserva');
});
