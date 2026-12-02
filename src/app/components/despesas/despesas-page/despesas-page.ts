import { Component, OnInit, OnDestroy, ViewChild, ElementRef, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DespesaService, Despesa, Categoria, CriarParcelamentoRequest, ParcelaPreview } from '../../../services/despesa';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';
import { DespesaRecorrenteService } from '../../../services/despesa-recorrente';
import {
    ConfirmarSugestaoDespesaRecorrenteRequest,
    DespesaRecorrenteRequest,
    DespesaRecorrenteResponse,
    SugestaoDespesaRecorrenteResponse
} from '../../../models/despesa-recorrente.model';
import Swal from 'sweetalert2';
import { forkJoin, Observable, of, Subject, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { FinancialViewState, financialStateMessage } from '../../../models/financial-view-state.model';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialValueInputDirective } from '../../../directives/financial-value-input.directive';
import { OpenFinanceService } from '../../../services/openfinance';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import { ConciliacaoFaturaService } from '../../../services/conciliacao-fatura';
import { ResumoFatura } from '../../../models/conciliacao-fatura.model';
import {
    PluggyDuplicateCandidate,
    PluggyExpenseReconciliationRequest,
    PluggyTransactionPreview
} from '../../../models/pluggy.model';

type DespesaLote = {
    descricao: string;
    valor: number;
    data: string;
    mesReferencia: string;
    idContaFinanceira: string;
    idCategoria: string;
    contaDescricao: string;
    categoriaDescricao: string;
};

type DespesaRecorrenteForm = {
    descricao: string;
    valorPrevisto: number;
    dataVencimento: string;
    dataInicio: string;
    dataTermino: string;
    idContaFinanceira: string;
    idTipoDespesa: string;
    idNaturezaDespesa: string;
    idCategoriaEspecifica: string;
};

type SugestaoRecorrenteForm = {
    descricao: string;
    valor: number;
    data: string;
    idContaFinanceira: string;
    idTipoDespesa: string;
    idNaturezaDespesa: string;
    idCategoriaEspecifica: string;
};

@Component({
    selector: 'app-despesas-page',
    standalone: true,
    imports: [CommonModule, FormsModule, FinancialValuePipe, FinancialValueInputDirective, MonthPickerComponent, PageHeaderComponent, ViewStateComponent],
    templateUrl: './despesas-page.html',
    styleUrls: ['./despesas-page.scss']
})
export class DespesasComponent implements OnInit, OnDestroy {
    private destroy$ = new Subject<void>();
    private loadRevision = 0;
    private openFinanceRevision = 0;
    private despesaDashboardPendente: Despesa | null = null;
    private resumoFaturaRevision = 0;
    private aguardandoResumoInicial = false;
    private contasIniciaisCarregadas = false;
    private regrasIniciaisCarregadas = false;

    // === FORMULÃRIO ===
    novaDespesa = {
        id: '',
        descricao: '',
        valor: 0,
        data: new Date().toISOString().split('T')[0],
        mesReferencia: this.obterMesReferenciaInput(new Date()),
        idContaFinanceira: '',
        idTipoDespesa: '',
        idNaturezaDespesa: '',
        idCategoriaEspecifica: ''
    };

    editando = false;
    despesasEmLote: DespesaLote[] = [];
    parcelamentoAtivo = false;
    quantidadeParcelas = 1;
    parcelasPreview: ParcelaPreview[] = [];
    salvandoDespesa = false;
    salvandoParcelamento = false;

    // === DADOS ===
    contas: any[] = [];
    contaConciliacaoId = '';
    conciliacaoMobileAberta = false;
    resumoFatura: ResumoFatura | null = null;
    valorFaturaInput: number | null = null;
    carregandoResumoFatura = false;
    salvandoValorFatura = false;
    erroResumoFatura = '';
    erroConferencia = '';
    marcandoConferenciaId = '';
    tiposDespesa: Categoria[] = [];
    naturezasDespesa: Categoria[] = [];
    categoriasEspecificas: Categoria[] = [];
    categoriasPaiOpenFinance: Categoria[] = [];
    usarNovaCategoriaOpenFinance = false;
    categoriaOpenFinanceNovaDescricao = '';
    categoriaOpenFinanceNovaParentId = '';
    naturezasFiltroDespesa: Categoria[] = [];

    despesas: Despesa[] = [];
    despesaDetalhadaId: string | null = null;
    mesAtual: Date = new Date();
    totalDespesas = 0;
    totalDespesasFiltradas = 0;
    totalResultadosDespesas = 0;
    paginaAtual = 1;
    totalPaginas = 0;
    tamanhoPagina = 10;
    filtrosTransacoes = {
        idContaFinanceira: '',
        idTipoDespesa: '',
        idNaturezaDespesa: ''
    };
    filtrosMobileAbertos = false;
    totalPorConta: { descricao: string; valor: number }[] = [];
    private totaisPorContaBrutos: { idContaFinanceira: string; valor: number }[] = [];
    estadoCarregamento: FinancialViewState = 'loading';
    mensagemCarregamento = '';

    mostrarOpenFinance = false;
    transacoesOpenFinance: PluggyTransactionPreview[] = [];
    transacoesOpenFinanceEmRevisao: PluggyTransactionPreview[] = [];
    contasOpenFinanceDisponiveis: number | null = null;
    carregandoOpenFinance = false;
    erroOpenFinance = '';
    openFinanceConfiguracaoPendente = false;
    transacaoOpenFinanceEmRevisao: PluggyTransactionPreview | null = null;
    classificacaoManualOpenFinance: 'expense' | null = null;
    confirmouPossivelDuplicidadeOpenFinance = false;

    recorrencias: DespesaRecorrenteResponse[] = [];
    sugestoesRecorrentes: SugestaoDespesaRecorrenteResponse[] = [];
    carregandoRecorrencias = false;
    carregandoSugestoesRecorrentes = false;
    salvandoRecorrencia = false;
    salvandoSugestaoRecorrente = false;
    recorrenciaEditandoId = '';
    sugestaoEmEdicaoId = '';
    novaRecorrencia: DespesaRecorrenteForm = this.criarFormularioRecorrencia();
    confirmacaoSugestao: SugestaoRecorrenteForm = this.criarFormularioSugestao();
    naturezasRecorrencia: Categoria[] = [];
    categoriasRecorrencia: Categoria[] = [];
    naturezasSugestao: Categoria[] = [];
    categoriasSugestao: Categoria[] = [];

    // === TRILHA & GAMIFICAÃ‡ÃƒO ===
    mostrarDicaCategorizacao = false;
    dicaDespesaHover: Despesa | null = null;
    usuarioCategorizouEsteMes = false;
    badgeOrganizadorDesbloqueado = false;

    // === CALENDÃRIO ===
    @ViewChild('calendarioInput') calendarioInput!: ElementRef<HTMLInputElement>;

    constructor(
        private despesaService: DespesaService,
        private despesaRecorrenteService: DespesaRecorrenteService,
        private authService: AuthService,
        private router: Router,
        private financialContext: FinancialNavigationContextService = new FinancialNavigationContextService(),
        @Optional() private openFinanceService: OpenFinanceService | null = null,
        @Optional() private readonly regras: RegraNegocioService | null = null,
        @Optional() private readonly conciliacaoFaturaService: ConciliacaoFaturaService | null = null,
        @Optional() private readonly funnel: FunnelTelemetryService | null = null
    ) {
        this.mesAtual = this.financialContext.period().date;
    }

    ngOnInit() {
        this.prepararEdicaoVindaDoDashboard();
        this.filtrosTransacoes = { ...this.financialContext.expenseFilters() };
        this.aguardandoResumoInicial = true;
        this.carregarDadosIniciais();
        if (this.regras) {
            this.regras.carregar().pipe(takeUntil(this.destroy$)).subscribe({
                next: () => {
                    this.carregarRecorrencias();
                    this.carregarSugestoesRecorrentes();
                    this.regrasIniciaisCarregadas = true;
                    this.tentarCarregarResumoInicial();
                },
                error: () => {
                    this.regrasIniciaisCarregadas = true;
                    this.tentarCarregarResumoInicial();
                },
            });
        } else {
            this.carregarRecorrencias();
            this.carregarSugestoesRecorrentes();
            this.regrasIniciaisCarregadas = true;
            this.tentarCarregarResumoInicial();
        }
    }

    ngOnDestroy() {
        this.openFinanceRevision++;
        this.destroy$.next();
        this.destroy$.complete();
    }

    // ==============================================================
    // CARREGAMENTO
    // ==============================================================

    carregarDadosIniciais() {
        this.carregarContas();
        this.carregarCategoriasCompletas();
        this.carregarDespesas();
    }

    regraAtiva(codigo: string): boolean {
        return this.regras?.estaAtiva(codigo) ?? true;
    }

    carregarContas() {
        this.despesaService.listarContas()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contas) => {
                    this.contas = contas;
                    if (this.transacaoOpenFinanceEmRevisao && !this.novaDespesa.idContaFinanceira)
                        this.aplicarContaOpenFinance(this.transacaoOpenFinanceEmRevisao);
                    this.aplicarTotaisPorConta(this.totaisPorContaBrutos);
                    if (!this.contaConciliacaoId) {
                        this.contaConciliacaoId = this.filtrosTransacoes.idContaFinanceira || (contas.length === 1 ? contas[0].id : '');
                    }
                    if (this.contaConciliacaoId && !contas.some(conta => conta.id === this.contaConciliacaoId))
                        this.contaConciliacaoId = '';
                    if (this.aguardandoResumoInicial) {
                        this.contasIniciaisCarregadas = true;
                        this.tentarCarregarResumoInicial();
                    } else this.carregarResumoFatura();
                },
                error: (erro) => {
                    console.error('Erro ao carregar contas', erro);
                    this.contasIniciaisCarregadas = true;
                    this.tentarCarregarResumoInicial();
                }
            });
    }

    private tentarCarregarResumoInicial(): void {
        if (!this.aguardandoResumoInicial || !this.contasIniciaisCarregadas || !this.regrasIniciaisCarregadas) return;
        this.aguardandoResumoInicial = false;
        this.carregarResumoFatura();
    }

    carregarCategoriasCompletas() {
        this.despesaService.listarCategorias()
            .pipe(
                switchMap(categorias => {
                    if (!this.precisaNormalizarTiposDespesa(categorias)) return of(categorias);
                    const normalizacao = this.despesaService.aplicarCategoriasOpenFinance?.();
                    return normalizacao
                        ? normalizacao.pipe(switchMap(() => this.despesaService.listarCategorias()))
                        : of(categorias);
                }),
                takeUntil(this.destroy$),
            )
            .subscribe({
                next: (categorias) => {
                    this.despesaService.setCategorias(categorias);
                    this.tiposDespesa = categorias.filter(c =>
                        c.categoriaPaiId === null && c.tipoTransacao === 1
                    );
                    this.categoriasPaiOpenFinance = categorias.filter(c =>
                        c.tipoTransacao === 1 && this.obterProfundidadeCategoria(c, categorias) <= 1
                    );
                    if (this.transacaoOpenFinanceEmRevisao && this.usarNovaCategoriaOpenFinance
                        && !this.categoriaOpenFinanceNovaParentId)
                        this.categoriaOpenFinanceNovaParentId = this.tiposDespesa[0]?.id ?? '';
                    this.naturezasFiltroDespesa = this.filtrosTransacoes.idTipoDespesa
                        ? categorias.filter(c => c.categoriaPaiId === this.filtrosTransacoes.idTipoDespesa)
                        : [];
                    if (!this.editando && !this.transacaoOpenFinanceEmRevisao) this.aplicarCategoriaPadraoDespesa();
                    this.abrirEdicaoDashboardPendente();
                },
                error: (erro) => {
                    console.error('Erro ao carregar categorias', erro);
                    if (this.despesaDashboardPendente) {
                        this.despesaDashboardPendente = null;
                        this.limparEstadoEdicaoDashboard();
                        Swal.fire({ icon: 'error', title: 'NÃ£o foi possÃ­vel abrir a ediÃ§Ã£o', text: 'As categorias nÃ£o carregaram. Tente novamente pela lista de despesas.' });
                    }
                }
            });
    }

    private prepararEdicaoVindaDoDashboard(): void {
        const navigationState = this.router.getCurrentNavigation()?.extras.state as Record<string, unknown> | undefined;
        const historyState = typeof window !== 'undefined' ? window.history.state as Record<string, unknown> : undefined;
        const despesa = (navigationState?.['editarDespesaDashboard'] ?? historyState?.['editarDespesaDashboard']) as Despesa | undefined;
        if (!despesa?.id || !despesa.idCategoria) return;

        this.despesaDashboardPendente = despesa;
        const periodo = (despesa.mesReferencia || despesa.data || '').substring(0, 7);
        if (this.financialContext.setPeriod(periodo)) this.mesAtual = this.financialContext.period().date;
    }

    private abrirEdicaoDashboardPendente(): void {
        if (!this.despesaDashboardPendente) return;
        const despesa = this.despesaDashboardPendente;
        this.despesaDashboardPendente = null;
        this.limparEstadoEdicaoDashboard();
        this.abrirModalEditar(despesa);
    }

    private limparEstadoEdicaoDashboard(): void {
        if (typeof window === 'undefined') return;
        const state = { ...window.history.state } as Record<string, unknown>;
        delete state['editarDespesaDashboard'];
        window.history.replaceState(state, document.title);
    }

    private precisaNormalizarTiposDespesa(categorias: Categoria[]): boolean {
        const normalizar = (descricao: string) => descricao.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/gi, '')
            .toLocaleLowerCase('pt-BR');
        const tipos = categorias
            .filter(categoria => categoria.categoriaPaiId === null && categoria.tipoTransacao === 1)
            .map(categoria => normalizar(categoria.descricao));
        const aliasesAntigos = new Set([
            'essenciais', 'despesasesenciais', 'despesaessencial', 'lazer', 'naoessencial',
            'despesasnaoessenciais', 'flexivel', 'financeira', 'financeiras', 'despesasfinanceiras',
        ]);
        return !tipos.includes('essencial')
            || !tipos.includes('naoessenciais')
            || tipos.some(tipo => aliasesAntigos.has(tipo));
    }

    carregarDespesas() {
        if (!this.aguardandoResumoInicial) this.carregarResumoFatura();
        const revision = ++this.loadRevision;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.despesas = [];
        this.totalDespesas = 0;
        this.totalDespesasFiltradas = 0;
        this.totalResultadosDespesas = 0;
        this.totalPaginas = 0;
        this.totalPorConta = [];
        this.totaisPorContaBrutos = [];
        this.estadoCarregamento = 'loading';
        this.atualizarMensagemCarregamento();

        this.despesaService.consultarDespesas({
            mes,
            ano,
            idContaFinanceira: this.filtrosTransacoes.idContaFinanceira || undefined,
            idTipoDespesa: this.filtrosTransacoes.idTipoDespesa || undefined,
            idNaturezaDespesa: this.filtrosTransacoes.idNaturezaDespesa || undefined,
            pagina: this.paginaAtual,
            tamanhoPagina: this.tamanhoPagina
        })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (response) => {
                    if (revision !== this.loadRevision) return;
                    this.despesas = response.itens;
                    this.paginaAtual = response.paginaAtual;
                    this.tamanhoPagina = response.tamanhoPagina;
                    this.totalPaginas = response.totalPaginas;
                    this.totalResultadosDespesas = response.totalResultados;
                    this.totalDespesasFiltradas = response.valorTotalFiltrado;
                    this.totalDespesas = response.valorTotalFiltrado;
                    this.aplicarTotaisPorConta(response.totaisPorConta ?? this.montarTotaisPorConta(this.despesas));
                    this.estadoCarregamento = response.totalResultados > 0 ? 'loadedWithData' : 'emptyPeriod';
                    this.atualizarMensagemCarregamento();
                    this.verificarTrilhaOrganizador();
                },
                error: (erro) => {
                    if (revision !== this.loadRevision) return;
                    console.error('Erro ao carregar despesas', erro);
                    if (this.deveUsarConsultaLegada(erro)) {
                        this.carregarDespesasPorReferenciaLegada(mes, ano, revision);
                        return;
                    }

                    this.aplicarErroCarregamento();
                }
            });
    }

    alternarOpenFinance(ativo: boolean): void {
        this.mostrarOpenFinance = ativo;
        if (ativo) {
            this.carregarTransacoesOpenFinance();
            return;
        }

        this.openFinanceRevision++;
        this.transacoesOpenFinance = [];
        this.transacoesOpenFinanceEmRevisao = [];
        this.contasOpenFinanceDisponiveis = null;
        this.carregandoOpenFinance = false;
        this.erroOpenFinance = '';
        this.openFinanceConfiguracaoPendente = false;
    }

    carregarTransacoesOpenFinance(): void {
        if (!this.mostrarOpenFinance || !this.openFinanceService) return;

        const revision = ++this.openFinanceRevision;
        const inicio = this.obterDataMesInput(this.mesAtual);
        const fim = this.obterDataMesInput(new Date(
            this.mesAtual.getFullYear(),
            this.mesAtual.getMonth() + 1,
            0
        ));
        this.carregandoOpenFinance = true;
        this.erroOpenFinance = '';
        this.openFinanceConfiguracaoPendente = false;

        this.openFinanceService.obterVisaoGeralPluggy({ from: inicio, to: fim })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (overview) => {
                    if (revision !== this.openFinanceRevision || !this.mostrarOpenFinance) return;
                    this.contasOpenFinanceDisponiveis = overview.accounts?.length ?? 0;
                    const transactions = overview.transactions ?? [];
                    this.transacoesOpenFinance = transactions
                        .filter(transaction => transaction.classification === 'EXPENSE'
                            && transaction.registrationStatus !== 'REGISTERED');
                    this.transacoesOpenFinanceEmRevisao = transactions
                        .filter(transaction => transaction.classification === 'REVIEW'
                            && transaction.registrationStatus !== 'REGISTERED');
                    this.carregandoOpenFinance = false;
                },
                error: (error) => {
                    if (revision !== this.openFinanceRevision || !this.mostrarOpenFinance) return;
                    this.carregandoOpenFinance = false;
                    this.openFinanceConfiguracaoPendente = error?.status === 503;
                    this.erroOpenFinance = this.mensagemErroOpenFinance(error);
                }
            });
    }

    candidatosDespesa(transaction: PluggyTransactionPreview): PluggyDuplicateCandidate[] {
        const candidates = transaction.possibleDuplicateCandidates ??
            (transaction.duplicateCandidate ? [transaction.duplicateCandidate] : []);
        return candidates.filter(candidate => candidate.recordType === 'expense');
    }

    podeCadastrarOpenFinance(
        transaction: PluggyTransactionPreview,
        reviewedAs: 'expense' | null = null
    ): boolean {
        const classifiedExpense = transaction.classification === 'EXPENSE' && reviewedAs === null;
        const explicitExpenseReview = transaction.classification === 'REVIEW'
            && reviewedAs === 'expense'
            && transaction.direction === 'DEBIT'
            && ['POSTED', 'PENDING'].includes(transaction.status?.toUpperCase() ?? '');
        if (!classifiedExpense && !explicitExpenseReview) return false;
        return transaction.registrationStatus !== 'REGISTERED'
            && transaction.importable
            && this.valorEmReaisOpenFinance(transaction) > 0;
    }

    podeRevisarComoDespesa(transaction: PluggyTransactionPreview): boolean {
        return transaction.classification === 'REVIEW'
            && transaction.direction === 'DEBIT'
            && ['POSTED', 'PENDING'].includes(transaction.status?.toUpperCase() ?? '')
            && transaction.registrationStatus !== 'REGISTERED'
            && transaction.importable
            && this.valorEmReaisOpenFinance(transaction) > 0;
    }

    mensagemRevisaoClassificacaoOpenFinance(transaction: PluggyTransactionPreview): string {
        switch (transaction.classificationReason) {
            case 'PENDING_STATUS':
                return 'O banco ainda marca esta transaÃ§Ã£o como pendente. Confira se Ã© uma despesa e confirme o cadastro se desejar; valor e data podem mudar quando o banco a concluir.';
            case 'CONFLICTING_SIGNALS':
                return 'Os dados da instituiÃ§Ã£o apontam naturezas diferentes. Confira descriÃ§Ã£o, conta, data e valor antes de escolher como registrar.';
            case 'UNSUPPORTED_STATUS':
                return 'A situaÃ§Ã£o desta transaÃ§Ã£o nÃ£o permite confirmar um registro agora. Consulte a conexÃ£o novamente quando ela estiver concluÃ­da.';
            case 'UNSUPPORTED_VALUE':
                return 'NÃ£o foi possÃ­vel obter um valor confiÃ¡vel em reais. Revise a transaÃ§Ã£o sem registrÃ¡-la como despesa.';
            default:
                return 'NÃ£o foi possÃ­vel identificar a natureza desta transaÃ§Ã£o. Revise os dados e escolha um destino antes de continuar.';
        }
    }

    abrirCadastroOpenFinance(
        transaction: PluggyTransactionPreview,
        confirmouPossivelDuplicidade = false,
        reviewedAs: 'expense' | null = null
    ): void {
        if (!this.podeCadastrarOpenFinance(transaction, reviewedAs)) return;

        this.editando = false;
        this.limparLote();
        this.resetForm();
        this.novaDespesa = {
            ...this.novaDespesa,
            descricao: transaction.description,
            valor: this.valorEmReaisOpenFinance(transaction),
            data: this.obterDataCivil(transaction.date),
            mesReferencia: this.obterMesReferenciaInput(this.obterDataCivil(transaction.date))
        };
        this.transacaoOpenFinanceEmRevisao = transaction;
        this.classificacaoManualOpenFinance = reviewedAs;
        this.confirmouPossivelDuplicidadeOpenFinance = confirmouPossivelDuplicidade;
        this.aplicarCategoriaPadraoDespesa();
        this.aplicarSugestoesCadastroOpenFinance(transaction);
        this.abrirModal();
    }

    async confirmarCadastroSeparadoOpenFinance(
        transaction: PluggyTransactionPreview,
        reviewedAs: 'expense' | null = null
    ): Promise<void> {
        if (!this.podeCadastrarOpenFinance(transaction, reviewedAs)) return;

        const candidates = this.candidatosDespesa(transaction);
        if (candidates.length > 0) {
            const confirmation = await Swal.fire({
                title: 'PossÃ­vel despesa jÃ¡ cadastrada',
                text: 'Uma ou mais despesas parecem corresponder a esta transaÃ§Ã£o. Confira a lista antes de criar outra para evitar duplicidade.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Criar outra despesa',
                cancelButtonText: 'Revisar correspondÃªncias',
                confirmButtonColor: '#dc3545'
            });
            if (!confirmation.isConfirmed) return;
        }

        this.abrirCadastroOpenFinance(transaction, candidates.length > 0, reviewedAs);
    }

    async vincularDespesaOpenFinance(
        transaction: PluggyTransactionPreview,
        candidate: PluggyDuplicateCandidate,
        reviewedAs: 'expense' | null = null
    ): Promise<void> {
        if (transaction.registrationStatus === 'REGISTERED' || candidate.canLink === false) return;
        if (!this.podeCadastrarOpenFinance(transaction, reviewedAs)) return;
        const confirmation = await Swal.fire({
            title: reviewedAs ? 'Confirmar despesa e vincular?' : 'Manter e vincular?',
            text: reviewedAs
                ? `Ao confirmar esta movimentaÃ§Ã£o como despesa, a despesa â€œ${candidate.description}â€ serÃ¡ mantida sem alteraÃ§Ãµes e vinculada Ã  transaÃ§Ã£o bancÃ¡ria.${transaction.status?.toUpperCase() === 'PENDING' ? ' O banco ainda marca a transaÃ§Ã£o como pendente; valor e data podem mudar.' : ''}`
                : `A despesa â€œ${candidate.description}â€ serÃ¡ mantida sem alteraÃ§Ãµes e vinculada Ã  transaÃ§Ã£o bancÃ¡ria.`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Manter e vincular',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#198754'
        });
        if (!confirmation.isConfirmed) return;

        this.executarReconciliacao({
            transactionId: transaction.transactionId,
            action: 'link',
            ...(reviewedAs ? { reviewedClassification: reviewedAs } : {}),
            targetExpenseId: candidate.recordId,
            expectedDescription: candidate.description,
            expectedDate: candidate.date,
            expectedAmount: candidate.amount
        }, false);
    }

    async substituirDespesaOpenFinance(
        transaction: PluggyTransactionPreview,
        candidate: PluggyDuplicateCandidate,
        reviewedAs: 'expense' | null = null
    ): Promise<void> {
        if (transaction.registrationStatus === 'REGISTERED' || candidate.canReplace === false
            || !this.podeCadastrarOpenFinance(transaction, reviewedAs)) return;

        const novaData = this.obterDataCivil(transaction.date);
        const novoValor = this.valorEmReaisOpenFinance(transaction);
        const confirmation = await Swal.fire({
            title: 'Confirmar substituiÃ§Ã£o da despesa',
            html: `<div class="ym-openfinance-diff">
                <p class="ym-openfinance-diff__intro">Confira os dados da despesa antes de substituir:</p>
                <div class="ym-openfinance-diff__field">
                    <h3>DescriÃ§Ã£o</h3>
                    <div class="ym-openfinance-diff__values">
                        <div><span>Atual</span><strong>${this.escaparHtml(candidate.description)}</strong></div>
                        <div><span>Open Finance</span><strong>${this.escaparHtml(transaction.description)}</strong></div>
                    </div>
                </div>
                <div class="ym-openfinance-diff__field">
                    <h3>Data</h3>
                    <div class="ym-openfinance-diff__values">
                        <div><span>Atual</span><strong>${this.formatarData(candidate.date)}</strong></div>
                        <div><span>Open Finance</span><strong>${this.formatarData(novaData)}</strong></div>
                    </div>
                </div>
                <div class="ym-openfinance-diff__field">
                    <h3>Valor</h3>
                    <div class="ym-openfinance-diff__values">
                        <div><span>Atual</span><strong>${this.formatarValor(candidate.amount)}</strong></div>
                        <div><span>Open Finance</span><strong>${this.formatarValor(novoValor)}</strong></div>
                    </div>
                </div>
                <p class="ym-openfinance-diff__summary">${reviewedAs
                    ? 'Ao confirmar, vocÃª classifica esta transaÃ§Ã£o como despesa e substitui descriÃ§Ã£o, data e valor do lanÃ§amento atual.'
                    : 'Ao confirmar, vocÃª substitui descriÃ§Ã£o, data e valor do lanÃ§amento atual.'} A conta e a categoria permanecem como estÃ£o.</p>
                ${transaction.status?.toUpperCase() === 'PENDING'
                    ? '<p class="ym-openfinance-diff__warning">A transaÃ§Ã£o ainda estÃ¡ pendente no banco. Valor e data podem mudar quando ela for concluÃ­da.</p>'
                    : ''}
            </div>`,
            customClass: { popup: 'ym-openfinance-replace-popup' },
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Substituir despesa',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        });
        if (!confirmation.isConfirmed) return;

        this.executarReconciliacao({
            transactionId: transaction.transactionId,
            action: 'replace',
            ...(reviewedAs ? { reviewedClassification: reviewedAs } : {}),
            targetExpenseId: candidate.recordId,
            expectedDescription: candidate.description,
            expectedDate: candidate.date,
            expectedAmount: candidate.amount,
            description: transaction.description,
            date: novaData,
            amount: novoValor
        }, true);
    }

    isTransacaoImportavel(transaction: PluggyTransactionPreview): boolean {
        if (transaction.classification !== 'EXPENSE') return false;
        if (!this.podeCadastrarOpenFinance(transaction)) return false;
        return transaction.status?.toUpperCase() === 'POSTED';
    }

    podeReconciliarCandidataDespesa(transaction: PluggyTransactionPreview): boolean {
        return this.isTransacaoImportavel(transaction) || this.podeRevisarComoDespesa(transaction);
    }

    classificacaoConfirmadaParaDespesa(transaction: PluggyTransactionPreview): 'expense' | null {
        return transaction.classification === 'REVIEW' ? 'expense' : null;
    }

    textoStatusOpenFinance(transaction: PluggyTransactionPreview): string {
        if (transaction.registrationStatus === 'REGISTERED') {
            return transaction.registeredRecordType === 'revenue'
                ? 'JÃ¡ cadastrada como receita'
                : 'JÃ¡ cadastrada como despesa';
        }
        if (!this.isTransacaoImportavel(transaction)) return transaction.importUnavailableReason
            || 'A transaÃ§Ã£o estÃ¡ pendente ou nÃ£o pode ser classificada como despesa.';
        const count = this.candidatosDespesa(transaction).length;
        return count > 0 ? `${count} possÃ­vel(is) correspondÃªncia(s) manual(is)` : 'Ainda nÃ£o cadastrada';
    }

    private executarReconciliacao(
        request: PluggyExpenseReconciliationRequest,
        recarregarDespesas: boolean
    ): void {
        if (!this.openFinanceService) return;
        this.openFinanceService.reconciliarDespesaPluggy(request)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.carregarTransacoesOpenFinance();
                    if (recarregarDespesas) this.carregarDespesas();
                    void Swal.fire({
                        title: 'ReconciliaÃ§Ã£o concluÃ­da',
                        text: request.action === 'link'
                            ? 'A despesa existente foi mantida e vinculada.'
                            : 'A despesa foi atualizada com os dados revisados.',
                        icon: 'success',
                        confirmButtonText: 'Continuar'
                    });
                },
                error: (error) => {
                    void Swal.fire({
                        title: 'NÃ£o foi possÃ­vel concluir',
                        text: this.mensagemErroOpenFinance(error),
                        icon: 'error',
                        confirmButtonText: 'Entendi'
                    });
                    this.carregarTransacoesOpenFinance();
                }
            });
    }

    valorEmReaisOpenFinance(transaction: PluggyTransactionPreview): number {
        const currency = transaction.currencyCode?.toUpperCase();
        const amount = currency === 'BRL'
            ? transaction.amount
            : transaction.accountCurrencyCode?.toUpperCase() === 'BRL'
                ? transaction.amountInAccountCurrency
                : null;
        return amount === null || amount === undefined ? 0 : Math.round(Math.abs(amount) * 100) / 100;
    }

    formatarDataOpenFinance(value: string): string {
        return this.formatarData(this.obterDataCivil(value));
    }

    formatarValorOrigemOpenFinance(transaction: PluggyTransactionPreview): string {
        const amount = Math.abs(transaction.amount);
        try {
            return new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: transaction.currencyCode || transaction.accountCurrencyCode || 'BRL'
            }).format(amount);
        } catch {
            return `${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(amount)} ${transaction.currencyCode}`;
        }
    }

    private obterDataCivil(value: string): string {
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
        const timestamp = Date.parse(value);
        if (!Number.isFinite(timestamp)) return value.substring(0, 10);
        return new Date(timestamp - 3 * 60 * 60 * 1000).toISOString().substring(0, 10);
    }

    private obterDataMesInput(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    formatarValor(value: number): string {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    }

    private escaparHtml(value: string): string {
        return value.replace(/[&<>"']/g, character => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[character] ?? character);
    }

    private mensagemErroOpenFinance(error: any): string {
        const code = error?.error?.code;
        if (code === 'consent_expired') return 'A autorizaÃ§Ã£o do Open Finance expirou. Reconecte a instituiÃ§Ã£o e tente novamente.';
        if (code === 'candidate_changed') return 'A despesa mudou desde a comparaÃ§Ã£o. Atualize a lista e revise a correspondÃªncia novamente.';
        if (code === 'already_registered') return 'Esta transaÃ§Ã£o jÃ¡ foi cadastrada. A lista serÃ¡ atualizada.';
        if (code === 'duplicate_confirmation_required') return 'HÃ¡ uma possÃ­vel despesa correspondente. Revise a candidata ou confirme a criaÃ§Ã£o separada.';
        if (error?.status === 409) return 'Esta transaÃ§Ã£o ou despesa jÃ¡ foi vinculada. Atualize a lista antes de tentar novamente.';
        if (error?.status === 403) return 'Sua sessÃ£o nÃ£o tem acesso a esta integraÃ§Ã£o.';
        if (error?.status === 503) return 'O Meu Pluggy ainda nÃ£o estÃ¡ configurado no servidor. Acesse Open Finance para conferir a configuraÃ§Ã£o antes de consultar as transaÃ§Ãµes.';
        if (error?.status === 502 || error?.status === 0) return 'A instituiÃ§Ã£o estÃ¡ indisponÃ­vel no momento. Tente novamente em alguns instantes.';
        return error?.error?.message || 'NÃ£o foi possÃ­vel carregar ou salvar as transaÃ§Ãµes Open Finance. Tente novamente.';
    }

    abrirOpenFinance(): void {
        void this.router.navigate(['/openfinance']);
    }

    carregarRecorrencias() {
        if (!this.regraAtiva('despesas.recorrencia')) return;
        this.carregandoRecorrencias = true;

        this.despesaRecorrenteService.listar()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (response) => {
                    this.recorrencias = response.itens ?? [];
                    this.carregandoRecorrencias = false;
                },
                error: (erro) => {
                    console.error('Erro ao carregar despesas recorrentes', erro);
                    this.recorrencias = [];
                    this.carregandoRecorrencias = false;
                }
            });
    }

    carregarSugestoesRecorrentes() {
        if (!this.regraAtiva('despesas.recorrencia')) return;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.carregandoSugestoesRecorrentes = true;

        this.despesaRecorrenteService.listarSugestoes(mes, ano)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (response) => {
                    this.sugestoesRecorrentes = response.itens ?? [];
                    this.carregandoSugestoesRecorrentes = false;
                    this.cancelarEdicaoSugestao();
                },
                error: (erro) => {
                    console.error('Erro ao carregar sugestÃµes recorrentes', erro);
                    this.sugestoesRecorrentes = [];
                    this.carregandoSugestoesRecorrentes = false;
                }
            });
    }

    podeAdicionarComoDespesa(recorrencia: DespesaRecorrenteResponse): boolean {
        return recorrencia.ativa &&
            !this.carregandoSugestoesRecorrentes &&
            !this.salvandoSugestaoRecorrente &&
            this.obterSugestaoRecorrencia(recorrencia.id)?.status === 'Pendente';
    }

    obterTituloAdicionarDespesa(recorrencia: DespesaRecorrenteResponse): string {
        if (this.carregandoSugestoesRecorrentes) return 'Carregando sugestÃµes recorrentes';
        if (this.salvandoSugestaoRecorrente) return 'Adicionando despesa recorrente';
        if (!recorrencia.ativa) return 'Ative a recorrÃªncia para adicionar uma despesa';

        const sugestao = this.obterSugestaoRecorrencia(recorrencia.id);
        if (sugestao?.status === 'Pendente') return `Adicionar despesa: ${recorrencia.descricao}`;
        if (sugestao?.status === 'Confirmada') return 'Despesa deste mÃªs jÃ¡ adicionada';
        if (sugestao?.status === 'Ignorada') return 'SugestÃ£o deste mÃªs foi ignorada';
        return 'Nenhuma sugestÃ£o pendente para esta recorrÃªncia neste mÃªs';
    }

    adicionarRecorrenciaComoDespesa(recorrencia: DespesaRecorrenteResponse) {
        if (!this.podeAdicionarComoDespesa(recorrencia)) return;

        const sugestao = this.obterSugestaoRecorrencia(recorrencia.id);
        if (sugestao) this.confirmarSugestao(sugestao);
    }

    private obterSugestaoRecorrencia(recorrenciaId: string): SugestaoDespesaRecorrenteResponse | undefined {
        return this.sugestoesRecorrentes.find(sugestao => sugestao.despesaRecorrenteId === recorrenciaId);
    }

    private carregarDespesasPorReferenciaLegada(mes: number, ano: number, revision: number) {
        this.despesaService.obterPorReferencia(mes, ano)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (dados) => {
                    if (revision !== this.loadRevision) return;
                    this.aplicarResultadoLocal(dados);
                },
                error: (erro) => {
                    if (revision !== this.loadRevision) return;
                    console.error('Erro ao carregar despesas por referÃªncia', erro);
                    this.aplicarErroCarregamento();
                }
            });
    }

    private aplicarResultadoLocal(dados: Despesa[]) {
        const filtradas = this.filtrarDespesasLocalmente(dados)
            .sort((a, b) => {
                const data = new Date(b.data).getTime() - new Date(a.data).getTime();
                return data !== 0 ? data : b.id.localeCompare(a.id);
            });

        const totalResultados = filtradas.length;
        const totalPaginas = totalResultados === 0
            ? 0
            : Math.ceil(totalResultados / this.tamanhoPagina);

        if (totalPaginas > 0 && this.paginaAtual > totalPaginas) {
            this.paginaAtual = totalPaginas;
        }

        const inicio = totalResultados === 0 ? 0 : (this.paginaAtual - 1) * this.tamanhoPagina;
        this.despesas = filtradas.slice(inicio, inicio + this.tamanhoPagina);
        this.totalResultadosDespesas = totalResultados;
        this.totalPaginas = totalPaginas;
        this.totalDespesasFiltradas = filtradas.reduce((soma, despesa) => soma + this.obterValorLiquidoDespesa(despesa), 0);
        this.totalDespesas = this.totalDespesasFiltradas;
        this.aplicarTotaisPorConta(this.montarTotaisPorConta(filtradas));
        this.estadoCarregamento = totalResultados > 0 ? 'loadedWithData' : 'emptyPeriod';
        this.atualizarMensagemCarregamento();
        this.verificarTrilhaOrganizador();
    }

    private filtrarDespesasLocalmente(despesas: Despesa[]): Despesa[] {
        return despesas.filter(despesa => {
            const contaOk = !this.filtrosTransacoes.idContaFinanceira ||
                despesa.idContaFinanceira === this.filtrosTransacoes.idContaFinanceira;
            const tipoOk = this.categoriaPertenceAoFiltro(
                despesa.idCategoria,
                this.filtrosTransacoes.idTipoDespesa);
            const naturezaOk = this.categoriaPertenceAoFiltro(
                despesa.idCategoria,
                this.filtrosTransacoes.idNaturezaDespesa);

            return contaOk && tipoOk && naturezaOk;
        });
    }

    private categoriaPertenceAoFiltro(idCategoria: string, idFiltro: string): boolean {
        if (!idFiltro) return true;
        return this.obterCategoriaEDescendentes(idFiltro).has(idCategoria);
    }

    private obterCategoriaEDescendentes(idRaiz: string): Set<string> {
        const ids = new Set<string>([idRaiz]);
        let adicionou = true;

        while (adicionou) {
            adicionou = false;
            this.despesaService.todasCategorias.forEach(categoria => {
                if (categoria.categoriaPaiId && ids.has(categoria.categoriaPaiId) && !ids.has(categoria.id)) {
                    ids.add(categoria.id);
                    adicionou = true;
                }
            });
        }

        return ids;
    }

    private aplicarErroCarregamento() {
        this.despesas = [];
        this.totalDespesas = 0;
        this.totalDespesasFiltradas = 0;
        this.totalResultadosDespesas = 0;
        this.totalPaginas = 0;
        this.totalPorConta = [];
        this.totaisPorContaBrutos = [];
        this.estadoCarregamento = 'loadError';
        this.atualizarMensagemCarregamento();
    }

    private deveUsarConsultaLegada(erro: unknown): boolean {
        const status = (erro as { status?: number })?.status;
        return status === 0 || status === 404 || status === 405;
    }

    calcularTotalPorConta() {
        this.aplicarTotaisPorConta(this.montarTotaisPorConta(this.despesas));
    }

    private montarTotaisPorConta(despesas: Despesa[]) {
        const totalMap: { [id: string]: number } = {};
        despesas.forEach(d => {
            totalMap[d.idContaFinanceira] = (totalMap[d.idContaFinanceira] || 0) + this.obterValorLiquidoDespesa(d);
        });

        return Object.entries(totalMap).map(([id, valor]) => ({
            idContaFinanceira: id,
            valor
        }));
    }

    private aplicarTotaisPorConta(totais: { idContaFinanceira: string; valor: number }[]) {
        this.totaisPorContaBrutos = totais;
        this.totalPorConta = totais.map(total => ({
            descricao: this.obterNomeConta(total.idContaFinanceira),
            valor: total.valor
        })).sort((a, b) => b.valor - a.valor);
    }

    // ==============================================================
    // NAVEGAÃ‡ÃƒO
    // ==============================================================

    public mudarMes(direcao: number) {
        this.financialContext.setPeriod(this.mesAtual);
        this.financialContext.shiftPeriod(direcao);
        this.mesAtual = this.financialContext.period().date;
        this.paginaAtual = 1;
        this.carregarDespesas();
        this.carregarTransacoesOpenFinance();
        this.carregarSugestoesRecorrentes();
    }

    selecionarContaConciliacao(): void { this.carregarResumoFatura(); }

    alternarDetalhesDespesa(id: string): void {
        this.despesaDetalhadaId = this.despesaDetalhadaId === id ? null : id;
    }

    carregarResumoFatura(): void {
        const revision = ++this.resumoFaturaRevision;
        this.resumoFatura = null;
        this.valorFaturaInput = null;
        this.erroResumoFatura = '';
        this.carregandoResumoFatura = false;
        if (!this.regraAtiva('despesas.conciliacao-fatura-cartao') || !this.contaConciliacaoId || !this.conciliacaoFaturaService) return;
        this.carregandoResumoFatura = true;
        const contaId = this.contaConciliacaoId;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.conciliacaoFaturaService.obter(contaId, mes, ano).pipe(takeUntil(this.destroy$)).subscribe({
            next: resumo => {
                if (revision !== this.resumoFaturaRevision) return;
                this.resumoFatura = resumo;
                this.valorFaturaInput = resumo.valorInformado;
                this.carregandoResumoFatura = false;
            },
            error: () => {
                if (revision !== this.resumoFaturaRevision) return;
                this.erroResumoFatura = 'NÃ£o foi possÃ­vel consultar a fatura. Tente novamente.';
                this.carregandoResumoFatura = false;
            }
        });
    }

    salvarValorFatura(): void {
        if (!this.regraAtiva('despesas.conciliacao-fatura-cartao') || !this.contaConciliacaoId || !this.conciliacaoFaturaService || this.salvandoValorFatura) return;
        const valor = this.valorFaturaInput;
        if (valor === null || !Number.isFinite(valor) || valor < 0 || Math.abs(Math.round(valor * 100) - valor * 100) > 1e-7) {
            this.erroResumoFatura = 'Informe um valor nÃ£o negativo com atÃ© dois centavos.';
            return;
        }
        const revision = ++this.resumoFaturaRevision;
        this.erroResumoFatura = '';
        this.salvandoValorFatura = true;
        this.conciliacaoFaturaService.salvar(this.contaConciliacaoId, {
            mes: this.mesAtual.getMonth() + 1,
            ano: this.mesAtual.getFullYear(),
            valorInformado: valor
        }).pipe(takeUntil(this.destroy$)).subscribe({
            next: resumo => {
                this.salvandoValorFatura = false;
                if (revision !== this.resumoFaturaRevision) return;
                this.resumoFatura = resumo;
                this.valorFaturaInput = resumo.valorInformado;
            },
            error: () => {
                this.salvandoValorFatura = false;
                if (revision !== this.resumoFaturaRevision) return;
                this.erroResumoFatura = 'NÃ£o foi possÃ­vel salvar o valor da fatura. Tente novamente.';
            }
        });
    }

    alternarConferencia(despesa: Despesa): void {
        if (!this.regraAtiva('despesas.conciliacao-fatura-cartao') || this.marcandoConferenciaId) return;
        this.marcandoConferenciaId = despesa.id;
        this.erroConferencia = '';
        this.despesaService.definirConferencia(despesa.id, !despesa.conferida)
            .pipe(takeUntil(this.destroy$)).subscribe({
                next: atualizada => {
                    despesa.conferida = atualizada.conferida;
                    this.marcandoConferenciaId = '';
                    this.carregarResumoFatura();
                },
                error: () => {
                    this.marcandoConferenciaId = '';
                    this.erroConferencia = 'NÃ£o foi possÃ­vel salvar a conferÃªncia. Tente novamente.';
                }
            });
    }

    public abrirCalendario() {
        const el = this.calendarioInput.nativeElement as HTMLInputElement & { showPicker?: () => void };
        if (typeof el.showPicker === 'function') {
            el.showPicker();
        } else {
            el.click();
        }
    }

    public selecionarMesDoCalendario(event: Event) {
        const input = event.target as HTMLInputElement;
        const [ano, mes] = input.value.split('-').map(Number);
        this.financialContext.setPeriod(new Date(ano, mes - 1, 1));
        this.mesAtual = this.financialContext.period().date;
        this.paginaAtual = 1;
        this.carregarDespesas();
        this.carregarTransacoesOpenFinance();
        this.carregarSugestoesRecorrentes();
    }

    selecionarMes(periodo: Date): void {
        this.financialContext.setPeriod(periodo);
        this.mesAtual = this.financialContext.period().date;
        this.paginaAtual = 1;
        this.carregarDespesas();
        this.carregarTransacoesOpenFinance();
        this.carregarSugestoesRecorrentes();
    }

    logout(): void {
        this.authService.logout();
        this.router.navigate(['/login']);
    }

    // ==============================================================
    // MODAL
    // ==============================================================

    abrirModalDespesa() {
        this.editando = false;
        this.transacaoOpenFinanceEmRevisao = null;
        this.classificacaoManualOpenFinance = null;
        this.confirmouPossivelDuplicidadeOpenFinance = false;
        this.limparLote();
        this.resetForm();
        this.aplicarCategoriaPadraoDespesa();
        this.resetParcelamento();
        this.abrirModal();
    }

    abrirModalEditar(despesa: Despesa) {
        this.editando = true;
        this.transacaoOpenFinanceEmRevisao = null;
        this.classificacaoManualOpenFinance = null;
        this.confirmouPossivelDuplicidadeOpenFinance = false;
        this.resetParcelamento();
        this.novaDespesa = {
            id: despesa.id,
            descricao: despesa.descricao,
            valor: despesa.valor,
            data: new Date(despesa.data).toISOString().split('T')[0],
            mesReferencia: this.obterMesReferenciaInput(despesa.mesReferencia || despesa.data),
            idContaFinanceira: despesa.idContaFinanceira || '',
            idTipoDespesa: '',
            idNaturezaDespesa: '',
            idCategoriaEspecifica: ''
        };
        this.carregarCascataCategoria(despesa.idCategoria);
        this.abrirModal();
    }

    private abrirModal() {
        const modal = new (window as any).bootstrap.Modal(document.getElementById('modalDespesa'));
        modal.show();
    }

    private resetForm() {
        this.novaDespesa = {
            id: '', descricao: '', valor: 0, data: new Date().toISOString().split('T')[0],
            mesReferencia: this.obterMesReferenciaInput(this.mesAtual),
            idContaFinanceira: '', idTipoDespesa: '', idNaturezaDespesa: '', idCategoriaEspecifica: ''
        };
        this.naturezasDespesa = [];
        this.categoriasEspecificas = [];
        this.usarNovaCategoriaOpenFinance = false;
        this.categoriaOpenFinanceNovaDescricao = '';
        this.categoriaOpenFinanceNovaParentId = '';
        this.resetParcelamento();
    }

    private aplicarCategoriaPadraoDespesa() {
        if (this.editando || this.novaDespesa.idTipoDespesa || this.tiposDespesa.length === 0) return;

        const porDescricao = (itens: Categoria[], descricao: string) =>
            itens.find(item => item.descricao.localeCompare(descricao, 'pt-BR', { sensitivity: 'base' }) === 0);
        const todas = this.despesaService.todasCategorias;
        const tipo = porDescricao(this.tiposDespesa, 'Essencial')
            ?? porDescricao(this.tiposDespesa, 'Essenciais')
            ?? this.tiposDespesa[0];
        this.novaDespesa.idTipoDespesa = tipo.id;
        this.naturezasDespesa = todas.filter(categoria => categoria.categoriaPaiId === tipo.id);

        const natureza = porDescricao(this.naturezasDespesa, 'AlimentaÃ§Ã£o') ?? this.naturezasDespesa[0];
        if (!natureza) return;
        this.novaDespesa.idNaturezaDespesa = natureza.id;
        this.categoriasEspecificas = todas.filter(categoria => categoria.categoriaPaiId === natureza.id);

        const categoriaPadrao = porDescricao(this.categoriasEspecificas, 'Mercado') ?? this.categoriasEspecificas[0];
        if (categoriaPadrao) this.novaDespesa.idCategoriaEspecifica = categoriaPadrao.id;
    }

    private aplicarSugestoesCadastroOpenFinance(transaction: PluggyTransactionPreview): void {
        this.aplicarContaOpenFinance(transaction);

        const mappedCategory = transaction.mappedCategoryId
            ? this.despesaService.todasCategorias.find(category => category.id === transaction.mappedCategoryId)
            : undefined;
        if (mappedCategory) {
            this.usarNovaCategoriaOpenFinance = false;
            this.categoriaOpenFinanceNovaDescricao = '';
            this.categoriaOpenFinanceNovaParentId = '';
            this.carregarCascataCategoria(mappedCategory.id);
            return;
        }

        if (transaction.requiresCategoryConfirmation) {
            this.usarNovaCategoriaOpenFinance = false;
            this.categoriaOpenFinanceNovaDescricao = '';
            this.categoriaOpenFinanceNovaParentId = '';
            this.limparCategoriaSelecionadaOpenFinance();
            return;
        }

        const sourceCategory = transaction.category?.trim();
        if (!sourceCategory) return;

        const matches = this.encontrarCorrespondenciasCategoria(sourceCategory);
        if (matches.length === 1) {
            this.usarNovaCategoriaOpenFinance = false;
            this.categoriaOpenFinanceNovaDescricao = '';
            this.categoriaOpenFinanceNovaParentId = '';
            this.carregarCascataCategoria(matches[0].id);
            return;
        }

        this.limparCategoriaSelecionadaOpenFinance();
        if (matches.length > 1) return;

        this.usarNovaCategoriaOpenFinance = true;
        this.categoriaOpenFinanceNovaDescricao = sourceCategory;
        this.categoriaOpenFinanceNovaParentId = this.tiposDespesa[0]?.id ?? '';
    }

    private encontrarCorrespondenciasCategoria(sourceCategory: string): Categoria[] {
        const normalizedSource = this.normalizarCategoriaOpenFinance(sourceCategory);
        const aliases: Record<string, string[]> = {
            supermercado: ['supermercado', 'supermercados', 'mercado', 'supermarket', 'supermarkets', 'grocery', 'groceries'],
            compras: ['compras', 'shopping', 'onlineshopping', 'purchase', 'purchases'],
            farmacia: ['farmacia', 'farmacias', 'drogaria', 'pharmacy', 'pharmacies', 'drugstore'],
            dentista: ['dentista', 'dentist'],
            otica: ['otica', 'optica', 'optometry'],
            consultasexames: ['consultaseexames', 'hospitalclinicsandlabs'],
            eletronicos: ['eletronicos', 'electronics'],
            pet: ['pet', 'petsuppliesandvet', 'veterinario'],
            livraria: ['livraria', 'bookstore', 'books'],
            restaurante: ['restaurante', 'eatingout'],
            servicos: ['servicos', 'service', 'services'],
            vestuario: ['vestuario', 'vestuarios', 'roupa', 'roupas', 'clothing', 'clothes', 'apparel'],
            transporte: ['transporte', 'transportes', 'transport', 'transportation']
        };
        const aliasGroup = Object.values(aliases).find(group => group.includes(normalizedSource));
        const acceptedNames = aliasGroup ?? [normalizedSource];
        return this.despesaService.todasCategorias.filter(category =>
            category.tipoTransacao === 1
            && acceptedNames.includes(this.normalizarCategoriaOpenFinance(category.descricao))
        );
    }

    private normalizarCategoriaOpenFinance(value: string): string {
        return value.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleLowerCase('pt-BR')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim()
            .replace(/\s+/g, ' ');
    }

    private aplicarContaOpenFinance(transaction: PluggyTransactionPreview): void {
        this.novaDespesa.idContaFinanceira = '';
        if (transaction.linkedContaFinanceiraId) {
            if (this.contas.some(account => account.id === transaction.linkedContaFinanceiraId))
                this.novaDespesa.idContaFinanceira = transaction.linkedContaFinanceiraId;
            return;
        }
        const sourceNames = [transaction.institutionName, transaction.accountName, transaction.accountOriginalName]
            .filter((value): value is string => !!value)
            .map(value => this.normalizarCategoriaOpenFinance(value))
            .join(' ');
        const isC6 = /\b(?:c6|c6bank)\b/.test(sourceNames);
        const isNubank = /\b(?:nubank|nu bank|nu pagamentos)\b/.test(sourceNames);
        if (isC6 === isNubank) return;

        const aliases = isC6 ? ['c6bank', 'bancoc6', 'c6'] : ['nubank', 'nupagamentos'];
        const matchingAccounts = this.contas.filter(account =>
            aliases.includes(this.normalizarCategoriaOpenFinance(account.descricao ?? '').replace(/\s/g, ''))
        );
        if (matchingAccounts.length === 1) this.novaDespesa.idContaFinanceira = matchingAccounts[0].id;
    }

    private limparCategoriaSelecionadaOpenFinance(): void {
        this.novaDespesa.idTipoDespesa = '';
        this.novaDespesa.idNaturezaDespesa = '';
        this.novaDespesa.idCategoriaEspecifica = '';
        this.naturezasDespesa = [];
        this.categoriasEspecificas = [];
    }

    usarCategoriaExistenteOpenFinance(): void {
        this.usarNovaCategoriaOpenFinance = false;
        this.categoriaOpenFinanceNovaDescricao = '';
        this.categoriaOpenFinanceNovaParentId = '';
        this.limparCategoriaSelecionadaOpenFinance();
    }

    usarNovaCategoriaOpenFinanceAgora(): void {
        this.usarNovaCategoriaOpenFinance = true;
        this.categoriaOpenFinanceNovaDescricao = this.transacaoOpenFinanceEmRevisao?.category?.trim() ?? '';
        this.categoriaOpenFinanceNovaParentId = this.novaDespesa.idTipoDespesa || this.tiposDespesa[0]?.id || '';
        this.limparCategoriaSelecionadaOpenFinance();
    }

    nomeCategoriaPaiOpenFinance(category: Categoria): string {
        const all = this.despesaService.todasCategorias;
        const parent = all.find(item => item.id === category.categoriaPaiId);
        return parent ? `${parent.descricao} â€º ${category.descricao}` : category.descricao;
    }

    private obterProfundidadeCategoria(category: Categoria, categories: Categoria[]): number {
        let depth = 0;
        let parentId = category.categoriaPaiId;
        const visited = new Set<string>([category.id]);
        while (parentId) {
            if (visited.has(parentId)) return Number.MAX_SAFE_INTEGER;
            visited.add(parentId);
            const parent = categories.find(item => item.id === parentId);
            if (!parent) return Number.MAX_SAFE_INTEGER;
            depth++;
            parentId = parent.categoriaPaiId;
        }
        return depth;
    }

    private resetParcelamento() {
        this.parcelamentoAtivo = false;
        this.quantidadeParcelas = 1;
        this.parcelasPreview = [];
        this.salvandoDespesa = false;
        this.salvandoParcelamento = false;
    }

    // ==============================================================
    // DESPESAS RECORRENTES
    // ==============================================================

    abrirModalRecorrencia(recorrencia?: DespesaRecorrenteResponse) {
        this.recorrenciaEditandoId = recorrencia?.id ?? '';
        this.novaRecorrencia = this.criarFormularioRecorrencia(recorrencia);
        this.naturezasRecorrencia = [];
        this.categoriasRecorrencia = [];

        if (recorrencia) {
            this.carregarCascataRecorrencia(recorrencia.idCategoria);
        }

        const modal = new (window as any).bootstrap.Modal(document.getElementById('modalRecorrencia'));
        modal.show();
    }

    salvarRecorrencia() {
        if (this.salvandoRecorrencia) return;

        if (!this.recorrenciaValida()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload = this.montarPayloadRecorrencia();
        const request$ = this.recorrenciaEditandoId
            ? this.despesaRecorrenteService.atualizar(this.recorrenciaEditandoId, payload)
            : this.despesaRecorrenteService.criar(payload);

        this.salvandoRecorrencia = true;

        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.salvandoRecorrencia = false;
                this.fecharModalPorId('modalRecorrencia');
                this.carregarRecorrencias();
                this.carregarSugestoesRecorrentes();
                Swal.fire({
                    icon: 'success',
                    title: this.recorrenciaEditandoId ? 'RecorrÃªncia atualizada!' : 'RecorrÃªncia cadastrada!',
                    timer: 2000,
                    showConfirmButton: false
                });
            },
            error: (erro) => {
                this.salvandoRecorrencia = false;
                Swal.fire({
                    icon: 'error',
                    title: 'Erro ao salvar recorrÃªncia!',
                    text: this.extrairMensagemErroSalvar(erro),
                    confirmButtonColor: '#dc3545'
                });
            }
        });
    }

    desativarRecorrencia(recorrencia: DespesaRecorrenteResponse) {
        Swal.fire({
            title: 'Desativar recorrÃªncia?',
            text: 'As sugestÃµes futuras deixarÃ£o de ser apresentadas.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Desativar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed) return;

            this.despesaRecorrenteService.desativar(recorrencia.id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.carregarRecorrencias();
                        this.carregarSugestoesRecorrentes();
                        Swal.fire('Desativada!', '', 'success');
                    },
                    error: () => Swal.fire('Erro!', 'NÃ£o foi possÃ­vel desativar a recorrÃªncia.', 'error')
                });
        });
    }

    encerrarRecorrencia(recorrencia: DespesaRecorrenteResponse) {
        const hoje = new Date().toISOString().split('T')[0];

        Swal.fire({
            title: 'Encerrar recorrÃªncia',
            input: 'date',
            inputValue: this.normalizarDataInput(recorrencia.dataTermino) || hoje,
            showCancelButton: true,
            confirmButtonText: 'Encerrar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed || !result.value) return;

            this.despesaRecorrenteService.encerrar(recorrencia.id, { dataTermino: result.value })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.carregarRecorrencias();
                        this.carregarSugestoesRecorrentes();
                        Swal.fire('Encerrada!', '', 'success');
                    },
                    error: () => Swal.fire('Erro!', 'NÃ£o foi possÃ­vel encerrar a recorrÃªncia.', 'error')
                });
        });
    }

    recorrenciaValida(): boolean {
        return !!(
            this.novaRecorrencia.descricao &&
            this.novaRecorrencia.valorPrevisto > 0 &&
            this.novaRecorrencia.dataVencimento &&
            this.novaRecorrencia.dataInicio &&
            this.novaRecorrencia.idContaFinanceira &&
            this.novaRecorrencia.idTipoDespesa &&
            this.novaRecorrencia.idNaturezaDespesa
        );
    }

    onTipoRecorrenciaChange() {
        const tipoId = this.novaRecorrencia.idTipoDespesa;
        this.naturezasRecorrencia = tipoId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === tipoId)
            : [];
        this.novaRecorrencia.idNaturezaDespesa = '';
        this.novaRecorrencia.idCategoriaEspecifica = '';
        this.categoriasRecorrencia = [];
    }

    onNaturezaRecorrenciaChange() {
        const naturezaId = this.novaRecorrencia.idNaturezaDespesa;
        this.categoriasRecorrencia = naturezaId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === naturezaId)
            : [];
        this.novaRecorrencia.idCategoriaEspecifica = '';
    }

    editarSugestao(sugestao: SugestaoDespesaRecorrenteResponse) {
        if (sugestao.status !== 'Pendente') return;

        this.sugestaoEmEdicaoId = sugestao.ocorrenciaId;
        this.confirmacaoSugestao = this.criarFormularioSugestao(sugestao);
        this.naturezasSugestao = [];
        this.categoriasSugestao = [];
        this.carregarCascataSugestao(sugestao.idCategoria);
    }

    cancelarEdicaoSugestao() {
        this.sugestaoEmEdicaoId = '';
        this.confirmacaoSugestao = this.criarFormularioSugestao();
        this.naturezasSugestao = [];
        this.categoriasSugestao = [];
    }

    confirmarSugestao(sugestao: SugestaoDespesaRecorrenteResponse) {
        if (this.salvandoSugestaoRecorrente || sugestao.status !== 'Pendente') return;

        const editandoSugestao = this.sugestaoEmEdicaoId === sugestao.ocorrenciaId;

        if (editandoSugestao && !this.sugestaoEditadaValida()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload = editandoSugestao ? this.montarPayloadSugestao() : {};
        this.salvandoSugestaoRecorrente = true;

        this.despesaRecorrenteService.confirmarSugestao(sugestao.ocorrenciaId, payload)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.salvandoSugestaoRecorrente = false;
                    this.cancelarEdicaoSugestao();
                    this.carregarSugestoesRecorrentes();
                    this.carregarDespesas();
                    Swal.fire({
                        icon: 'success',
                        title: 'Despesa confirmada!',
                        timer: 1800,
                        showConfirmButton: false
                    });
                },
                error: (erro) => {
                    this.salvandoSugestaoRecorrente = false;
                    Swal.fire({
                        icon: 'error',
                        title: 'Erro ao confirmar sugestÃ£o!',
                        text: this.extrairMensagemErroSalvar(erro),
                        confirmButtonColor: '#dc3545'
                    });
                }
            });
    }

    ignorarSugestao(sugestao: SugestaoDespesaRecorrenteResponse) {
        if (this.salvandoSugestaoRecorrente || sugestao.status !== 'Pendente') return;

        Swal.fire({
            title: 'Ignorar sugestÃ£o?',
            text: 'Essa sugestÃ£o mensal serÃ¡ cancelada, sem afetar os prÃ³ximos meses.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ignorar',
            cancelButtonText: 'Voltar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed) return;

            this.salvandoSugestaoRecorrente = true;
            this.despesaRecorrenteService.ignorarSugestao(sugestao.ocorrenciaId)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.salvandoSugestaoRecorrente = false;
                        this.cancelarEdicaoSugestao();
                        this.carregarSugestoesRecorrentes();
                        Swal.fire('Ignorada!', '', 'success');
                    },
                    error: () => {
                        this.salvandoSugestaoRecorrente = false;
                        Swal.fire('Erro!', 'NÃ£o foi possÃ­vel ignorar a sugestÃ£o.', 'error');
                    }
                });
        });
    }

    onTipoSugestaoChange() {
        const tipoId = this.confirmacaoSugestao.idTipoDespesa;
        this.naturezasSugestao = tipoId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === tipoId)
            : [];
        this.confirmacaoSugestao.idNaturezaDespesa = '';
        this.confirmacaoSugestao.idCategoriaEspecifica = '';
        this.categoriasSugestao = [];
    }

    onNaturezaSugestaoChange() {
        const naturezaId = this.confirmacaoSugestao.idNaturezaDespesa;
        this.categoriasSugestao = naturezaId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === naturezaId)
            : [];
        this.confirmacaoSugestao.idCategoriaEspecifica = '';
    }

    temSugestoesPendentes(): boolean {
        return this.sugestoesRecorrentes.some(sugestao => sugestao.status === 'Pendente');
    }

    obterTotalSugestoesPendentes(): number {
        return this.sugestoesRecorrentes
            .filter(sugestao => sugestao.status === 'Pendente')
            .reduce((total, sugestao) => total + sugestao.valorPrevisto, 0);
    }

    obterStatusSugestaoClasse(status: string): string {
        return {
            Pendente: 'ym-status-pendente',
            Confirmada: 'ym-status-confirmada',
            Ignorada: 'ym-status-ignorada'
        }[status] ?? 'ym-status-pendente';
    }

    private criarFormularioRecorrencia(recorrencia?: DespesaRecorrenteResponse): DespesaRecorrenteForm {
        return {
            descricao: recorrencia?.descricao ?? '',
            valorPrevisto: recorrencia?.valorPrevisto ?? 0,
            dataVencimento: recorrencia
                ? this.montarDataNoMesAtual(recorrencia.diaVencimento)
                : this.montarDataNoMesAtual(new Date().getDate()),
            dataInicio: this.normalizarDataInput(recorrencia?.dataInicio) || this.obterPrimeiroDiaMesInput(this.mesAtual),
            dataTermino: this.normalizarDataInput(recorrencia?.dataTermino),
            idContaFinanceira: recorrencia?.idContaFinanceira ?? '',
            idTipoDespesa: '',
            idNaturezaDespesa: '',
            idCategoriaEspecifica: ''
        };
    }

    private criarFormularioSugestao(sugestao?: SugestaoDespesaRecorrenteResponse): SugestaoRecorrenteForm {
        return {
            descricao: sugestao?.descricao ?? '',
            valor: sugestao?.valorPrevisto ?? 0,
            data: this.normalizarDataInput(sugestao?.dataSugerida),
            idContaFinanceira: sugestao?.idContaFinanceira ?? '',
            idTipoDespesa: '',
            idNaturezaDespesa: '',
            idCategoriaEspecifica: ''
        };
    }

    private montarPayloadRecorrencia(): DespesaRecorrenteRequest {
        return {
            descricao: this.novaRecorrencia.descricao,
            valorPrevisto: Number(this.novaRecorrencia.valorPrevisto),
            idContaFinanceira: this.novaRecorrencia.idContaFinanceira,
            idTipoDespesa: this.novaRecorrencia.idTipoDespesa,
            idNaturezaDespesa: this.novaRecorrencia.idNaturezaDespesa,
            idCategoria: this.obterIdCategoriaFinalRecorrencia(),
            dataVencimento: this.novaRecorrencia.dataVencimento,
            dataInicio: this.novaRecorrencia.dataInicio,
            dataTermino: this.novaRecorrencia.dataTermino || null
        };
    }

    private montarPayloadSugestao(): ConfirmarSugestaoDespesaRecorrenteRequest {
        return {
            descricao: this.confirmacaoSugestao.descricao,
            valor: Number(this.confirmacaoSugestao.valor),
            data: this.confirmacaoSugestao.data,
            idContaFinanceira: this.confirmacaoSugestao.idContaFinanceira,
            idTipoDespesa: this.confirmacaoSugestao.idTipoDespesa,
            idNaturezaDespesa: this.confirmacaoSugestao.idNaturezaDespesa,
            idCategoria: this.obterIdCategoriaFinalSugestao()
        };
    }

    sugestaoEditadaValida(): boolean {
        return !!(
            this.confirmacaoSugestao.descricao &&
            this.confirmacaoSugestao.valor > 0 &&
            this.confirmacaoSugestao.data &&
            this.confirmacaoSugestao.idContaFinanceira &&
            this.confirmacaoSugestao.idTipoDespesa &&
            this.confirmacaoSugestao.idNaturezaDespesa
        );
    }

    private obterIdCategoriaFinalRecorrencia(): string {
        return this.novaRecorrencia.idCategoriaEspecifica ||
            this.novaRecorrencia.idNaturezaDespesa ||
            this.novaRecorrencia.idTipoDespesa;
    }

    private obterIdCategoriaFinalSugestao(): string {
        return this.confirmacaoSugestao.idCategoriaEspecifica ||
            this.confirmacaoSugestao.idNaturezaDespesa ||
            this.confirmacaoSugestao.idTipoDespesa;
    }

    private carregarCascataRecorrencia(idCategoria: string) {
        const todas = this.despesaService.todasCategorias;
        const cat = todas.find(c => c.id === idCategoria);
        if (!cat) return;

        if (!cat.categoriaPaiId) {
            this.novaRecorrencia.idTipoDespesa = cat.id;
            this.naturezasRecorrencia = todas.filter(c => c.categoriaPaiId === cat.id);
            return;
        }

        const pai = todas.find(c => c.id === cat.categoriaPaiId);
        if (pai && !pai.categoriaPaiId) {
            this.novaRecorrencia.idTipoDespesa = pai.id;
            this.novaRecorrencia.idNaturezaDespesa = cat.id;
            this.naturezasRecorrencia = todas.filter(c => c.categoriaPaiId === pai.id);
            this.categoriasRecorrencia = todas.filter(c => c.categoriaPaiId === cat.id);
            return;
        }

        const avo = todas.find(c => c.id === pai?.categoriaPaiId);
        this.novaRecorrencia.idTipoDespesa = avo?.id || '';
        this.novaRecorrencia.idNaturezaDespesa = pai?.id || '';
        this.novaRecorrencia.idCategoriaEspecifica = cat.id;
        this.naturezasRecorrencia = todas.filter(c => c.categoriaPaiId === avo?.id);
        this.categoriasRecorrencia = todas.filter(c => c.categoriaPaiId === pai?.id);
    }

    private carregarCascataSugestao(idCategoria: string) {
        const todas = this.despesaService.todasCategorias;
        const cat = todas.find(c => c.id === idCategoria);
        if (!cat) return;

        if (!cat.categoriaPaiId) {
            this.confirmacaoSugestao.idTipoDespesa = cat.id;
            this.naturezasSugestao = todas.filter(c => c.categoriaPaiId === cat.id);
            return;
        }

        const pai = todas.find(c => c.id === cat.categoriaPaiId);
        if (pai && !pai.categoriaPaiId) {
            this.confirmacaoSugestao.idTipoDespesa = pai.id;
            this.confirmacaoSugestao.idNaturezaDespesa = cat.id;
            this.naturezasSugestao = todas.filter(c => c.categoriaPaiId === pai.id);
            this.categoriasSugestao = todas.filter(c => c.categoriaPaiId === cat.id);
            return;
        }

        const avo = todas.find(c => c.id === pai?.categoriaPaiId);
        this.confirmacaoSugestao.idTipoDespesa = avo?.id || '';
        this.confirmacaoSugestao.idNaturezaDespesa = pai?.id || '';
        this.confirmacaoSugestao.idCategoriaEspecifica = cat.id;
        this.naturezasSugestao = todas.filter(c => c.categoriaPaiId === avo?.id);
        this.categoriasSugestao = todas.filter(c => c.categoriaPaiId === pai?.id);
    }

    // ==============================================================
    // CASCATA
    // ==============================================================

    private carregarCascataCategoria(idCategoria: string) {
        const todas = this.despesaService.todasCategorias;
        const cat = todas.find(c => c.id === idCategoria);
        if (!cat) return;

        this.novaDespesa.idTipoDespesa = '';
        this.novaDespesa.idNaturezaDespesa = '';
        this.novaDespesa.idCategoriaEspecifica = '';
        this.naturezasDespesa = [];
        this.categoriasEspecificas = [];

        if (!cat.categoriaPaiId) {
            this.novaDespesa.idTipoDespesa = cat.id;
            this.naturezasDespesa = todas.filter(c => c.categoriaPaiId === cat.id);
        } else {
            const pai = todas.find(c => c.id === cat.categoriaPaiId);
            if (pai && !pai.categoriaPaiId) {
                this.novaDespesa.idTipoDespesa = pai.id;
                this.novaDespesa.idNaturezaDespesa = cat.id;
                this.naturezasDespesa = todas.filter(c => c.categoriaPaiId === pai.id);
                this.categoriasEspecificas = todas.filter(c => c.categoriaPaiId === cat.id);
            } else {
                const avo = todas.find(c => c.id === pai?.categoriaPaiId);
                this.novaDespesa.idTipoDespesa = avo?.id || '';
                this.novaDespesa.idNaturezaDespesa = pai?.id || '';
                this.novaDespesa.idCategoriaEspecifica = cat.id;
                this.naturezasDespesa = todas.filter(c => c.categoriaPaiId === avo?.id);
                this.categoriasEspecificas = todas.filter(c => c.categoriaPaiId === pai?.id);
            }
        }
    }

    onTipoChange() {
        const tipoId = this.novaDespesa.idTipoDespesa;
        this.naturezasDespesa = tipoId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === tipoId)
            : [];
        this.novaDespesa.idNaturezaDespesa = '';
        this.novaDespesa.idCategoriaEspecifica = '';
        this.categoriasEspecificas = [];
    }

    onNaturezaChange() {
        const naturezaId = this.novaDespesa.idNaturezaDespesa;
        this.categoriasEspecificas = naturezaId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === naturezaId)
            : [];
        this.novaDespesa.idCategoriaEspecifica = '';
    }

    onFiltroTipoChange() {
        const tipoId = this.filtrosTransacoes.idTipoDespesa;
        this.naturezasFiltroDespesa = tipoId
            ? this.despesaService.todasCategorias.filter(c => c.categoriaPaiId === tipoId)
            : [];
        this.filtrosTransacoes.idNaturezaDespesa = '';
        this.aplicarFiltrosTransacoes();
    }

    aplicarFiltrosTransacoes() {
        this.paginaAtual = 1;
        this.financialContext.setExpenseFilters(this.filtrosTransacoes);
        this.carregarDespesas();
    }

    limparFiltrosTransacoes() {
        this.filtrosTransacoes = {
            idContaFinanceira: '',
            idTipoDespesa: '',
            idNaturezaDespesa: ''
        };
        this.naturezasFiltroDespesa = [];
        this.financialContext.clearExpenseFilters();
        this.aplicarFiltrosTransacoes();
    }

    temFiltrosTransacoesAtivos(): boolean {
        return !!(
            this.filtrosTransacoes.idContaFinanceira ||
            this.filtrosTransacoes.idTipoDespesa ||
            this.filtrosTransacoes.idNaturezaDespesa
        );
    }

    irParaPagina(pagina: number) {
        if (pagina < 1 || pagina > this.totalPaginas || pagina === this.paginaAtual) {
            return;
        }

        this.paginaAtual = pagina;
        this.carregarDespesas();
    }

    paginasVisiveis(): number[] {
        if (this.totalPaginas <= 1) return [];

        const inicio = Math.max(1, this.paginaAtual - 2);
        const fim = Math.min(this.totalPaginas, inicio + 4);
        const primeiro = Math.max(1, fim - 4);

        return Array.from({ length: fim - primeiro + 1 }, (_, index) => primeiro + index);
    }

    // ==============================================================
    // SALVAR
    // ==============================================================

    salvarDespesa() {
        if (this.salvandoDespesa || this.salvandoParcelamento) {
            return;
        }

        if (!this.camposObrigatoriosPreenchidos()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        if (!this.editando && this.parcelamentoAtivo && this.quantidadeParcelas > 1) {
            this.salvarParcelamento();
            return;
        }

        const payload = this.montarPayloadDespesa();

        if (this.transacaoOpenFinanceEmRevisao && !this.openFinanceService) {
            this.mostrarErro(new Error('O serviÃ§o Open Finance nÃ£o estÃ¡ disponÃ­vel.'));
            return;
        }

        let request$: Observable<unknown>;
        if (this.transacaoOpenFinanceEmRevisao) {
            request$ = this.openFinanceService!.reconciliarDespesaPluggy({
                transactionId: this.transacaoOpenFinanceEmRevisao.transactionId,
                action: 'create',
                description: payload.descricao,
                amount: payload.valor,
                date: payload.data,
                idContaFinanceira: payload.idContaFinanceira,
                ...(this.usarNovaCategoriaOpenFinance
                    ? {
                        newCategoryDescription: this.categoriaOpenFinanceNovaDescricao.trim(),
                        newCategoryParentId: this.categoriaOpenFinanceNovaParentId
                    }
                    : { idCategoria: payload.idCategoria }),
                ...(this.classificacaoManualOpenFinance
                    ? { reviewedClassification: this.classificacaoManualOpenFinance }
                    : {}),
                confirmPossibleDuplicate: this.confirmouPossivelDuplicidadeOpenFinance
            });
        } else if (this.editando) {
            request$ = this.despesaService.atualizarDespesa(payload);
        } else {
            request$ = this.despesaService.criarDespesa({
                descricao: payload.descricao,
                valor: payload.valor,
                data: payload.data,
                mesReferencia: payload.mesReferencia,
                idContaFinanceira: payload.idContaFinanceira,
                idCategoria: payload.idCategoria
            });
        }

        this.salvandoDespesa = true;
        const deveAtualizarCategorias = !!this.transacaoOpenFinanceEmRevisao && this.usarNovaCategoriaOpenFinance;

        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                if (!this.editando) this.funnel?.track('expense_saved');
                this.salvandoDespesa = false;
                if (deveAtualizarCategorias) this.carregarCategoriasCompletas();
                this.fecharModal();
                this.carregarDespesas();
                if (this.mostrarOpenFinance) this.carregarTransacoesOpenFinance();
                this.mostrarSucesso();
                this.verificarBadgeOrganizador();
            },
            error: (erro) => {
                this.salvandoDespesa = false;
                if (this.transacaoOpenFinanceEmRevisao
                    && erro?.error?.code === 'duplicate_confirmation_required') {
                    void Swal.fire({
                        title: 'PossÃ­vel duplicidade encontrada',
                        text: 'Uma despesa correspondente apareceu durante a revisÃ£o. Confirme se deseja criar outra ou volte para comparar os registros.',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Criar outra despesa',
                        cancelButtonText: 'Voltar e revisar',
                        confirmButtonColor: '#dc3545'
                    }).then(confirmation => {
                        if (!confirmation.isConfirmed) return;
                        this.confirmouPossivelDuplicidadeOpenFinance = true;
                        this.salvarDespesa();
                    });
                    return;
                }
                this.mostrarErro(erro);
                if (this.mostrarOpenFinance) this.carregarTransacoesOpenFinance();
            }
        });
    }

    adicionarDespesaAoLote() {
        if (this.editando || this.parcelamentoAtivo) return;

        if (!this.camposObrigatoriosPreenchidos()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload = this.montarPayloadDespesa();

        this.despesasEmLote = [
            ...this.despesasEmLote,
            {
                descricao: payload.descricao,
                valor: payload.valor,
                data: payload.data,
                mesReferencia: payload.mesReferencia,
                idContaFinanceira: payload.idContaFinanceira,
                idCategoria: payload.idCategoria,
                contaDescricao: this.obterNomeConta(payload.idContaFinanceira),
                categoriaDescricao: this.obterNomeCategoria(payload.idCategoria)
            }
        ];

        this.prepararProximaDespesa();
    }

    removerDespesaDoLote(index: number) {
        this.despesasEmLote = this.despesasEmLote.filter((_, i) => i !== index);
    }

    limparLote() {
        this.despesasEmLote = [];
    }

    salvarLoteDespesas() {
        if (this.despesasEmLote.length === 0) return;

        const requests = this.despesasEmLote.map(despesa =>
            this.despesaService.criarDespesa({
                descricao: despesa.descricao,
                valor: despesa.valor,
                data: despesa.data,
                mesReferencia: despesa.mesReferencia,
                idContaFinanceira: despesa.idContaFinanceira,
                idCategoria: despesa.idCategoria
            })
        );

        forkJoin(requests)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.funnel?.track('expense_saved');
                    this.limparLote();
                    this.fecharModal();
                    this.carregarDespesas();
                    Swal.fire({
                        icon: 'success',
                        title: 'Lote cadastrado!',
                        text: 'Todas as despesas do lote foram salvas.',
                        timer: 2200,
                        showConfirmButton: false
                    });
                },
                error: () => Swal.fire({
                    icon: 'error',
                    title: 'Erro!',
                    text: 'NÃ£o foi possÃ­vel salvar todas as despesas do lote.',
                    confirmButtonColor: '#dc3545'
                })
            });
    }

    obterTotalLote(): number {
        return this.despesasEmLote.reduce((total, despesa) => total + despesa.valor, 0);
    }

    private montarPayloadDespesa() {
        return {
            id: this.novaDespesa.id,
            descricao: this.novaDespesa.descricao,
            valor: this.novaDespesa.valor,
            data: this.novaDespesa.data,
            mesReferencia: this.converterMesReferenciaParaApi(this.novaDespesa.mesReferencia),
            idContaFinanceira: this.novaDespesa.idContaFinanceira,
            idCategoria: this.obterIdCategoriaFinal()
        };
    }

    private montarPayloadParcelamento(): CriarParcelamentoRequest {
        return {
            descricao: this.novaDespesa.descricao,
            valorTotal: this.novaDespesa.valor,
            dataInicial: this.novaDespesa.data,
            mesReferenciaInicial: this.converterMesReferenciaParaApi(this.novaDespesa.mesReferencia),
            quantidadeParcelas: this.quantidadeParcelas,
            idContaFinanceira: this.novaDespesa.idContaFinanceira,
            idCategoria: this.obterIdCategoriaFinal()
        };
    }

    private obterIdCategoriaFinal(): string {
        return this.novaDespesa.idCategoriaEspecifica ||
            this.novaDespesa.idNaturezaDespesa ||
            this.novaDespesa.idTipoDespesa;
    }

    private camposObrigatoriosPreenchidos(): boolean {
        const categoriaValida = this.transacaoOpenFinanceEmRevisao && this.usarNovaCategoriaOpenFinance
            ? !!this.categoriaOpenFinanceNovaDescricao.trim() && !!this.categoriaOpenFinanceNovaParentId
            : !!this.novaDespesa.idTipoDespesa;
        return !!(
            this.novaDespesa.descricao &&
            this.novaDespesa.valor > 0 &&
            this.novaDespesa.data &&
            this.novaDespesa.mesReferencia &&
            this.novaDespesa.idContaFinanceira &&
            categoriaValida
        );
    }

    parcelamentoValido(): boolean {
        const quantidade = Number(this.quantidadeParcelas);

        return !this.parcelamentoAtivo || (
            Number.isInteger(quantidade) &&
            quantidade >= 1 &&
            quantidade <= 120 &&
            this.novaDespesa.valor > 0 &&
            !!this.novaDespesa.data
        );
    }

    onParcelamentoToggle() {
        if (!this.parcelamentoAtivo) {
            this.quantidadeParcelas = 1;
            this.parcelasPreview = [];
            return;
        }

        this.quantidadeParcelas = Number(this.quantidadeParcelas);

        if (this.quantidadeParcelas < 2) {
            this.quantidadeParcelas = 2;
        }

        this.atualizarPreviewParcelamento();
    }

    atualizarPreviewParcelamento() {
        this.quantidadeParcelas = Number(this.quantidadeParcelas);

        if (!this.parcelamentoAtivo || !this.parcelamentoValido() || this.quantidadeParcelas <= 1) {
            this.parcelasPreview = [];
            return;
        }

        this.parcelasPreview = this.calcularParcelasPreview(
            this.novaDespesa.valor,
            this.quantidadeParcelas,
            this.novaDespesa.data
        );
    }

    calcularParcelasPreview(valorTotal: number, quantidadeParcelas: number, dataInicial: string): ParcelaPreview[] {
        if (valorTotal <= 0 || quantidadeParcelas < 1 || !Number.isInteger(quantidadeParcelas)) {
            return [];
        }

        const totalCentavos = Math.round(valorTotal * 100);
        const valorBase = Math.floor(totalCentavos / quantidadeParcelas);
        const resto = totalCentavos % quantidadeParcelas;

        return Array.from({ length: quantidadeParcelas }, (_, index) => {
            const valorCentavos = valorBase + (index < resto ? 1 : 0);
            const data = this.adicionarMesesComAjuste(dataInicial, index);

            return {
                numeroParcela: index + 1,
                totalParcelas: quantidadeParcelas,
                valor: valorCentavos / 100,
                data,
                mesReferencia: this.converterMesReferenciaParaApi(this.obterMesReferenciaInput(data))
            };
        });
    }

    private adicionarMesesComAjuste(dataInicial: string, mesesParaAdicionar: number): string {
        const [ano, mes, dia] = dataInicial.split('-').map(Number);
        const mesIndex = mes - 1 + mesesParaAdicionar;
        const ultimoDiaDoMes = new Date(ano, mesIndex + 1, 0).getDate();
        const data = new Date(ano, mesIndex, Math.min(dia, ultimoDiaDoMes));
        const anoFinal = data.getFullYear();
        const mesFinal = String(data.getMonth() + 1).padStart(2, '0');
        const diaFinal = String(data.getDate()).padStart(2, '0');

        return `${anoFinal}-${mesFinal}-${diaFinal}`;
    }

    private salvarParcelamento() {
        if (!this.parcelamentoValido()) {
            this.mostrarAlertaParcelamentoInvalido();
            return;
        }

        this.salvandoParcelamento = true;

        this.despesaService.criarParcelamento(this.montarPayloadParcelamento())
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (response) => {
                    this.funnel?.track('expense_saved');
                    this.salvandoParcelamento = false;
                    this.fecharModal();
                    this.carregarDespesas();
                    this.resetForm();
                    Swal.fire({
                        icon: 'success',
                        title: 'Despesa parcelada cadastrada!',
                        text: `${response.quantidadeParcelas} parcelas foram criadas.`,
                        timer: 2200,
                        showConfirmButton: false
                    });
                    this.verificarBadgeOrganizador();
                },
                error: () => {
                    this.salvandoParcelamento = false;
                    this.mostrarErroParcelamento();
                }
            });
    }

    private mostrarAlertaParcelamentoInvalido() {
        Swal.fire({
            icon: 'warning',
            title: 'Parcelamento invÃ¡lido!',
            text: 'Informe um valor maior que zero e uma quantidade de parcelas entre 1 e 120.',
            confirmButtonColor: '#d4af37'
        });
    }

    private mostrarAlertaCamposObrigatorios() {
        const missingNewCategory = this.transacaoOpenFinanceEmRevisao && this.usarNovaCategoriaOpenFinance
            && (!this.categoriaOpenFinanceNovaDescricao.trim() || !this.categoriaOpenFinanceNovaParentId);
        Swal.fire({
            icon: 'warning',
            title: 'Campos obrigatÃ³rios!',
            text: missingNewCategory
                ? 'Informe o nome da categoria e onde ela serÃ¡ adicionada, alÃ©m dos outros campos obrigatÃ³rios.'
                : 'Preencha todos os campos.',
            confirmButtonColor: '#d4af37'
        });
    }

    private mostrarSucesso() {
        Swal.fire({ icon: 'success', title: this.editando ? 'Atualizada!' : 'Cadastrada!', timer: 2000, showConfirmButton: false });
    }

    private mostrarErro(erro?: unknown) {
        Swal.fire({
            icon: 'error',
            title: 'Erro ao salvar despesa!',
            text: this.extrairMensagemErroSalvar(erro),
            confirmButtonColor: '#dc3545'
        });
    }

    private mostrarErroParcelamento() {
        Swal.fire({
            icon: 'error',
            title: 'Erro ao salvar parcelamento!',
            text: 'NÃ£o foi possÃ­vel criar todas as parcelas. Revise os dados e tente novamente.',
            confirmButtonColor: '#dc3545'
        });
    }

    private extrairMensagemErroSalvar(erro: unknown): string {
        const httpError = erro as {
            status?: number;
            error?: { message?: string; errors?: { Mensagens?: string[] } };
            message?: string;
        };

        if (httpError.status === 401) {
            return 'SessÃ£o expirada. FaÃ§a login novamente.';
        }

        return httpError.error?.errors?.Mensagens?.join(', ') ||
            httpError.error?.message ||
            httpError.message ||
            'NÃ£o foi possÃ­vel salvar. Revise os dados e tente novamente.';
    }

    private prepararProximaDespesa() {
        this.novaDespesa = {
            ...this.novaDespesa,
            id: '',
            descricao: '',
            valor: 0
        };
    }

    obterMesReferenciaTexto(mesReferencia?: string): string {
        if (!mesReferencia) return 'Sem referÃªncia';

        const data = new Date(`${this.obterMesReferenciaInput(mesReferencia)}-01T00:00:00`);
        return data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    }

    mesReferenciaDiferente(despesa: Despesa): boolean {
        return !!despesa.mesReferencia && despesa.mesReferencia.substring(0, 7) !== despesa.data.substring(0, 7);
    }

    formatarData(data: string): string {
        const [ano, mes, dia] = data.substring(0, 10).split('-').map(Number);
        return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR');
    }

    temParcelamento(despesa: Despesa): boolean {
        return !!despesa.numeroParcela && !!despesa.totalParcelas && despesa.totalParcelas > 1;
    }

    obterRotuloParcela(despesa: Despesa): string {
        if (!this.temParcelamento(despesa)) {
            return '';
        }

        return `Parcela ${despesa.numeroParcela}/${despesa.totalParcelas}`;
    }

    obterNomeConta(id: string): string {
        return this.contas.find(c => c.id === id)?.descricao || 'Conta Desconhecida';
    }

    private obterMesReferenciaInput(data: Date | string): string {
        if (typeof data === 'string' && /^\d{4}-\d{2}/.test(data)) {
            return data.substring(0, 7);
        }

        const valor = data instanceof Date ? data : new Date(data);
        const ano = valor.getFullYear();
        const mes = String(valor.getMonth() + 1).padStart(2, '0');
        return `${ano}-${mes}`;
    }

    private obterPrimeiroDiaMesInput(data: Date): string {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        return `${ano}-${mes}-01`;
    }

    private montarDataNoMesAtual(dia: number): string {
        const ano = this.mesAtual.getFullYear();
        const mesIndex = this.mesAtual.getMonth();
        const ultimoDia = new Date(ano, mesIndex + 1, 0).getDate();
        const diaAjustado = Math.min(Math.max(Number(dia) || 1, 1), ultimoDia);
        const mes = String(mesIndex + 1).padStart(2, '0');
        return `${ano}-${mes}-${String(diaAjustado).padStart(2, '0')}`;
    }

    private normalizarDataInput(data?: string | null): string {
        return data ? data.substring(0, 10) : '';
    }

    private converterMesReferenciaParaApi(mesReferencia: string): string {
        return `${mesReferencia}-01`;
    }

    private fecharModal() {
        const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById('modalDespesa'));
        modal?.hide();
        this.transacaoOpenFinanceEmRevisao = null;
        this.classificacaoManualOpenFinance = null;
        this.confirmouPossivelDuplicidadeOpenFinance = false;
    }

    private fecharModalPorId(id: string) {
        const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById(id));
        modal?.hide();
    }

    deletarDespesa(id: string) {
        Swal.fire({
            title: 'Deletar?', text: 'NÃ£o pode ser desfeito.', icon: 'warning',
            showCancelButton: true, confirmButtonText: 'Sim', cancelButtonText: 'NÃ£o',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (result.isConfirmed) {
                this.despesaService.deletarDespesa(id)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: () => {
                            if (this.despesaDetalhadaId === id) this.despesaDetalhadaId = null;
                            this.carregarDespesas();
                            Swal.fire('Deletado!', '', 'success');
                        },
                        error: () => Swal.fire('Erro!', '', 'error')
                    });
            }
        });
    }

    // ==============================================================
    // TRILHA & GAMIFICAÃ‡ÃƒO
    // ==============================================================

    verificarTrilhaOrganizador() {
        const semCatEspecifica = this.despesas.filter(d =>
            !d.idCategoria || this.isCategoriaTipoOuNatureza(d.idCategoria)
        );
        this.usuarioCategorizouEsteMes = semCatEspecifica.length === 0 && this.despesas.length > 0;
        this.mostrarDicaCategorizacao = this.despesas.length > 3 && !this.usuarioCategorizouEsteMes;
    }

    private isCategoriaTipoOuNatureza(id: string): boolean {
        const cat = this.despesaService.todasCategorias.find(c => c.id === id);
        if (!cat) return true;
        if (!cat.categoriaPaiId) return true;
        const pai = this.despesaService.todasCategorias.find(c => c.id === cat.categoriaPaiId);
        return !pai?.categoriaPaiId;
    }

    verificarBadgeOrganizador() {
        if (this.despesas.length >= 10 && this.usuarioCategorizouEsteMes && !this.badgeOrganizadorDesbloqueado) {
            this.badgeOrganizadorDesbloqueado = true;
            this.celebrarBadge('Organizador Financeiro');
        }
    }

    private celebrarBadge(nome: string) {
        Swal.fire({
            icon: 'success', title: 'Conquista!', html: `<strong>${nome}</strong><br><small>10+ despesas categorizadas!</small>`,
            timer: 3000, showConfirmButton: false, background: '#fff8e1'
        });
    }

    // ==============================================================
    // HOVER
    // ==============================================================

    mostrarDicaHover(despesa: Despesa) {
        if (!despesa.idCategoria || this.isCategoriaTipoOuNatureza(despesa.idCategoria)) {
            this.dicaDespesaHover = despesa;
        }
    }

    esconderDicaHover() {
        this.dicaDespesaHover = null;
    }

    // ==============================================================
    // UTIL
    // ==============================================================

    obterNomeCategoria(id: string): string {
        return this.despesaService.todasCategorias.find(c => c.id === id)?.descricao || 'Sem categoria';
    }

    calcularMediaDiaria(): number {
        const diasDoMes = this.obterDiasDoMes();
        return diasDoMes > 0 ? this.totalDespesas / diasDoMes : 0;
    }

    obterValorLiquidoDespesa(despesa: Despesa): number {
        return despesa.valorLiquido ?? Math.max(despesa.valor - (despesa.valorReembolsado ?? 0), 0);
    }

    obterDiasDoMes(): number {
        return new Date(
            this.mesAtual.getFullYear(),
            this.mesAtual.getMonth() + 1,
            0
        ).getDate();
    }

    private atualizarMensagemCarregamento(): void {
        this.mensagemCarregamento = financialStateMessage(this.estadoCarregamento, this.mesAtual, 'despesas');
    }

}
