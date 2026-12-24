export interface SecaoInvestimento {
  caminho: string;
  nome: string;
  icone: string;
  habilitada?: boolean;
  regras?: string[];
  indisponivel?: string;
}

const regrasAportes = ['metas.mensais', 'investimentos.objetivos'];

export const secoesInvestimento: SecaoInvestimento[] = [
  { caminho: '', nome: 'Visão geral', icone: 'bi-grid', habilitada: true },
  { caminho: 'carteira', nome: 'Minha carteira', icone: 'bi-wallet2', habilitada: true },
  { caminho: 'movimentacoes', nome: 'Movimentações', icone: 'bi-arrow-left-right', regras: regrasAportes },
  { caminho: 'rentabilidade', nome: 'Rentabilidade', icone: 'bi-graph-up',
    indisponivel: 'O cálculo de rentabilidade ainda não está disponível. Você pode consultar a evolução do saldo na visão geral.' },
  { caminho: 'proventos', nome: 'Proventos', icone: 'bi-cash-coin',
    indisponivel: 'O acompanhamento de dividendos, juros e outros proventos ainda não está disponível.' },
  { caminho: 'reserva', nome: 'Reserva de emergência', icone: 'bi-shield-check' },
  { caminho: 'objetivos', nome: 'Objetivos financeiros', icone: 'bi-bullseye', regras: ['investimentos.objetivos'] },
  { caminho: 'aportes', nome: 'Plano de aportes', icone: 'bi-calendar-check', regras: regrasAportes },
  { caminho: 'simuladores', nome: 'Simuladores', icone: 'bi-calculator',
    indisponivel: 'As simulações de crescimento do patrimônio ainda não estão disponíveis.' },
];
