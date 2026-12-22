import { expect, test } from './fixtures/api.fixture';

const categorias = ['Salário', 'Rendimentos', 'Aulas particulares'].map((descricao, index) => ({
  id: `categoria-${index}`, descricao, tipoMovimentacao: 'Receita', tipoTransacao: 1, icone: 'outros',
}));

function receita(descricao: string, valor: number, categoria?: typeof categorias[number]) {
  return {
    id: descricao.replaceAll(' ', '-'), descricao, valor, data: '2026-12-05', mesReferencia: '2026-12-01',
    natureza: 'RendaDisponivel', consideraNasMetas: true, valorAbatidoEmDespesa: 0,
    idCategoria: categoria?.id ?? null, categoriaDescricao: categoria?.descricao ?? null,
    categoriaIcone: categoria?.icone ?? null,
  };
}

for (const width of [320, 1366]) {
  test(`identifica, filtra e oculta os valores das receitas por origem em ${width}px`, async ({
    page, mockApi, authenticateAs, userA,
  }) => {
    await page.setViewportSize({ width, height: 840 });
    await mockApi();
    await authenticateAs(userA);
    await page.route('**/api/Categoria', route => route.fulfill({ json: categorias }));
    await page.route('**/api/Receitas/por-referencia?*', route => route.fulfill({ json: [
      receita('Folha mensal', 3500, categorias[0]),
      receita('CDB', 150, categorias[1]),
      receita('Tesouro', 75, categorias[1]),
      receita('Matemática', 200, categorias[2]),
      receita('Pix recebido', 50),
    ] }));

    await page.goto('/receitas');
    const resumo = page.locator('app-resumo-origens');
    const itens = page.locator('.ym-revenue-item');
    await expect(itens).toHaveCount(5);
    for (const nome of [...categorias.map(c => c.descricao), 'Sem categoria']) {
      await expect(resumo).toContainText(nome);
      await expect(itens.filter({ hasText: nome }).first()).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const filtro = resumo.getByRole('button', { name: 'Filtrar por Rendimentos' });
    await expect(filtro).toContainText('225,00');
    await filtro.click();
    await expect(itens).toHaveCount(2);
    await expect(itens.filter({ hasText: 'CDB' })).toBeVisible();
    await expect(itens.filter({ hasText: 'Tesouro' })).toBeVisible();
    await filtro.click();
    await expect(itens).toHaveCount(5);

    await page.getByRole('button', { name: 'Ocultar valores' }).click();
    await expect(resumo).not.toContainText(/R\$|225,00/);
    await expect(itens.first()).toContainText('....');
    await page.getByRole('button', { name: 'Mostrar valores' }).click();
    await expect(filtro).toContainText('225,00');
  });
}

test('cria a categoria escolhida ao salvar e vincula a receita ao identificador retornado', async ({
  page, mockApi, authenticateAs, userA,
}) => {
  await mockApi();
  await authenticateAs(userA);
  const envios: unknown[] = [];
  const rendimento = categorias[1];
  await page.route('**/api/Categoria', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    envios.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: rendimento });
  });
  await page.route('**/api/Receitas', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    envios.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: receita('CDB', 150, rendimento) });
  });
  await page.goto('/receitas');
  await page.getByRole('button', { name: 'Nova receita', exact: true }).click();
  const modal = page.locator('#modalReceita');
  await modal.locator('#receita-descricao').fill('CDB');
  await modal.locator('#receita-valor').fill('150');
  const botao = modal.getByRole('button', { name: 'Rendimentos', exact: true });
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  expect(envios).toHaveLength(0);
  await modal.getByRole('button', { name: 'Salvar Receita' }).click();
  await expect(modal).not.toBeVisible();
  expect(envios).toEqual([
    expect.objectContaining({ descricao: 'Rendimentos', tipoMovimentacao: 'Receita' }),
    expect.objectContaining({ descricao: 'CDB', valor: 150, idCategoria: rendimento.id, natureza: 'RendaDisponivel' }),
  ]);
});

test('edita uma categoria personalizada e reutiliza Salário no celular', async ({
  page, mockApi, authenticateAs, userA,
}) => {
  await page.setViewportSize({ width: 320, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await mockApi();
  await authenticateAs(userA);
  const folha = receita('Folha', 800, categorias[2]);
  let criacoes = 0;
  await page.route('**/api/Categoria', route => {
    if (route.request().method() === 'POST') criacoes++;
    return route.fulfill({ json: categorias });
  });
  await page.route('**/api/Receitas/por-referencia?*', route => route.fulfill({ json: [folha] }));
  await page.route('**/api/Receitas/Folha', route => route.fulfill({ json: receita('Folha', 800, categorias[0]) }));
  await page.goto('/receitas');
  await page.getByRole('button', { name: 'Ver detalhes de Folha' }).click();
  await page.getByRole('button', { name: 'Editar receita' }).click();
  const modal = page.locator('#modalReceita');
  const seletor = modal.getByLabel('Outras categorias de receita');
  await expect(seletor).toHaveValue(categorias[2].id);
  const salario = modal.getByRole('button', { name: 'Salário', exact: true });
  await salario.click();
  await expect(salario).toHaveAttribute('aria-pressed', 'true');
  await expect(seletor).toHaveValue('');
  expect(await modal.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const pedido = page.waitForRequest(req => req.method() === 'PUT' && req.url().endsWith('/Receitas/Folha'));
  await modal.getByRole('button', { name: 'Salvar Receita' }).click();
  expect((await pedido).postDataJSON()).toMatchObject({ idCategoria: categorias[0].id, descricao: 'Folha' });
  expect(criacoes).toBe(0);
});

test('escolher Salário como origem não ativa o uso nos investimentos', async ({
  page, mockApi, authenticateAs, userA,
}) => {
  await mockApi();
  await authenticateAs(userA);
  await page.route('**/api/regras-negocio', route => route.fulfill({
    json: ['receitas.recorrencia', 'investimentos.renda-salarial'].map(codigo => ({ codigo, efetiva: true })),
  }));
  await page.goto('/receitas');
  await page.getByRole('button', { name: 'Nova receita recorrente' }).click();
  const modal = page.locator('#modalReceitaRecorrente');
  const atalho = modal.getByRole('button', { name: 'Salário', exact: true });
  await atalho.click();
  await expect(atalho).toHaveAttribute('aria-pressed', 'true');
  await expect(modal.getByLabel('Usar como salário nos investimentos')).not.toBeChecked();
  await atalho.click();
  await expect(atalho).toHaveAttribute('aria-pressed', 'false');
});
