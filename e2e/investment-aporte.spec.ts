import {
  consolidatedOrganizationFixture, expect, organizationInvestmentFixture, test,
} from './fixtures/api.fixture';

test('aporte atualiza um investimento existente após revisar o saldo e respeita a privacidade', async ({
  page, mockApi, authenticateAs, userA,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi();
  await authenticateAs(userA);
  const ativo = organizationInvestmentFixture();
  const encerrado = organizationInvestmentFixture({ id: 'encerrado', nome: 'Encerrado', ativo: false });
  const envios: unknown[] = [];
  await page.route('**/api/Investimento', route => route.fulfill({ json: [ativo, encerrado] }));
  await page.route('**/api/Investimento/consolidado**', route =>
    route.fulfill({ json: consolidatedOrganizationFixture([ativo]) }));
  await page.route('**/api/Investimento/investimento-reserva/aportes', route => {
    expect(route.request().method()).toBe('POST');
    envios.push(route.request().postDataJSON());
    if (envios.length === 1) {
      ativo['valorAtual'] = 100.1;
      return route.fulfill({ status: 409, json: {} });
    }
    ativo['valorAtual'] = 125.45;
    return route.fulfill({ json: ativo });
  });

  await page.goto('/investimento');
  const abrirAporte = async () => {
    await page.getByRole('button', { name: 'Novo investimento' }).click();
    await page.getByLabel('Adicionar dinheiro a um investimento existente').check();
    await page.locator('#alvoAporte').selectOption('investimento-reserva');
  };
  const valor = page.locator('#valorAporte');
  const saldos = page.locator('.aporte-saldos strong');
  const confirmar = page.getByRole('button', { name: 'Confirmar aporte' });
  await abrirAporte();
  await expect(page.locator('#alvoAporte option')).toHaveCount(2);
  await expect(confirmar).toBeDisabled();
  await valor.fill('0.001');
  await expect(confirmar).toBeDisabled();
  await valor.fill('25.35');
  await expect(saldos).toHaveText([/100,00/, /125,35/]);
  await confirmar.click();
  await expect(page.getByText(/O investimento mudou/)).toBeVisible();
  await expect(saldos).toHaveText([/100,10/, '—']);
  await expect(valor).toHaveValue('');
  await expect(confirmar).toBeDisabled();
  await valor.fill('25.35');
  await expect(saldos).toHaveText([/100,10/, /125,45/]);
  await confirmar.click();
  await expect(page.getByText('Aporte registrado')).toBeVisible();
  await page.getByRole('button', { name: 'Entendi' }).click();
  await expect(page.locator('app-lista-ativos article .saldo')).toHaveText([/125,45/]);
  expect(envios).toEqual([{ valor: 25.35, saldoEsperado: 100 }, { valor: 25.35, saldoEsperado: 100.1 }]);

  await page.getByRole('button', { name: 'Ocultar valores' }).click();
  await abrirAporte();
  await expect(page.locator('#modalInvestimento')).not.toContainText('125,45');
  await expect(saldos.first()).toHaveText('....');
  await expect(valor).toHaveValue('....');
  await expect(confirmar).toBeDisabled();
  await page.getByRole('button', { name: 'Exibir valores para preencher' }).click();
  await expect(saldos.first()).toContainText('125,45');
  await expect(valor).toHaveValue('');
  expect(envios).toHaveLength(2);
});
