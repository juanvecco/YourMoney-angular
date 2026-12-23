import { expect, test, consolidatedOrganizationFixture, organizationGroupFixture, organizationInvestmentFixture } from './fixtures/api.fixture';

for (const width of [1280, 390]) {
  test(`visão geral dos investimentos mantém o histórico e o progresso ao filtrar em ${width}px`,
    async ({ page, mockApi, authenticateAs, userA }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: width < 600 ? 'dark' : 'light' });
      await mockApi();
      await authenticateAs(userA);
      const reserva = organizationGroupFixture({ quantidadeInvestimentos: 2 });
      const liberdade = organizationGroupFixture({ id: 'g2', nome: 'Liberdade financeira', quantidadeInvestimentos: 3 });
      const objetivos = [
        { ...reserva, valorAlvo: 60000, valorAtualCarteira: 52500, percentualAlvoAtingido: 87.5 },
        { ...liberdade, valorAlvo: 100000, valorAtualCarteira: 31450, percentualAlvoAtingido: 31.45 },
      ];
      const ativos = [
        { nome: 'Tesouro Selic 2029', tipo: 'Tesouro Direto', tipoAtivo: 'RendaFixa', valorAtual: 32500, grupoObjetivo: reserva },
        { nome: 'CDB Liquidez Diária', tipo: 'Banco Inter', tipoAtivo: 'RendaFixa', valorAtual: 20000, grupoObjetivo: reserva },
        { nome: 'Fundo Horizonte', tipo: 'Multimercado', tipoAtivo: 'FundoInvestimento', valorAtual: 21200, grupoObjetivo: liberdade },
        { nome: 'PETR4', tipo: 'Petrobras', tipoAtivo: 'Acoes', valorAtual: 7550, grupoObjetivo: liberdade },
        { nome: 'ETF VOO', tipo: 'Vanguard S&P 500', tipoAtivo: 'Exterior', valorAtual: 2700, grupoObjetivo: liberdade },
      ];
      const distribuicaoPorTipoAtivo = [
        { tipoAtivo: 'RendaFixa', valorAtual: 52500, quantidadeInvestimentos: 2 },
        ...ativos.slice(2).map(({ tipoAtivo, valorAtual }) => ({ tipoAtivo, valorAtual, quantidadeInvestimentos: 1 })),
      ];
      const saldos = [45000, 52000, 56400, 55000, 57000, 64500, 68000, 72000, 71000, 77500, 81650, 83950];
      await page.route('**/regras-negocio', route => route.fulfill({ json: [{ codigo: 'investimentos.objetivos', efetiva: true }] }));
      await page.route('**/api/InvestimentoGrupos**', route => route.fulfill({ json:
        route.request().url().includes('/resumo') ? objetivos : [reserva, liberdade]
      }));
      await page.route('**/api/Investimento/painel/saldo-mensal', route => route.fulfill({ json:
        saldos.map((total, i) => ({ mes: `2026-${String(i + 1).padStart(2, '0')}-01`, total }))
      }));
      await page.route('**/api/Investimento/consolidado**', route => {
        const params = new URL(route.request().url()).searchParams;
        const itens = ativos.filter(a => (!params.has('tipoAtivo') || params.get('tipoAtivo') === a.tipoAtivo)
          && (!params.has('grupoObjetivoId') || params.get('grupoObjetivoId') === a.grupoObjetivo.id));
        return route.fulfill({ json: {
          ...consolidatedOrganizationFixture(itens.map(a => organizationInvestmentFixture({
            ...a, descricao: '', id: a.nome, grupoObjetivoId: a.grupoObjetivo.id,
          }))),
          totalInvestido: 83950, distribuicaoPorTipoAtivo,
        } });
      });

      await page.goto('/investimento');
      const evolucao = page.getByLabel('Resumo da carteira completa');
      const metas = page.locator('app-resumo-objetivos');
      const linhas = page.locator('app-lista-ativos article');
      await expect(evolucao).toContainText('2.300,00');
      await expect(linhas).toHaveCount(5);
      await expect(metas).toContainText('87,5%');
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ fullPage: true, path: testInfo.outputPath('carteira-' + width + '.png') });

      await evolucao.getByRole('button', { name: '12 meses' }).click();
      await expect(evolucao.locator('.grafico button')).toHaveCount(12);
      await page.getByRole('button', { name: 'Filtrar por Renda fixa' }).click();
      await expect(linhas).toHaveCount(2);
      await linhas.first().getByRole('button').click();
      await expect(linhas.first()).toContainText('38,7%');
      await expect(evolucao).toContainText('83.950,00');
      await expect(metas).toContainText('87,5%');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ fullPage: true, path: testInfo.outputPath('filtro-' + width + '.png') });

      await page.getByRole('button', { name: 'Limpar filtros' }).click();
      await metas.getByRole('button', { name: /Liberdade financeira/ }).click();
      await expect(linhas).toHaveCount(3);
      await expect(page.locator('#filtroObjetivo')).toHaveValue('g2');
      await expect(page.locator('.total-filtrado')).toContainText('31.450,00');
      await page.getByRole('button', { name: 'Ocultar valores' }).click();
      await expect(page.locator('.visao-investimentos')).not.toContainText(/R\$|%/);
      await expect(evolucao.locator('svg')).toHaveCount(0);
    });
}
