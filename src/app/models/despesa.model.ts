export interface Despesa {
  id: string;
  data: string;
  mesReferencia?: string;
  descricao: string;
  valor: number;
  idContaFinanceira: string;
  idCategoria: string;
  parcelamentoId?: string | null;
  numeroParcela?: number | null;
  totalParcelas?: number | null;
  valorTotalParcelamento?: number | null;
  valorReembolsado?: number;
  valorLiquido?: number;
  possuiReembolso?: boolean;
  conferida?: boolean;
}

export interface ContaFinanceira {
  id: string;
  descricao: string;
  dataCriacao?: string;
  podeRemover?: boolean;
  carteiraId?: string;
}

export interface Categoria {
  id: string;
  descricao: string;
  tipoTransacao: number;
  tipoMovimentacao?: TipoMovimentacaoCategoria;
  icone?: CategoriaIcone;
  categoriaPaiId?: string | null;
}

export type TipoMovimentacaoCategoria = 'Despesa' | 'Receita';
export type CategoriaIcone = 'casa' | 'saude' | 'alimentacao' | 'transporte' | 'outros';

export interface CriarDespesaRequest {
  descricao: string;
  valor: number;
  data: string;
  mesReferencia: string;
  idContaFinanceira: string;
  idCategoria: string;
}

export interface CriarDespesaResponse extends Despesa {
  mesReferencia: string;
}

export interface ConsultaDespesasRequest {
  mes: number;
  ano: number;
  idContaFinanceira?: string;
  idTipoDespesa?: string;
  idNaturezaDespesa?: string;
  busca?: string;
  pagina?: number;
  tamanhoPagina?: number;
}

export interface ConsultaDespesasResponse {
  itens: Despesa[];
  paginaAtual: number;
  tamanhoPagina: number;
  totalResultados: number;
  totalPaginas: number;
  valorTotalFiltrado: number;
  totaisPorConta: ConsultaDespesasTotalPorConta[];
}

export interface ConsultaDespesasTotalPorConta {
  idContaFinanceira: string;
  valor: number;
}

export interface AtualizarDespesaRequest extends CriarDespesaRequest {
  id: string;
}

export interface CriarParcelamentoRequest {
  descricao: string;
  valorTotal: number;
  dataInicial: string;
  mesReferenciaInicial: string;
  quantidadeParcelas: number;
  idContaFinanceira: string;
  idCategoria: string;
}

export interface ParcelaDespesa extends Despesa {
  parcelamentoId: string;
  numeroParcela: number;
  totalParcelas: number;
  valorTotalParcelamento: number;
}

export interface CriarParcelamentoResponse {
  parcelamentoId: string;
  valorTotal: number;
  quantidadeParcelas: number;
  parcelas: ParcelaDespesa[];
}

export interface ParcelaPreview {
  numeroParcela: number;
  totalParcelas: number;
  valor: number;
  data: string;
  mesReferencia: string;
}
