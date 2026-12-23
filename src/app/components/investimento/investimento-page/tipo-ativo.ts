import { TipoAtivoCodigo } from '../../../models/investimento.model';

export type FiltroTipoAtivo = TipoAtivoCodigo | 'naoClassificado' | 'todos';

interface ApresentacaoTipo {
  rotulo: string;
  icone: string;
  cor: string;
  exemplo: string;
  produto: string;
}

const apresentacao: Record<TipoAtivoCodigo, ApresentacaoTipo> = {
  RendaFixa: {
    rotulo: 'Renda fixa', icone: 'bi-bank', cor: 'var(--ym-success)',
    exemplo: 'Tesouro Selic, CDB ou LCI', produto: 'Tesouro Selic 2029'
  },
  Acoes: {
    rotulo: 'Ações', icone: 'bi-graph-up-arrow', cor: 'var(--ym-primary)',
    exemplo: 'PETR4 ou VALE3', produto: 'Ação preferencial'
  },
  FundoInvestimento: {
    rotulo: 'Fundos', icone: 'bi-pie-chart', cor: 'var(--ym-investment)',
    exemplo: 'FII, ETF ou multimercado', produto: 'Fundo imobiliário'
  },
  Exterior: {
    rotulo: 'Exterior', icone: 'bi-globe-americas', cor: 'light-dark(#355ab0, #92afff)',
    exemplo: 'Ações ou títulos no exterior', produto: 'Título do Tesouro americano'
  },
  Criptomoeda: {
    rotulo: 'Criptomoeda', icone: 'bi-currency-bitcoin', cor: 'var(--ym-warning)',
    exemplo: 'Bitcoin ou Ethereum', produto: 'Bitcoin'
  },
  Outros: {
    rotulo: 'Outros', icone: 'bi-grid', cor: 'light-dark(#aa456e, #f69cc3)',
    exemplo: 'Ouro físico ou imóveis', produto: 'Ouro físico'
  }
};

const semTipo = { rotulo: 'Não classificado', icone: 'bi-dash-circle', cor: 'var(--ym-muted)', produto: 'CDB ou fundo imobiliário' };

export const opcoesTipoAtivo = (Object.keys(apresentacao) as TipoAtivoCodigo[])
  .map(codigo => ({ codigo, ...apresentacao[codigo] }));

export function visualTipoAtivo(codigo?: TipoAtivoCodigo | null) {
  return (codigo && apresentacao[codigo]) || semTipo;
}
