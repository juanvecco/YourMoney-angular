import { expect, test } from './fixtures/api.fixture';

test('new expenses offer only expense types and keep their dependent categories', async ({ page, mockApi, authenticateAs, userA }) => {
  await mockApi();
  await authenticateAs(userA);
  const categorias = [
    ['lazer', 'Lazer e Entretenimento', null],
    ['essencial', 'Essencial', null],
    ['opcional', 'Não essenciais', null],
    ['pessoais', 'Pessoais', null],
    ['servicos', 'Serviços Básicos', null],
    ['alimentacao', 'Alimentação', 'essencial'],
    ['cinema', 'Cinema', 'opcional'],
  ].map(([id, descricao, categoriaPaiId]) => ({ id, descricao, categoriaPaiId, tipoMovimentacao: 'Despesa', tipoTransacao: 1 }));
  await page.route(/\/api\/Categoria$/i, route => route.fulfill({ json: categorias }));
  await page.goto('/despesas');
  await page.getByRole('button', { name: /Nova despesa$/ }).click();
  const tipo = page.locator('#despesa-tipo');
  const natureza = page.locator('#despesa-natureza');
  await expect(tipo.locator('option')).toHaveText(['Selecione', 'Essencial', 'Não essenciais']);
  await expect(tipo).toHaveValue('essencial');
  await expect(natureza).toHaveValue('alimentacao');
  await tipo.selectOption('opcional');
  await expect(natureza.locator('option')).toHaveText(['Selecione', 'Cinema']);
});
