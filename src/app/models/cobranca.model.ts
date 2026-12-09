export interface CobrancaOferta {
  valor: number;
  moeda: 'BRL';
  periodicidade: string;
  forma: string;
  descricao: string;
  primeiraCobranca: string;
}

export interface CobrancaAssinatura {
  status: string;
  situacaoPagamento: string;
  valor: number;
  moeda: 'BRL';
  periodicidade: string;
  proximaCobranca: string | null;
  vencimentoPagamento: string | null;
  linkPagamento: string | null;
  podeCancelar: boolean;
}

export interface CobrancaResumo {
  cobrancaDisponivel: boolean;
  oferta: CobrancaOferta | null;
  assinatura: CobrancaAssinatura | null;
}

export interface CobrancaCheckout {
  checkoutUrl: string;
  status: string;
}

export interface CobrancaCancelamento {
  status: string;
  mensagem: string;
}
