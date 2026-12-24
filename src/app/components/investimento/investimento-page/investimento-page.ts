import { SaldosPorDestinoComponent } from './saldos-por-destino';
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, Optional, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { SecaoInvestimento } from '../secoes';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, Subject, Subscription, takeUntil } from 'rxjs';
import {
  AtualizarInvestimentoRequest,
  CriarInvestimentoRequest,
  Investimento,
  InvestimentoService
} from '../../../services/investimento';
import { AuthService } from '../../../services/auth.service';
import { ReceitaRecorrenteService } from '../../../services/receita-recorrente';
import { FiltroOrganizacaoInvestimentos, ReservaSalarial, SubtotalGrupoInvestimento, SubtotalTipoAtivoInvestimento, TIPOS_ATIVO, TipoAtivoCodigo } from '../../../models/investimento.model';
import { GrupoObjetivoInvestimento, GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { imagemSugeridaObjetivo, resolverImagemObjetivo } from '../../../models/objetivo-imagem';
import { SalarioElegivelInvestimento } from '../../../models/receita-recorrente.model';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { FinancialViewState, financialStateMessage } from '../../../models/financial-view-state.model';
import { InvestimentoGrupoService } from '../../../services/investimento-grupo';
import { FeedbackService } from '../../../services/feedback.service';
import { GrupoObjetivoDialogComponent } from '../grupo-objetivo-dialog/grupo-objetivo-dialog';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { EvolucaoCarteiraComponent } from './evolucao-carteira';
import { FiltrosCarteiraComponent } from './filtros-carteira';
import { ListaAtivosComponent } from './lista-ativos';
import { ResumoObjetivosComponent } from './resumo-objetivos';
import { PainelInvestimentosComponent } from './painel-investimentos';
import { ResumoTiposAtivoComponent } from './resumo-tipos-ativo';
import { SeletorTipoAtivoComponent } from './seletor-tipo-ativo';
import { SubtotaisInvestimentosComponent } from './subtotais-investimentos';
import { FiltroTipoAtivo, visualTipoAtivo } from './tipo-ativo';
import { FinancialValueInputDirective } from '../../../directives/financial-value-input.directive';
import { OpenFinanceService } from '../../../services/openfinance';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import {
  PluggyDuplicateCandidate,
  PluggyTransactionPreview,
  PluggyInvestmentReconciliationRequest,
  PluggyInvestmentAsset,
  PluggyInvestmentAssetCandidate,
  PluggyInvestmentAssetsOverview,
  PluggyInvestmentAssetReconciliationRequest
} from '../../../models/pluggy.model';

interface InvestimentoForm {
  id: string;
  nome: string;
  descricao: string;
  tipo: string;
  quantidade: number;
  precoMedio: number;
  valorAtual: number;
  dataInvestimento: string;
  mesReferencia: string;
  receitaRecorrenteId: string | null;
  operacaoId: string;
  grupoObjetivoId: string | null;
  alocacoesObjetivos: AlocacaoObjetivoForm[];
  tipoAtivo: TipoAtivoCodigo | null;
  codigoAtivo: string;
  isin: string;
  precoUnitarioAtual: number | null;
}

interface AlocacaoObjetivoForm {
  grupoObjetivoId: string | null;
  destino: string;
  valorAlocado: number;
}

interface OpcaoReserva extends SalarioElegivelInvestimento {
  historica?: boolean;
}

@Component({
  selector: 'app-investimento-page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, FinancialValuePipe, FinancialValueInputDirective, PageHeaderComponent,
    ViewStateComponent, GrupoObjetivoDialogComponent, SaldosPorDestinoComponent, PainelInvestimentosComponent,
    EvolucaoCarteiraComponent, FiltrosCarteiraComponent, ListaAtivosComponent, ResumoObjetivosComponent,
    ResumoTiposAtivoComponent, SeletorTipoAtivoComponent, SubtotaisInvestimentosComponent],
  templateUrl: './investimento-page.html',
  styleUrls: ['./investimento-page.scss']
})
export class InvestimentoPageComponent implements OnInit, OnDestroy {
  @ViewChild(GrupoObjetivoDialogComponent) grupoDialog?: GrupoObjetivoDialogComponent;
  private destroy$ = new Subject<void>();
  private revisaoConsulta = 0;
  private readonly imagensObjetivoCarregadas = new Map<string, string | null>();
  private readonly imagensObjetivoEmCarregamento = new Set<string>();

  investimentos: Investimento[] = [];
  reservas: ReservaSalarial[] = [];
  salariosElegiveis: OpcaoReserva[] = [];
  totalInvestimentos = 0;
  consultaCarteira?: Date;

  totalFiltrado = 0;
  grupos: GrupoObjetivoInvestimento[] = [];
  objetivosResumo: GrupoObjetivoResumo[] = [];
  private subobjetivosExpandidos = new Set<string>();
  subtotaisPorGrupo: SubtotalGrupoInvestimento[] = [];
  subtotaisPorTipoAtivo: SubtotalTipoAtivoInvestimento[] = [];
  distribuicaoPorTipoAtivo: (SubtotalTipoAtivoInvestimento & { percentual: number })[] = [];
  filtroGrupo = 'todos';
  filtroTipo: FiltroTipoAtivo = 'todos';
  buscaInvestimentos = '';
  readonly tiposAtivo = TIPOS_ATIVO;
  readonly visualTipoAtivo = visualTipoAtivo;
  estadoCarregamento: FinancialViewState = 'loading';
  salvandoInvestimento = false;
  editando = false;
  carregandoSalarios = false;
  novoInvestimento = this.criarFormularioVazio();
  modoAporte = false;
  investimentosParaAporte: Investimento[] = [];
  aporteId = '';
  aporteValor: number | null = null;
  erroAporte = '';
  carregandoAportes = false;
  private consultaAportes?: Subscription;
  mostrarTransacoesOpenFinance = false;
  carregandoOpenFinance = false;
  erroOpenFinance: string | null = null;
  erroReconciliacaoOpenFinance: string | null = null;
  semConexaoOpenFinance = false;
  periodoOpenFinanceForaDaJanela = false;
  transacoesOpenFinance: PluggyTransactionPreview[] = [];
  revisaoSubstituicao: {
    transacao: PluggyTransactionPreview;
    candidata: PluggyDuplicateCandidate;
    descricao: string;
    valor: number;
    data: string;
  } | null = null;
  transacaoOpenFinanceParaCadastro: PluggyTransactionPreview | null = null;
  private confirmarDuplicidadeOpenFinance = false;
  private revisaoOpenFinance = 0;
  salvandoOpenFinance = false;
  mostrarAtivosOpenFinance = false;
  ativosOpenFinanceOverview: PluggyInvestmentAssetsOverview | null = null;
  ativoOpenFinanceContext: {
    ativo: PluggyInvestmentAsset;
    action: 'create' | 'replace';
    candidata?: PluggyInvestmentAssetCandidate;
    confirmPossibleDuplicate: boolean;
  } | null = null;

  get estadoCompartilhado(): FinancialViewState { return this.estadoCarregamento; }
  get mensagemEstado(): string {
    if (this.estadoCarregamento === 'emptyPeriod') return 'Cadastre seu primeiro investimento para acompanhar a carteira.';
    if (this.estadoCarregamento === 'emptyFilter') return 'Nenhum investimento corresponde aos filtros selecionados.';
    if (this.estadoCarregamento === 'loading') return 'Carregando investimentos...';
    if (this.estadoCarregamento === 'refreshing') return 'Atualizando investimentos...';
    return financialStateMessage(this.estadoCompartilhado, this.financialContext.period().date, 'investimentos');
  }

  readonly secao?: SecaoInvestimento;

  get exibeCarteira(): boolean {
    return !this.secao?.caminho || this.secao.caminho === 'carteira';
  }

  constructor(
    private investimentoService: InvestimentoService,
    private receitaRecorrenteService: ReceitaRecorrenteService,
    private authService: AuthService,
    private router: Router,
    private financialContext: FinancialNavigationContextService = new FinancialNavigationContextService(),
    private investimentoGrupoService: InvestimentoGrupoService = undefined!,
    private feedbackService: FeedbackService = new FeedbackService(),
    private openFinanceService: OpenFinanceService = undefined!,
    @Optional() private readonly regras: RegraNegocioService | null = null,
    @Optional() route?: ActivatedRoute,
    @Optional() readonly visibilidade: FinancialVisibilityService | null = null
  ) {
    this.secao = route?.snapshot.data['secao'];
    this.carregarGrupos();
    this.carregarResumoObjetivos();
    this.carregarInvestimentos();
  }

  ngOnInit(): void {
    this.regras?.carregar().pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.carregarGrupos();
        this.carregarResumoObjetivos();
      },
      error: () => {},
    });
  }

  regraAtiva(codigo: string): boolean {
    return this.regras?.estaAtiva(codigo) ?? true;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    for (const url of this.imagensObjetivoCarregadas.values()) {
      if (url) URL.revokeObjectURL(url);
    }
    this.imagensObjetivoCarregadas.clear();
  }

  carregarInvestimentos(): void {
    const revisao = ++this.revisaoConsulta;
    const tinhaDados = this.investimentos.length > 0;
    this.estadoCarregamento = tinhaDados ? 'refreshing' : 'loading';

    this.investimentoService.obterConsolidado(this.montarFiltro())
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: carteira => {
          if (revisao !== this.revisaoConsulta) return;
          this.investimentos = carteira.itens;
          this.reservas = carteira.reservas;
          this.totalInvestimentos = carteira.totalInvestido;
          this.consultaCarteira = new Date();
          this.totalFiltrado = carteira.totalFiltrado ?? carteira.totalInvestido;
          this.subtotaisPorGrupo = this.adicionarPercentuais(carteira.subtotaisPorGrupo ?? []);
          this.subtotaisPorTipoAtivo = carteira.subtotaisPorTipoAtivo ?? [];
          if (carteira.distribuicaoPorTipoAtivo || !this.filtrosAtivos) {
            this.distribuicaoPorTipoAtivo = this.adicionarPercentuais(carteira.distribuicaoPorTipoAtivo ?? this.subtotaisPorTipoAtivo);
          }
          this.estadoCarregamento = carteira.itens.length > 0 ? 'loadedWithData' : (this.filtrosAtivos ? 'emptyFilter' : 'emptyPeriod');
        },
        error: erro => {
          if (revisao !== this.revisaoConsulta) return;
          console.error('Erro ao carregar investimentos', erro);
          this.estadoCarregamento = tinhaDados ? 'stale' : 'loadError';
        }
      });
  }

  alternarOpenFinance(ativo: boolean): void {
    if (ativo && !this.regraAtiva('openfinance.visivel')) return;
    this.mostrarTransacoesOpenFinance = ativo;
    if (ativo) {
      this.carregarTransacoesOpenFinance();
      return;
    }
    ++this.revisaoOpenFinance;
    this.carregandoOpenFinance = false;
    this.erroOpenFinance = null;
    this.erroReconciliacaoOpenFinance = null;
    this.semConexaoOpenFinance = false;
    this.periodoOpenFinanceForaDaJanela = false;
    this.transacoesOpenFinance = [];
    this.revisaoSubstituicao = null;
  }

  alternarAtivosOpenFinance(ativo: boolean): void {
    if (ativo && !this.regraAtiva('investimentos.ativos-openfinance')) return;
    this.mostrarAtivosOpenFinance = ativo;
    if (ativo) {
      this.carregarAtivosOpenFinance();
      return;
    }
    ++this.revisaoOpenFinance;
    this.carregandoOpenFinance = false;
    this.erroOpenFinance = null;
    this.erroReconciliacaoOpenFinance = null;
    this.ativosOpenFinanceOverview = null;
    this.ativoOpenFinanceContext = null;
  }

  carregarAtivosOpenFinance(connectionId?: string, retryFailed = false): void {
    if (!this.mostrarAtivosOpenFinance || !this.openFinanceService) return;
    const revisao = ++this.revisaoOpenFinance;
    this.carregandoOpenFinance = true;
    this.erroOpenFinance = null;
    this.openFinanceService.obterAtivosInvestimentoPluggy(connectionId, retryFailed)
      .pipe(takeUntil(this.destroy$), finalize(() => {
        if (revisao === this.revisaoOpenFinance) this.carregandoOpenFinance = false;
      }))
      .subscribe({
        next: overview => {
          if (revisao !== this.revisaoOpenFinance || !this.mostrarAtivosOpenFinance) return;
          if (!overview || !Array.isArray(overview.connections) || !Array.isArray(overview.assets)) {
            this.ativosOpenFinanceOverview = null;
            this.erroOpenFinance = 'A API local devolveu um formato de dados inválido para os ativos. Reinicie a API atualizada e tente novamente.';
            return;
          }
          const anterior = this.ativosOpenFinanceOverview;
          const resultado = connectionId && anterior
            ? {
              ...overview,
              connections: [
                ...anterior.connections.filter(connection => connection.connectionId !== connectionId),
                ...overview.connections
              ],
              assets: [
                ...anterior.assets.filter(asset => asset.connectionId !== connectionId),
                ...overview.assets
              ]
            }
            : overview;
          this.ativosOpenFinanceOverview = resultado;
          this.semConexaoOpenFinance = resultado.connections.length === 0;
        },
        error: erro => {
          if (revisao !== this.revisaoOpenFinance) return;
          this.ativosOpenFinanceOverview = null;
          this.erroOpenFinance = this.mensagemErroOpenFinance(erro);
        }
      });
  }

  async vincularAtivoOpenFinance(ativo: PluggyInvestmentAsset, candidata: PluggyInvestmentAssetCandidate): Promise<void> {
    const confirmado = await this.feedbackService.confirm({
      kind: 'confirmation',
      title: 'Manter investimento e vincular?',
      message: `Os dados financeiros de “${candidata.name}” serão mantidos e associados à posição de ${ativo.name}. Código e ISIN ausentes serão preenchidos se o banco os informar.`,
      confirmLabel: 'Manter e vincular'
    });
    if (!confirmado) return;
    this.enviarReconciliacaoAtivoOpenFinance({
      connectionId: ativo.connectionId,
      externalInvestmentId: ativo.investmentId,
      snapshotToken: ativo.snapshotToken,
      action: 'link',
      targetInvestmentId: candidata.investmentId,
      expectedLocalName: candidata.name,
      expectedLocalValue: candidata.valorAtual
    });
  }

  async abrirCadastroAtivoOpenFinance(ativo: PluggyInvestmentAsset): Promise<void> {
    if (!ativo.canReconcile || ativo.linkedInvestmentId) return;
    let confirmPossibleDuplicate = false;
    if (ativo.candidates.length) {
      const confirmado = await this.feedbackService.confirm({
        kind: 'confirmation',
        title: 'Cadastrar novo ativo?',
        message: `Encontramos possíveis correspondências para “${ativo.name}”. Confira se ele já existe antes de criar outro.`,
        confirmLabel: 'Revisar e cadastrar'
      });
      if (!confirmado) return;
      confirmPossibleDuplicate = true;
    }
    this.abrirFormularioAtivoOpenFinance(ativo, 'create', undefined, confirmPossibleDuplicate);
  }

  abrirSubstituicaoAtivoOpenFinance(ativo: PluggyInvestmentAsset, candidata: PluggyInvestmentAssetCandidate): void {
    if (!ativo.canReconcile || !candidata.canReplace) return;
    this.abrirFormularioAtivoOpenFinance(ativo, 'replace', candidata);
  }

  cancelarCadastroOpenFinance(): void {
    this.ativoOpenFinanceContext = null;
    this.transacaoOpenFinanceParaCadastro = null;
    this.confirmarDuplicidadeOpenFinance = false;
    this.erroReconciliacaoOpenFinance = null;
  }

  private abrirFormularioAtivoOpenFinance(
    ativo: PluggyInvestmentAsset,
    action: 'create' | 'replace',
    candidata?: PluggyInvestmentAssetCandidate,
    confirmPossibleDuplicate = false
  ): void {
    this.erroReconciliacaoOpenFinance = null;
    this.ativoOpenFinanceContext = { ativo, action, candidata, confirmPossibleDuplicate };
    this.transacaoOpenFinanceParaCadastro = null;
    this.editando = false;
    const dataCompra = ativo.purchaseDate ? this.dataCivilOpenFinance(ativo.purchaseDate) : '';
    const mesAtual = new Date().toISOString().substring(0, 7);
    const quantidade = ativo.quantity ?? candidata?.quantidade ?? 0;
    const precoMedioSugerido = candidata?.precoMedio
      ?? (ativo.originalAmount && ativo.quantity ? ativo.originalAmount / ativo.quantity : 0);
    this.novoInvestimento = {
      ...this.criarFormularioVazio(),
      id: action === 'replace' ? candidata?.investmentId ?? '' : '',
      nome: candidata?.name || ativo.name,
      descricao: candidata?.descricao || ativo.name,
      tipo: candidata?.type || ativo.subtype || ativo.type || '',
      quantidade,
      precoMedio: precoMedioSugerido,
      valorAtual: ativo.balance,
      codigoAtivo: candidata?.code || ativo.code || '',
      isin: candidata?.isin || ativo.isin || '',
      precoUnitarioAtual: ativo.currentUnitQuote ?? candidata?.precoUnitarioAtual ?? null,
      dataInvestimento: action === 'replace' && candidata?.dataInvestimento
        ? candidata.dataInvestimento.substring(0, 10) : dataCompra,
      mesReferencia: action === 'replace' && candidata?.mesReferencia
        ? candidata.mesReferencia.substring(0, 7) : dataCompra ? dataCompra.substring(0, 7) : mesAtual,
      receitaRecorrenteId: candidata?.receitaRecorrenteId ?? null,
      grupoObjetivoId: candidata?.grupoObjetivoId ?? null,
      tipoAtivo: (candidata?.tipoAtivo as TipoAtivoCodigo | null) ?? null
    };
    const investimentoLocal = action === 'replace'
      ? this.investimentos.find(item => item.id === candidata?.investmentId)
      : undefined;
    const origem = investimentoLocal ?? { ...candidata, valorAtual: candidata?.valorAtual ?? ativo.balance };
    this.novoInvestimento.alocacoesObjetivos = this.distribuirAlocacoes(this.lerAlocacoes(origem), ativo.balance);
    this.novoInvestimento.grupoObjetivoId = this.novoInvestimento.alocacoesObjetivos.length === 1
      ? this.novoInvestimento.alocacoesObjetivos[0].grupoObjetivoId
      : null;
    this.carregarSalariosElegiveis();
    this.mostrarModal(document.getElementById('modalInvestimento'));
  }

  private enviarReconciliacaoAtivoOpenFinance(request: PluggyInvestmentAssetReconciliationRequest): void {
    if (!this.openFinanceService || this.salvandoOpenFinance) return;
    this.salvandoOpenFinance = true;
    this.erroReconciliacaoOpenFinance = null;
    this.openFinanceService.reconciliarAtivoInvestimentoPluggy(request)
      .pipe(takeUntil(this.destroy$), finalize(() => this.salvandoOpenFinance = false))
      .subscribe({
        next: () => {
          this.cancelarCadastroOpenFinance();
          if (request.action !== 'link') {
            this.fecharModal();
          }
          this.carregarInvestimentos();
          if (request.action !== 'link') this.carregarResumoObjetivos();
          this.carregarAtivosOpenFinance();
          void this.feedbackService.success(
            request.action === 'link' ? 'Ativo vinculado'
              : request.action === 'replace' ? 'Investimento atualizado' : 'Investimento cadastrado',
            request.action === 'link' ? 'Dados financeiros mantidos. Identificadores ausentes foram completados quando disponíveis no banco.'
              : 'A posição revisada foi associada à carteira.'
          );
        },
        error: erro => {
          this.erroReconciliacaoOpenFinance = this.extrairMensagemErro(erro);
          if ((erro as HttpErrorResponse)?.status === 409) this.carregarAtivosOpenFinance();
        }
      });
  }

  carregarTransacoesOpenFinance(): void {
    if (!this.mostrarTransacoesOpenFinance || !this.openFinanceService) return;
    const revisao = ++this.revisaoOpenFinance;
    const periodo = this.financialContext.period().date;
    const inicio = `${periodo.getFullYear()}-${String(periodo.getMonth() + 1).padStart(2, '0')}-01`;
    const ultimoDia = new Date(periodo.getFullYear(), periodo.getMonth() + 1, 0).getDate();
    const fim = `${periodo.getFullYear()}-${String(periodo.getMonth() + 1).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`;
    const limite = new Date();
    limite.setDate(limite.getDate() - 30);
    this.periodoOpenFinanceForaDaJanela = new Date(`${fim}T23:59:59`) < limite;
    this.carregandoOpenFinance = true;
    this.erroOpenFinance = null;
    this.semConexaoOpenFinance = false;
    this.openFinanceService.obterVisaoGeralPluggy({ from: inicio, to: fim, targetType: 'investment' })
      .pipe(takeUntil(this.destroy$), finalize(() => {
        if (revisao === this.revisaoOpenFinance) this.carregandoOpenFinance = false;
      }))
      .subscribe({
        next: overview => {
          if (revisao !== this.revisaoOpenFinance || !this.mostrarTransacoesOpenFinance) return;
          this.semConexaoOpenFinance = overview.accounts.length === 0;
          this.transacoesOpenFinance = overview.transactions;
          this.revisaoSubstituicao = null;
        },
        error: erro => {
          if (revisao !== this.revisaoOpenFinance) return;
          this.transacoesOpenFinance = [];
          this.erroOpenFinance = this.mensagemErroOpenFinance(erro);
        }
      });
  }

  private mensagemErroOpenFinance(erro: unknown): string {
    const http = erro as HttpErrorResponse & { error?: { code?: string; message?: string } };
    if (http.status === 200 && http.error instanceof SyntaxError) {
      return 'O servidor local devolveu a página web no lugar dos dados. Reinicie a API local atualizada e tente novamente.';
    }
    if (http.status === 404 && http.error?.code === 'api_route_not_found') {
      return 'A API local não reconheceu a rota de ativos. Reinicie a API local atualizada e tente novamente.';
    }
    if (http.status === 503 && http.error?.code === 'schema_migration_required') {
      return http.error.message ?? 'O banco precisa da migration OpenFinanceInvestmentAssets para consultar posições.';
    }
    if (http.status === 503) return 'Meu Pluggy ainda não está configurado no servidor. Peça a configuração e tente novamente.';
    if (http.status === 409) return 'A autorização do banco expirou. Renove o acesso na área Open Finance e atualize as posições.';
    if (http.status === 403) return 'A autorização não permite consultar estas posições de investimento. Verifique a conexão do banco.';
    if ([0, 502, 504].includes(http.status)) return 'Não foi possível consultar as posições de investimento agora. Tente novamente em instantes.';
    return http.error?.message ?? 'Não foi possível carregar as posições de investimento Open Finance.';
  }

  podeTentarNovamenteAtivosOpenFinance(conexao: { retryAfterAt?: string | null }): boolean {
    if (this.carregandoOpenFinance) return false;
    if (!conexao.retryAfterAt) return true;
    const retryAfter = new Date(conexao.retryAfterAt).getTime();
    return !Number.isFinite(retryAfter) || Date.now() >= retryAfter;
  }

  formatarDataHoraOpenFinance(valor: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short'
    }).format(new Date(valor));
  }

  mensagemFalhaAtivosOpenFinance(conexao: { lastSuccessAt: string | null; message: string | null }): string {
    if (conexao.message) return conexao.message;
    return conexao.lastSuccessAt
      ? 'A consulta falhou. As últimas posições válidas continuam visíveis como desatualizadas.'
      : 'A consulta falhou e ainda não há posições válidas para exibir.';
  }

  valorTransacaoOpenFinance(transacao: PluggyTransactionPreview): number {
    return transacao.suggestedAmountBrl ?? Math.abs(transacao.amount);
  }

  dataCivilOpenFinance(data: string | null | undefined): string {
    if (!data) return '';
    const instante = new Date(data);
    if (!Number.isFinite(instante.getTime())) return '';
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(instante);
    const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(parte => parte.type === tipo)?.value ?? '';
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
  }

  async vincularTransacaoOpenFinance(
    transacao: PluggyTransactionPreview,
    candidata: PluggyDuplicateCandidate
  ): Promise<void> {
    const confirmado = await this.feedbackService.confirm({
      kind: 'confirmation',
      title: 'Manter investimento e vincular?',
      message: `O investimento “${candidata.name || candidata.description}” não será alterado. A transação bancária será associada a ele.`,
      confirmLabel: 'Manter e vincular'
    });
    if (!confirmado) return;
    this.enviarReconciliacaoOpenFinance({
      transactionId: transacao.transactionId,
      action: 'link',
      targetInvestmentId: candidata.recordId,
      expectedDescription: candidata.description,
      expectedAmount: candidata.amount,
      expectedDate: candidata.date
    });
  }

  abrirSubstituicaoOpenFinance(transacao: PluggyTransactionPreview, candidata: PluggyDuplicateCandidate): void {
    if (!candidata.canReplace) return;
    this.revisaoSubstituicao = {
      transacao,
      candidata,
      descricao: transacao.description,
      valor: this.valorTransacaoOpenFinance(transacao),
      data: this.dataCivilOpenFinance(transacao.date)
    };
  }

  cancelarSubstituicaoOpenFinance(): void { this.revisaoSubstituicao = null; }

  async confirmarSubstituicaoOpenFinance(): Promise<void> {
    const revisao = this.revisaoSubstituicao;
    if (!revisao || revisao.valor <= 0 || !revisao.descricao.trim() || !revisao.data) return;
    const confirmado = await this.feedbackService.confirm({
      kind: 'confirmation',
      title: 'Substituir dados do investimento?',
      message: 'A descrição, a data e o valor atual serão atualizados. Quantidade, preço médio e classificações serão preservados.',
      confirmLabel: 'Revisar e substituir'
    });
    if (!confirmado) return;
    this.enviarReconciliacaoOpenFinance({
      transactionId: revisao.transacao.transactionId,
      action: 'replace',
      targetInvestmentId: revisao.candidata.recordId,
      expectedDescription: revisao.candidata.description,
      expectedAmount: revisao.candidata.amount,
      expectedDate: revisao.candidata.date,
      description: revisao.descricao.trim(),
      amount: revisao.valor,
      date: revisao.data
    });
  }

  async abrirCadastroOpenFinance(transacao: PluggyTransactionPreview): Promise<void> {
    if (!transacao.importable || transacao.registrationStatus === 'REGISTERED') return;
    this.erroReconciliacaoOpenFinance = null;
    const candidatas = transacao.possibleDuplicateCandidates ?? [];
    let confirmouDuplicidade = false;
    if (candidatas.length > 0) {
      confirmouDuplicidade = await this.feedbackService.confirm({
        kind: 'confirmation',
        title: 'Cadastrar outro investimento?',
        message: 'Há possíveis correspondências na sua carteira. Confirme que esta transação representa um investimento separado.',
        confirmLabel: 'Cadastrar outro'
      });
      if (!confirmouDuplicidade) return;
    }

    const descricao = transacao.description.trim();
    const data = this.dataCivilOpenFinance(transacao.date);
    this.transacaoOpenFinanceParaCadastro = transacao;
    this.confirmarDuplicidadeOpenFinance = confirmouDuplicidade;
    this.editando = false;
    this.novoInvestimento = {
      ...this.criarFormularioVazio(),
      nome: descricao,
      descricao,
      valorAtual: this.valorTransacaoOpenFinance(transacao),
      dataInvestimento: data,
      mesReferencia: data.slice(0, 7)
    };
    this.carregarSalariosElegiveis();
    this.mostrarModal(document.getElementById('modalInvestimento'));
  }

  private enviarReconciliacaoOpenFinance(request: PluggyInvestmentReconciliationRequest): void {
    if (!this.openFinanceService || this.salvandoOpenFinance) return;
    this.salvandoOpenFinance = true;
    this.erroOpenFinance = null;
    this.erroReconciliacaoOpenFinance = null;
    this.openFinanceService.reconciliarInvestimentoPluggy(request)
      .pipe(takeUntil(this.destroy$), finalize(() => this.salvandoOpenFinance = false))
      .subscribe({
        next: _result => {
          this.revisaoSubstituicao = null;
          this.transacaoOpenFinanceParaCadastro = null;
          this.confirmarDuplicidadeOpenFinance = false;
          this.erroReconciliacaoOpenFinance = null;
          if (request.action === 'create') this.fecharModal();
          if (request.action !== 'link') {
            this.carregarInvestimentos();
            this.carregarResumoObjetivos();
          }
          this.carregarTransacoesOpenFinance();
          void this.feedbackService.success(
            request.action === 'link' ? 'Investimento vinculado' : request.action === 'replace' ? 'Investimento atualizado' : 'Investimento cadastrado',
            request.action === 'link'
              ? 'A transação foi vinculada à posição existente.'
              : request.action === 'replace'
                ? 'Os dados revisados foram atualizados e a transação foi vinculada.'
                : 'O investimento foi cadastrado com os dados revisados da transação.'
          );
        },
        error: erro => {
          this.erroReconciliacaoOpenFinance = this.extrairMensagemErro(erro);
          if ((erro as HttpErrorResponse)?.status === 409) this.carregarTransacoesOpenFinance();
        }
      });
  }

  private adicionarPercentuais<T extends { valorAtual: number }>(subtotais: T[]): (T & { percentual: number })[] {
    const total = subtotais.reduce((soma, subtotal) => soma + subtotal.valorAtual, 0);
    if (total <= 0) return subtotais.map(subtotal => ({ ...subtotal, percentual: 0 }));

    const partes = subtotais.map((subtotal, indice) => {
      const decimosExatos = subtotal.valorAtual / total * 1000;
      const decimosInteiros = Math.floor(decimosExatos);
      return { indice, decimosInteiros, resto: decimosExatos - decimosInteiros };
    });
    let decimosRestantes = 1000 - partes.reduce((soma, parte) => soma + parte.decimosInteiros, 0);
    const porMaiorResto = [...partes].sort((a, b) => b.resto - a.resto || a.indice - b.indice);
    for (let indice = 0; indice < decimosRestantes; indice++)
      porMaiorResto[indice % porMaiorResto.length].decimosInteiros++;

    const percentuais = new Map(partes.map(parte => [parte.indice, parte.decimosInteiros / 10]));
    return subtotais.map((subtotal, indice) => ({ ...subtotal, percentual: percentuais.get(indice) ?? 0 }));
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  abrirModalInvestimento(): void {
    this.ativoOpenFinanceContext = null;
    this.transacaoOpenFinanceParaCadastro = null;
    this.confirmarDuplicidadeOpenFinance = false;
    this.editando = false;
    this.novoInvestimento = this.criarFormularioVazio();
    this.carregarSalariosElegiveis();
    const modalElement = document.getElementById('modalInvestimento');
    this.mostrarModal(modalElement);
  }

  abrirModalEditar(investimento: Investimento): void {
    this.ativoOpenFinanceContext = null;
    this.transacaoOpenFinanceParaCadastro = null;
    this.confirmarDuplicidadeOpenFinance = false;
    this.editando = true;
    this.novoInvestimento = {
      ...investimento,
      dataInvestimento: investimento.dataInvestimento.substring(0, 10),
      mesReferencia: (investimento.mesReferencia ?? investimento.dataInvestimento).substring(0, 7),
      codigoAtivo: investimento.codigoAtivo ?? '',
      isin: investimento.isin ?? '',
      precoUnitarioAtual: investimento.precoUnitarioAtual ?? null,
      receitaRecorrenteId: investimento.receitaRecorrenteId ?? null,
      grupoObjetivoId: investimento.grupoObjetivoId ?? null,
      alocacoesObjetivos: this.lerAlocacoes(investimento),
      tipoAtivo: investimento.tipoAtivo ?? null,
      operacaoId: ''
    };
    this.carregarSalariosElegiveis(investimento);
    const modalElement = document.getElementById('modalInvestimento');
    this.mostrarModal(modalElement);
  }

  salvarInvestimento(): void {
    if (this.salvandoInvestimento || this.salvandoOpenFinance) {
      return;
    }

    if (this.modoAporte) {
      this.salvarAporte();
      return;
    }

    const mensagemValidacao = this.validarFormulario();
    if (mensagemValidacao) {
      this.mostrarAviso(mensagemValidacao);
      return;
    }

    if (this.ativoOpenFinanceContext) {
      const contexto = this.ativoOpenFinanceContext;
      const request: PluggyInvestmentAssetReconciliationRequest = {
        connectionId: contexto.ativo.connectionId,
        externalInvestmentId: contexto.ativo.investmentId,
        snapshotToken: contexto.ativo.snapshotToken,
        action: contexto.action,
        targetInvestmentId: contexto.candidata?.investmentId,
        expectedLocalName: contexto.candidata?.name,
        expectedLocalValue: contexto.candidata?.valorAtual,
        confirmPossibleDuplicate: contexto.confirmPossibleDuplicate,
        investment: this.montarPayloadCriacao()
      };
      this.enviarReconciliacaoAtivoOpenFinance(request);
      return;
    }

    if (this.transacaoOpenFinanceParaCadastro) {
      const request: PluggyInvestmentReconciliationRequest = {
        transactionId: this.transacaoOpenFinanceParaCadastro.transactionId,
        action: 'create',
        investment: this.montarPayloadCriacao(),
        confirmPossibleDuplicate: this.confirmarDuplicidadeOpenFinance
      };
      this.enviarReconciliacaoOpenFinance(request);
      return;
    }

    const request$ = this.editando
      ? this.investimentoService.atualizarInvestimento(this.montarPayloadAtualizacao())
      : this.investimentoService.criarInvestimento(this.montarPayloadCriacao());

    this.salvandoInvestimento = true;
    request$
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.salvandoInvestimento = false)
      )
      .subscribe({
        next: () => {
          this.fecharModal();
          this.carregarInvestimentos();
          this.carregarResumoObjetivos();
          this.mostrarSucesso();
        },
        error: erro => {
          console.error('Erro ao salvar investimento', erro);
          this.mostrarErro(erro);
        }
      });
  }

  alternarModoAporte(ativo: boolean): void {
    this.consultaAportes?.unsubscribe();
    this.modoAporte = ativo;
    this.erroAporte = '';
    this.aporteId = '';
    this.aporteValor = null;
    this.investimentosParaAporte = [];
    if (ativo) this.carregarInvestimentosParaAporte();
  }

  get investimentoDoAporte(): Investimento | undefined {
    return this.investimentosParaAporte.find(item => item.id === this.aporteId);
  }

  get aporteValido(): boolean {
    const valor = this.aporteValor;
    return valor !== null && valor > 0 && valor <= 999999999.99 && this.centavos(valor) / 100 === valor;
  }

  get saldoAposAporte(): number | null {
    const alvo = this.investimentoDoAporte;
    if (!alvo || !this.aporteValido || this.aporteValor === null) return null;
    return (this.centavos(alvo.valorAtual) + this.centavos(this.aporteValor)) / 100;
  }

  private carregarInvestimentosParaAporte(): void {
    this.carregandoAportes = true;
    this.investimentosParaAporte = [];
    this.consultaAportes = this.investimentoService.listar()
      .pipe(takeUntil(this.destroy$), finalize(() => this.carregandoAportes = false))
      .subscribe({
        next: itens => {
          this.investimentosParaAporte = itens.filter(item => item.ativo);
          if (!this.investimentoDoAporte) this.aporteId = '';
        },
        error: () => this.erroAporte = 'Não foi possível carregar os investimentos existentes.'
      });
  }

  private salvarAporte(): void {
    const alvo = this.investimentoDoAporte;
    if (!alvo || !this.aporteValido || this.aporteValor === null || this.visibilidade?.valuesHidden()) return;
    this.salvandoInvestimento = true;
    this.erroAporte = '';
    this.investimentoService.aportar(alvo.id, this.aporteValor, alvo.valorAtual)
      .pipe(takeUntil(this.destroy$), finalize(() => this.salvandoInvestimento = false))
      .subscribe({
        next: () => {
          this.fecharModal();
          this.carregarInvestimentos();
          this.carregarResumoObjetivos();
          void this.feedbackService.success('Aporte registrado', 'O valor foi somado ao saldo do investimento.');
        },
        error: (erro: HttpErrorResponse) => {
          // Exige uma nova entrada depois de atualizar o saldo para evitar repetir um aporte incerto.
          this.aporteValor = null;
          this.erroAporte = erro.status === 409 || erro.status === 404
            ? 'O investimento mudou. Confira o saldo atualizado antes de informar o aporte novamente.'
            : 'Não foi possível confirmar o aporte. Confira o saldo antes de tentar novamente.';
          this.carregarInvestimentosParaAporte();
          this.carregarInvestimentos();
        }
      });
  }

  deletarInvestimento(id: string): void {
    this.feedbackService.confirm({ kind: 'confirmation', title: 'Excluir investimento?', message: 'Esta ação não pode ser desfeita.', destructive: true }).then(confirmado => {
      if (!confirmado) return;

      this.investimentoService.deletarInvestimento(id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.carregarInvestimentos();
            this.carregarResumoObjetivos();
            void this.feedbackService.success('Investimento excluído');
          },
          error: () => void this.feedbackService.error('Não foi possível excluir o investimento')
        });
    });
  }

  formatarMoeda(valor: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
  }

  formatarValorAtivo(valor: number, moeda: string): string {
    try {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency', currency: moeda || 'BRL', maximumFractionDigits: 8
      }).format(valor);
    } catch {
      return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 }).format(valor)} ${moeda || ''}`.trim();
    }
  }

  formatarDiferencaAtivo(candidata: PluggyInvestmentAssetCandidate): string {
    const diferenca = candidata.valueDifference;
    if (diferenca === null || diferenca === undefined) return 'Não comparável em moedas diferentes';
    const valor = `${diferenca > 0 ? '+' : ''}${this.formatarMoeda(diferenca)}`;
    const percentual = candidata.valueDifferencePercent;
    return percentual === null || percentual === undefined ? valor
      : `${valor} (${percentual > 0 ? '+' : ''}${this.formatarPercentual(percentual)})`;
  }

  rotuloEstadoAtivos(status: string): string {
    switch (status) {
      case 'current': return 'dados atualizados';
      case 'empty': return 'sem posições';
      case 'no_product': return 'produto de investimentos indisponível';
      case 'stale': return 'última consulta com falha';
      case 'configuration_required': return 'configuração necessária';
      case 'loading': return 'consultando';
      default: return 'aguardando consulta';
    }
  }

  rotuloSituacaoAtivo(status: string | null): string {
    switch (status?.toUpperCase()) {
      case 'ACTIVE': return 'Ativo';
      case 'PENDING': return 'Pendente';
      case 'TOTAL_WITHDRAWAL': return 'Resgatado totalmente';
      default: return status || 'Posição recebida';
    }
  }

  hasConnectionErrorOpenFinance(overview: PluggyInvestmentAssetsOverview): boolean {
    return overview.connections.some(connection =>
      connection.status === 'stale' || connection.status === 'configuration_required');
  }

  private criarFormularioVazio(): InvestimentoForm {
    return {
      id: '',
      nome: '',
      descricao: '',
      tipo: '',
      quantidade: 0,
      precoMedio: 0,
      valorAtual: 0,
      codigoAtivo: '',
      isin: '',
      precoUnitarioAtual: null,
      dataInvestimento: this.dataLocalHoje(),
      mesReferencia: this.mesLocalAtual(),
      receitaRecorrenteId: null,
      grupoObjetivoId: null,
      alocacoesObjetivos: [],
      tipoAtivo: null,
      operacaoId: this.novaOperacaoId()
    };
  }

  private montarPayloadCriacao(): CriarInvestimentoRequest {
    return {
      nome: this.novoInvestimento.nome.trim(),
      descricao: this.novoInvestimento.descricao.trim(),
      tipo: this.novoInvestimento.tipo.trim(),
      quantidade: this.novoInvestimento.quantidade,
      precoMedio: this.novoInvestimento.precoMedio,
      codigoAtivo: this.novoInvestimento.codigoAtivo.trim() || null,
      isin: this.novoInvestimento.isin.trim() || null,
      precoUnitarioAtual: this.novoInvestimento.precoUnitarioAtual,
      valorAtual: this.novoInvestimento.valorAtual,
      dataInvestimento: this.novoInvestimento.dataInvestimento,
      mesReferencia: `${this.novoInvestimento.mesReferencia}-01`,
      receitaRecorrenteId: this.novoInvestimento.receitaRecorrenteId || null,
      grupoObjetivoId: this.regraAtiva('investimentos.objetivos')
        ? (this.novoInvestimento.alocacoesObjetivos.length === 1
          ? this.novoInvestimento.alocacoesObjetivos[0].grupoObjetivoId
          : null)
        : this.novoInvestimento.grupoObjetivoId || null,
      alocacoesObjetivos: this.regraAtiva('investimentos.objetivos')
        ? this.novoInvestimento.alocacoesObjetivos.map(item => ({
          grupoObjetivoId: item.grupoObjetivoId!,
          destino: item.destino.trim(),
          valorAlocado: Number(item.valorAlocado)
        }))
        : undefined,
      tipoAtivo: this.novoInvestimento.tipoAtivo || null,
      operacaoId: this.novoInvestimento.operacaoId
    };
  }

  private montarPayloadAtualizacao(): AtualizarInvestimentoRequest {
    const { operacaoId: _, ...payload } = this.montarPayloadCriacao();
    return {
      ...payload,
      id: this.novoInvestimento.id
    };
  }

  private validarFormulario(): string | null {
    if (!this.novoInvestimento.nome.trim()) return 'Informe o nome do investimento.';
    if (this.novoInvestimento.nome.trim().length > 100) return 'O nome deve ter no máximo 100 caracteres.';
    if (!this.novoInvestimento.descricao.trim()) return 'Informe a descrição do investimento.';
    if (this.novoInvestimento.descricao.trim().length > 500) return 'A descrição deve ter no máximo 500 caracteres.';
    if (!this.novoInvestimento.tipo.trim()) return 'Informe o produto ou a modalidade do investimento.';
    if (this.novoInvestimento.tipo.trim().length > 100) return 'O produto ou modalidade deve ter no máximo 100 caracteres.';
    if (this.novoInvestimento.quantidade <= 0) return 'A quantidade deve ser maior que zero.';
    if (this.novoInvestimento.precoMedio <= 0) return 'O preço médio deve ser maior que zero.';
    if (this.novoInvestimento.valorAtual <= 0) return 'O valor atual deve ser maior que zero.';
    if (this.regraAtiva('investimentos.objetivos') && this.novoInvestimento.alocacoesObjetivos.length > 0) {
      const chaves = this.novoInvestimento.alocacoesObjetivos.map(item =>
        `${item.grupoObjetivoId ?? ''}|${item.destino.trim().toLocaleUpperCase('pt-BR')}`);
      if (this.novoInvestimento.alocacoesObjetivos.some(item => !item.grupoObjetivoId))
        return 'Selecione um objetivo para cada valor alocado.';
      if (this.novoInvestimento.alocacoesObjetivos.some(item => !item.destino.trim()))
        return 'Informe o destino ou titular de cada alocação.';
      if (this.novoInvestimento.alocacoesObjetivos.some(item => item.destino.trim().length > 120))
        return 'O destino deve ter no máximo 120 caracteres.';
      if (new Set(chaves).size !== chaves.length)
        return 'O mesmo objetivo pode se repetir, mas cada destino precisa ser diferente.';
      if (this.novoInvestimento.alocacoesObjetivos.some(item => Number(item.valorAlocado) <= 0))
        return 'Informe um valor maior que zero para cada objetivo.';
      if (this.centavos(this.somaAlocacoesObjetivos) !== this.centavos(this.novoInvestimento.valorAtual))
        return 'A soma das alocações deve ser igual ao valor total do investimento.';
    }
    if (!this.novoInvestimento.dataInvestimento) return 'Informe a data do investimento.';
    if (!this.novoInvestimento.mesReferencia) return 'Informe o mês de referência.';
    return null;
  }

  formatarPercentual(valor: number): string {
    return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor) + '%';
  }

  larguraProgresso(valor: number): number {
    return Math.min(Math.max(valor, 0), 100);
  }

  imagemObjetivo(objetivo: GrupoObjetivoResumo): string | null {
    if (objetivo.imagemUrl?.startsWith('/uploads/objetivos/')) {
      const sugestao = imagemSugeridaObjetivo(objetivo.nome, objetivo.descricao);
      if (this.imagensObjetivoCarregadas.has(objetivo.imagemUrl))
        return this.imagensObjetivoCarregadas.get(objetivo.imagemUrl) ?? sugestao;
      if (!this.imagensObjetivoEmCarregamento.has(objetivo.imagemUrl)) {
        this.imagensObjetivoEmCarregamento.add(objetivo.imagemUrl);
        this.investimentoGrupoService.carregarImagem(objetivo.imagemUrl)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: imagem => this.imagensObjetivoCarregadas.set(objetivo.imagemUrl!, URL.createObjectURL(imagem)),
            error: () => {
              this.imagensObjetivoCarregadas.set(objetivo.imagemUrl!, null);
              this.imagensObjetivoEmCarregamento.delete(objetivo.imagemUrl!);
            },
            complete: () => this.imagensObjetivoEmCarregamento.delete(objetivo.imagemUrl!)
          });
      }
      return sugestao;
    }
    return resolverImagemObjetivo(objetivo.imagemUrl) ?? imagemSugeridaObjetivo(objetivo.nome, objetivo.descricao);
  }

  nomeGrupoObjetivo(grupo: GrupoObjetivoInvestimento): string {
    const pai = this.grupos.find(item => item.id === grupo.grupoPaiId);
    return pai ? `${pai.nome} › ${grupo.nome}` : grupo.nome;
  }

  valorRestanteObjetivo(objetivo: GrupoObjetivoResumo): number {
    return Math.max((objetivo.valorAlvo ?? 0) - objetivo.valorAtualCarteira, 0);
  }

  objetivosPrincipais(): GrupoObjetivoResumo[] {
    return this.objetivosResumo.filter(objetivo => !objetivo.grupoPaiId);
  }

  subobjetivosDe(objetivoId: string): GrupoObjetivoResumo[] {
    return this.objetivosResumo.filter(objetivo => objetivo.grupoPaiId === objetivoId);
  }

  subobjetivosAbertos(objetivoId: string): boolean {
    return this.subobjetivosExpandidos.has(objetivoId);
  }

  alternarSubobjetivos(objetivoId: string): void {
    const atualizados = new Set(this.subobjetivosExpandidos);
    if (atualizados.has(objetivoId)) atualizados.delete(objetivoId);
    else atualizados.add(objetivoId);
    this.subobjetivosExpandidos = atualizados;
  }

  formatarDataCivil(valor: string | null | undefined): string {
    if (!valor) return 'Não informada';
    const [ano, mes, dia] = valor.substring(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }

  private carregarSalariosElegiveis(investimentoHistorico?: Investimento): void {
    if (!this.regraAtiva('investimentos.renda-salarial')) return;
    this.carregandoSalarios = true;
    this.salariosElegiveis = [];
    this.receitaRecorrenteService.listarElegiveisParaInvestimento()
      .pipe(takeUntil(this.destroy$), finalize(() => this.carregandoSalarios = false))
      .subscribe({
        next: resposta => {
          this.salariosElegiveis = resposta.itens;
          this.incluirOpcaoHistorica(investimentoHistorico);
        },
        error: () => this.incluirOpcaoHistorica(investimentoHistorico)
      });
  }

  private incluirOpcaoHistorica(investimento?: Investimento): void {
    if (!investimento?.receitaRecorrenteId || !investimento.reservaAssociada) return;
    if (this.salariosElegiveis.some(item => item.id === investimento.receitaRecorrenteId)) return;
    this.salariosElegiveis.unshift({
      id: investimento.receitaRecorrenteId,
      descricao: investimento.reservaAssociada.descricao,
      contaDescricao: investimento.reservaAssociada.contaDescricao,
      valorPrevisto: 0,
      historica: true
    });
  }

  private novaOperacaoId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  private mostrarAviso(mensagem: string): void {
    void this.feedbackService.warning('Revise os dados', mensagem);
  }

  private mostrarSucesso(): void {
    void this.feedbackService.success(this.editando ? 'Investimento atualizado!' : 'Investimento cadastrado!', this.editando
        ? 'Seu investimento foi atualizado com sucesso.'
        : 'Seu investimento foi registrado com sucesso.');
  }

  private mostrarErro(erro: unknown): void {
    void this.feedbackService.error('Não foi possível salvar', this.extrairMensagemErro(erro));
  }

  private extrairMensagemErro(erro: unknown): string {
    const httpError = erro as HttpErrorResponse & {
      error?: {
        message?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
    };

    if (httpError.status === 401) return 'Sessão expirada. Faça login novamente.';
    if (httpError.status === 403) return 'Você não tem permissão para cadastrar este investimento.';
    if (httpError.status === 409) return 'Esta operação já foi enviada com dados diferentes. Reabra o cadastro e tente novamente.';
    if ([0, 502, 503, 504].includes(httpError.status)) {
      return 'Serviço temporariamente indisponível. Tente novamente.';
    }

    const validationMessages = httpError.error?.errors
      ? Object.values(httpError.error.errors).flat()
      : [];

    return validationMessages.join(', ') ||
      httpError.error?.message ||
      httpError.error?.title ||
      'Não foi possível salvar o investimento. Revise os dados e tente novamente.';
  }

  private fecharModal(): void {
    const modal = document.getElementById('modalInvestimento');
    const bootstrapModal = (window as any).bootstrap?.Modal;
    if (bootstrapModal) bootstrapModal.getInstance(modal)?.hide();
    else if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
    }
  }

  private mostrarModal(modal: HTMLElement | null): void {
    this.alternarModoAporte(false);
    if (!modal) return;
    const bootstrapModal = (window as any).bootstrap?.Modal;
    if (bootstrapModal) new bootstrapModal(modal).show();
    else {
      modal.classList.add('show');
      modal.style.display = 'block';
      modal.removeAttribute('aria-hidden');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('role', 'dialog');
    }
  }

  private dataLocalHoje(): string {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  private mesLocalAtual(): string {
    return this.financialContext?.period().key ?? this.dataLocalHoje().substring(0, 7);
  }

  get investimentosVisiveis(): Investimento[] {
    const termo = this.normalizarBusca(this.buscaInvestimentos);
    if (!termo) return this.investimentos;

    return this.investimentos.filter(investimento => this.normalizarBusca([
      investimento.nome,
      investimento.descricao,
      investimento.tipo,
      investimento.codigoAtivo,
      investimento.isin,
      investimento.grupoObjetivo?.nome,
      ...(investimento.alocacoesObjetivos?.flatMap(item => [item.nomeObjetivo, item.destino]) ?? []),
      this.rotuloTipoAtivo(investimento.tipoAtivo),
      visualTipoAtivo(investimento.tipoAtivo).rotulo,
      investimento.reservaAssociada?.descricao,
      investimento.reservaAssociada?.contaDescricao,
    ].filter(Boolean).join(' ')).includes(termo));
  }

  private normalizarBusca(valor: string): string {
    return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  }

  get filtrosAtivos(): boolean { return this.filtroGrupo !== 'todos' || this.filtroTipo !== 'todos'; }
  get gruposAtivos(): GrupoObjetivoInvestimento[] { return this.grupos.filter(grupo => grupo.ativo !== false); }

  get somaAlocacoesObjetivos(): number {
    return this.novoInvestimento.alocacoesObjetivos.reduce((total, item) => total + Number(item.valorAlocado || 0), 0);
  }

  get restanteAlocacoesObjetivos(): number {
    return Math.round((this.novoInvestimento.valorAtual - this.somaAlocacoesObjetivos) * 100) / 100;
  }

  adicionarAlocacaoObjetivo(): void {
    this.novoInvestimento.alocacoesObjetivos.push({
      grupoObjetivoId: null,
      destino: '',
      valorAlocado: Math.max(this.restanteAlocacoesObjetivos, 0)
    });
  }

  removerAlocacaoObjetivo(indice: number): void {
    this.novoInvestimento.alocacoesObjetivos.splice(indice, 1);
  }

  objetivosDisponiveis(_indice: number): GrupoObjetivoInvestimento[] {
    return this.gruposAtivos;
  }

  ajustarAlocacoesAoValorAtual(): void {
    if (this.novoInvestimento.alocacoesObjetivos.length > 0)
      this.novoInvestimento.alocacoesObjetivos = this.distribuirAlocacoes(
        this.novoInvestimento.alocacoesObjetivos,
        this.novoInvestimento.valorAtual);
  }

  filtrarPorGrupo(grupo: string): void {
    this.filtroGrupo = grupo;
    this.aplicarFiltros();
  }

  aplicarFiltros(): void { this.carregarInvestimentos(); }

  filtrarPorTipo(tipo: FiltroTipoAtivo): void {
    this.filtroTipo = tipo;
    this.aplicarFiltros();
  }

  limparFiltros(): void {
    this.filtroGrupo = 'todos';
    this.filtroTipo = 'todos';
    this.buscaInvestimentos = '';
    this.carregarInvestimentos();
  }

  abrirGerenciadorObjetivos(): void { this.grupoDialog?.abrir(); }

  objetivosAlterados(): void {
    this.carregarGrupos();
    this.carregarInvestimentos();
    this.carregarResumoObjetivos();
  }

  private lerAlocacoes(investimento: Pick<Investimento, 'alocacoesObjetivos' | 'grupoObjetivoId' | 'valorAtual'>): AlocacaoObjetivoForm[] {
    if (investimento.alocacoesObjetivos?.length)
      return investimento.alocacoesObjetivos.map(item => ({
        grupoObjetivoId: item.grupoObjetivoId,
        destino: item.destino || 'Destino não informado',
        valorAlocado: item.valorAlocado
      }));
    return investimento.grupoObjetivoId
      ? [{ grupoObjetivoId: investimento.grupoObjetivoId, destino: 'Destino não informado', valorAlocado: investimento.valorAtual }]
      : [];
  }

  private distribuirAlocacoes(
    alocacoes: Array<{ grupoObjetivoId: string | null; destino?: string; valorAlocado: number }>,
    valorAtual: number
  ): AlocacaoObjetivoForm[] {
    const totalCentavos = this.centavos(valorAtual);
    if (!alocacoes.length || totalCentavos < alocacoes.length)
      return alocacoes.map(item => ({ ...item, destino: item.destino ?? '' }));
    const pesoTotal = alocacoes.reduce((total, item) => total + Math.max(Number(item.valorAlocado), 0), 0);
    if (pesoTotal <= 0)
      return this.distribuirAlocacoes(alocacoes.map(item => ({ ...item, valorAlocado: 1 })), valorAtual);

    const distribuiveis = totalCentavos - alocacoes.length;
    const partes = alocacoes.map(item => {
      const exato = distribuiveis * Math.max(Number(item.valorAlocado), 0) / pesoTotal;
      const centavos = Math.floor(exato);
      return { item, centavos: centavos + 1, resto: exato - centavos };
    });
    const sobras = distribuiveis - partes.reduce((total, parte) => total + parte.centavos - 1, 0);
    const ordem = [...partes].sort((a, b) => b.resto - a.resto);
    for (let indice = 0; indice < sobras; indice++) ordem[indice].centavos++;
    return partes.map(parte => ({
      grupoObjetivoId: parte.item.grupoObjetivoId,
      destino: parte.item.destino ?? '',
      valorAlocado: parte.centavos / 100
    }));
  }

  centavos(valor: number): number {
    return Math.round((Number(valor) || 0) * 100);
  }

  rotuloTipoAtivo(tipo: TipoAtivoCodigo | null | undefined): string {
    return this.tiposAtivo.find(item => item.codigo === tipo)?.nome ?? 'Não classificado';
  }

  private carregarGrupos(): void {
    if (!this.regraAtiva('investimentos.objetivos')) return;
    if (!this.investimentoGrupoService) return;
    this.investimentoGrupoService.listar(true).pipe(takeUntil(this.destroy$)).subscribe({
      next: grupos => this.grupos = grupos,
      error: () => this.grupos = []
    });
  }

  private carregarResumoObjetivos(): void {
    if (!this.regraAtiva('investimentos.objetivos')) return;
    if (!this.investimentoGrupoService) return;
    const periodo = this.financialContext.period().date;
    this.investimentoGrupoService.resumo(periodo.getMonth() + 1, periodo.getFullYear())
      .pipe(takeUntil(this.destroy$)).subscribe({ next: itens => this.objetivosResumo = itens, error: () => this.objetivosResumo = [] });
  }

  private montarFiltro(): FiltroOrganizacaoInvestimentos {
    const filtro: FiltroOrganizacaoInvestimentos = {};
    if (this.filtroGrupo === 'semGrupo') filtro.semGrupo = true;
    else if (this.filtroGrupo !== 'todos') filtro.grupoObjetivoId = this.filtroGrupo;
    if (this.filtroTipo === 'naoClassificado') filtro.naoClassificado = true;
    else if (this.filtroTipo !== 'todos') filtro.tipoAtivo = this.filtroTipo;
    return filtro;
  }

}
