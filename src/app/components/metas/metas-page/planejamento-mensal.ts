import { MetaMensal, MetasMensaisResumo } from '../../../models/meta-mensal.model';

export const iconesMeta = [
  { nome: 'Reserva', icone: 'bi-shield-check', cor: 'var(--ym-success)', termos: /reserva|emergência|emergencia/i },
  { nome: 'Viagem', icone: 'bi-airplane', cor: 'var(--ym-investment)', termos: /viagem|viajar|férias|ferias|passagem/i },
  { nome: 'Casa', icone: 'bi-house-door', cor: 'var(--ym-primary)', termos: /casa|aluguel|apartamento|imóvel|imovel|moradia/i },
  { nome: 'Estudos', icone: 'bi-mortarboard', cor: 'var(--ym-warning)', termos: /curso|estudo|faculdade|escola|educaç/i },
  { nome: 'Carro', icone: 'bi-car-front', cor: 'var(--ym-primary)', termos: /carro|veículo|veiculo|automóvel/i },
  { nome: 'Saúde', icone: 'bi-heart-pulse', cor: 'var(--ym-danger)', termos: /saúde|saude|dentista|médico/i },
  { nome: 'Meta', icone: 'bi-bullseye', cor: 'var(--ym-investment)', termos: /.*/ }
];

export function visualMeta(nome: string, preferencia?: string) {
  return iconesMeta.find(item => item.icone === preferencia) ?? iconesMeta.find(item => item.termos.test(nome))!;
}

// A preferência só guarda o código do ícone, associado ao identificador único da meta.
export function preferenciaMeta(id: string): string {
  try { return localStorage.getItem('ym_meta_icone_' + id) ?? ''; }
  catch { return ''; }
}

export function salvarIconeMeta(id: string, icone: string): void {
  try {
    if (icone) localStorage.setItem('ym_meta_icone_' + id, icone);
    else localStorage.removeItem('ym_meta_icone_' + id);
  } catch { /* A identificação automática continua disponível. */ }
}

const centavos = (valor: number) => Math.round(valor * 100);

export function progressoMeta(meta: MetaMensal) {
  const planejado = centavos(meta.valorCalculado);
  const confirmado = centavos(meta.valorConfirmado ?? 0);
  const percentual = planejado > 0 ? confirmado * 100 / planejado : null;
  return {
    confirmado: confirmado / 100,
    falta: Math.max(0, planejado - confirmado) / 100,
    atingida: planejado > 0 && confirmado >= planejado,
    percentual,
    largura: Math.min(100, percentual ?? 0)
  };
}

export function planejamentoMensal(resumo: MetasMensaisResumo) {
  const receita = resumo.receitaElegivelMetas ?? resumo.receitaTotal;
  const planejado = centavos(resumo.valorTotalReservado);
  const progresso = resumo.metas.map(progressoMeta);
  const confirmado = progresso.reduce((soma, m) => soma + centavos(m.confirmado), 0);
  // Um excedente em uma meta não cobre a pendência de outra.
  const falta = progresso.reduce((soma, m) => soma + centavos(m.falta), 0);
  const percentual = planejado > 0 ? Math.max(0, planejado - falta) * 100 / planejado : null;
  const distribuicao = [
    { nome: 'Despesas', valor: resumo.despesaTotal, cor: 'var(--ym-danger)', icone: 'bi-arrow-up-right-circle' },
    { nome: 'Metas planejadas', valor: resumo.valorTotalReservado, cor: 'var(--ym-investment)', icone: 'bi-bullseye' },
    { nome: 'Saldo previsto', valor: resumo.saldoFinal, cor: resumo.saldoFinal < 0 ? 'var(--ym-danger)' : 'var(--ym-success)', icone: 'bi-wallet2' }
  ];
  return {
    receita, distribuicao, confirmado: confirmado / 100, falta: falta / 100, percentual,
    atingidas: progresso.filter(item => item.atingida).length,
    exibirBarra: receita > 0 && distribuicao.every(item => item.valor >= 0),
    excedente: Math.max(0, confirmado + falta - planejado) / 100
  };
}
