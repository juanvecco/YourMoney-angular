import { Component, OnInit, OnDestroy, ViewChild, ElementRef, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { ReceitaService } from '../../../services/receita';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';
import { NaturezaReceita, Receita } from '../../../models/receita.model';
import { Categoria, ContaFinanceira, Despesa } from '../../../models/despesa.model';
import { DespesaService } from '../../../services/despesa';
import { ReceitaRecorrenteService } from '../../../services/receita-recorrente';
import {
    ConfirmarSugestaoReceitaRecorrenteRequest,
    ReceitaRecorrenteRequest,
    ReceitaRecorrenteResponse,
    SugestaoReceitaRecorrenteResponse
} from '../../../models/receita-recorrente.model';
import Swal from 'sweetalert2';
import { Observable, Subject, catchError, map, of, switchMap, takeUntil, tap, throwError } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { FinancialViewState, financialStateMessage } from '../../../models/financial-view-state.model';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialValueInputDirective } from '../../../directives/financial-value-input.directive';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import { OpenFinanceService } from '../../../services/openfinance';
import { PluggyTransactionImportRequest, PluggyTransactionPreview } from '../../../models/pluggy.model';
import { categoriaDaOrigem, escolhaNova, origemDaReceita, origensReceita } from './origem-receita';
import { SeletorOrigemComponent } from './seletor-origem';
import { ResumoOrigensComponent } from './resumo-origens';

type ReceitaRecorrenteForm = {
    descricao: string;
    valorPrevisto: number;
    idContaFinanceira: string;
    natureza: Exclude<NaturezaReceita, 'Reembolso'>;
    ehSalario: boolean;
    consideraReservaEmergencia: boolean;
    dataRecebimento: string;
    dataInicio: string;
    dataTermino: string;
    idCategoria: string;
};

type ConfirmacaoSugestaoReceitaForm = {
    descricao: string;
    valor: number;
    data: string;
    idContaFinanceira: string;
    natureza: Exclude<NaturezaReceita, 'Reembolso'>;
};

@Component({
    selector: 'app-receita-page',
    standalone: true,
    imports: [CommonModule, FormsModule, FinancialValuePipe, FinancialValueInputDirective, MonthPickerComponent,
        PageHeaderComponent, ViewStateComponent, SeletorOrigemComponent, ResumoOrigensComponent],
    templateUrl: './receita-page.html',
    styleUrls: ['./receita-page.scss']
})
export class ReceitaPageComponent implements OnInit, OnDestroy {
    private destroy$ = new Subject<void>();
    private loadRevision = 0;
    private openFinanceRevision = 0;

    // === DADOS ===
    receitas: Receita[] = [];
    buscaReceitas = '';
    filtroOrigem = '';
    readonly origemDaReceita = origemDaReceita;
    readonly tamanhoPaginaReceitas = 10;
    paginaAtualReceitas = 1;
    receitaDetalhadaId: string | null = null;
    despesasVinculaveis: Despesa[] = [];
    mesAtual: Date = new Date();
    totalReceitas = 0;
    estadoCarregamento: FinancialViewState = 'loading';
    mensagemCarregamento = '';
    contas: ContaFinanceira[] = [];
    categoriasReceita: Categoria[] = [];
    mostrarOpenFinance = false;
    transacoesOpenFinance: PluggyTransactionPreview[] = [];
    contasOpenFinanceDisponiveis: number | null = null;
    carregandoOpenFinance = false;
    erroOpenFinance = '';
    openFinanceConfiguracaoPendente = false;
    transacaoOpenFinanceEmRevisao: PluggyTransactionPreview | null = null;

    recorrencias: ReceitaRecorrenteResponse[] = [];
    sugestoesRecorrentes: SugestaoReceitaRecorrenteResponse[] = [];
    carregandoRecorrencias = false;
    carregandoSugestoesRecorrentes = false;
    erroRecorrencias = false;
    erroSugestoesRecorrentes = false;
    salvandoRecorrencia = false;
    salvandoSugestaoRecorrente = false;
    recorrenciaEditandoId = '';
    sugestaoEmEdicaoId = '';
    novaRecorrencia: ReceitaRecorrenteForm = this.criarFormularioRecorrencia();
    confirmacaoSugestao: ConfirmacaoSugestaoReceitaForm = this.criarFormularioSugestao();

    // === FORMULÁRIO ===
    novaReceita = {
        id: '',
        descricao: '',
        valor: 0,
        data: new Date().toISOString().split('T')[0],
        mesReferencia: this.obterMesReferenciaInput(new Date()),
        natureza: 'RendaDisponivel' as NaturezaReceita,
        despesaVinculadaId: '',
        idContaFinanceira: '',
        idCategoria: ''
    };

    editando = false;
    salvandoReceita = false;

    // === GAMIFICAÇÃO ===
    usuarioCategorizouEsteMes = false;

    // === CALENDÁRIO ===
    @ViewChild('calendarioInput') calendarioInput!: ElementRef<HTMLInputElement>;

    constructor(
        private receitaService: ReceitaService,
        private despesaService: DespesaService,
        private receitaRecorrenteService: ReceitaRecorrenteService,
        private authService: AuthService,
        private router: Router,
        private financialContext: FinancialNavigationContextService = new FinancialNavigationContextService(),
        @Optional() private readonly regras: RegraNegocioService | null = null,
        @Optional() private readonly openFinanceService: OpenFinanceService | null = null,
        @Optional() private readonly funnel: FunnelTelemetryService | null = null
    ) {
        this.mesAtual = this.financialContext.period().date;
    }

    ngOnInit() {
        this.carregarDadosIniciais();
        if (this.regras) {
            this.regras.carregar().pipe(takeUntil(this.destroy$)).subscribe({
                next: () => {
                    this.carregarRecorrencias();
                    this.carregarSugestoesRecorrentes();
                },
                error: () => {},
            });
        } else {
            this.carregarRecorrencias();
            this.carregarSugestoesRecorrentes();
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    carregarDadosIniciais() {
        this.carregarReceitas();
        this.carregarDespesasVinculaveis();
        this.carregarContas();
        this.carregarCategoriasReceita();
    }

    private carregarCategoriasReceita(): void {
        this.despesaService.listarCategorias().pipe(takeUntil(this.destroy$)).subscribe({
            next: categorias => this.definirCategoriasReceita(categorias),
            error: () => this.categoriasReceita = [],
        });
    }

    private definirCategoriasReceita(categorias: Categoria[]): void {
        this.categoriasReceita = categorias
            .filter(categoria => categoria.tipoMovimentacao === 'Receita' && !categoria.categoriaPaiId)
            .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'));
    }

    private resolverCategoria(escolha: string): Observable<string | null> {
        const origem = origensReceita.find(item => escolhaNova(item.nome) === escolha);
        if (!origem) return of(escolha || null);
        const existente = categoriaDaOrigem(this.categoriasReceita, origem);
        if (existente) return of(existente.id);

        return this.despesaService.criarCategoria({
            descricao: origem.nome, tipoMovimentacao: 'Receita', tipoTransacao: 1, icone: 'outros', categoriaPaiId: null
        }).pipe(
            tap(categoria => this.definirCategoriasReceita([...this.categoriasReceita, categoria])),
            map(categoria => categoria.id),
            catchError(erro => {
                if (erro.status !== 409) return throwError(() => erro);
                // A categoria pode ter sido criada em outra aba após a abertura do formulário.
                return this.despesaService.listarCategorias().pipe(
                    tap(categorias => this.definirCategoriasReceita(categorias)),
                    map(() => {
                        const atual = categoriaDaOrigem(this.categoriasReceita, origem);
                        if (!atual) throw erro;
                        return atual.id;
                    })
                );
            })
        );
    }

    regraAtiva(codigo: string): boolean {
        return this.regras?.estaAtiva(codigo) ?? true;
    }

    alternarOpenFinance(ativo: boolean): void {
        this.mostrarOpenFinance = ativo;
        if (ativo) {
            this.carregarTransacoesOpenFinance();
            return;
        }

        this.openFinanceRevision++;
        this.transacoesOpenFinance = [];
        this.contasOpenFinanceDisponiveis = null;
        this.carregandoOpenFinance = false;
        this.erroOpenFinance = '';
        this.openFinanceConfiguracaoPendente = false;
    }

    carregarTransacoesOpenFinance(): void {
        if (!this.mostrarOpenFinance || !this.openFinanceService) return;

        const revision = ++this.openFinanceRevision;
        const inicio = this.obterDataMesInput(this.mesAtual);
        const fim = this.obterDataMesInput(new Date(this.mesAtual.getFullYear(), this.mesAtual.getMonth() + 1, 0));
        this.carregandoOpenFinance = true;
        this.erroOpenFinance = '';
        this.openFinanceConfiguracaoPendente = false;

        // Keep the complete provider classification set here: the revenue review list
        // decides which credits to show below, and server-side target filtering can
        // discard uncertain credits before the user gets a chance to review them.
        this.openFinanceService.obterVisaoGeralPluggy({ from: inicio, to: fim })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: overview => {
                    if (revision !== this.openFinanceRevision || !this.mostrarOpenFinance) return;
                    this.contasOpenFinanceDisponiveis = overview.accounts?.length ?? 0;
                    const motivosNaoReceita = new Set([
                        'CARD_BILL_PAYMENT', 'TRANSFER', 'REVERSAL'
                    ]);
                    this.transacoesOpenFinance = (overview.transactions ?? []).filter(transaction =>
                        transaction.direction === 'CREDIT'
                        && (transaction.classification === 'REVENUE' || transaction.classification === 'REVIEW')
                        && transaction.registrationStatus !== 'REGISTERED'
                        && transaction.importable
                        && !motivosNaoReceita.has(transaction.classificationReason)
                        && !['AUTHORIZED', 'AUTHORISED'].includes(transaction.status?.toUpperCase() ?? '')
                    );
                    this.carregandoOpenFinance = false;
                },
                error: error => {
                    if (revision !== this.openFinanceRevision || !this.mostrarOpenFinance) return;
                    this.carregandoOpenFinance = false;
                    this.openFinanceConfiguracaoPendente = error?.status === 503;
                    this.erroOpenFinance = this.mensagemErroOpenFinance(error);
                }
            });
    }

    abrirOpenFinance(): void {
        this.router.navigate(['/openfinance']);
    }

    abrirRevisaoReceitaOpenFinance(transaction: PluggyTransactionPreview): void {
        if (!this.podeRevisarReceitaOpenFinance(transaction)) return;

        const data = this.dataCivilOpenFinance(transaction.date);
        this.editando = false;
        this.novaReceita = {
            id: '',
            descricao: transaction.description,
            valor: this.valorReceitaOpenFinance(transaction),
            data,
            mesReferencia: data.slice(0, 7),
            natureza: 'RendaDisponivel',
            despesaVinculadaId: '',
            idCategoria: '',
            idContaFinanceira: this.contas.some(account => account.id === transaction.linkedContaFinanceiraId)
                ? transaction.linkedContaFinanceiraId!
                : ''
        };
        this.transacaoOpenFinanceEmRevisao = transaction;
        this.abrirModal();
    }

    podeRevisarReceitaOpenFinance(transaction: PluggyTransactionPreview): boolean {
        const motivosNaoReceita = ['CARD_BILL_PAYMENT', 'TRANSFER', 'REVERSAL'];
        return transaction.direction === 'CREDIT'
            && (transaction.classification === 'REVENUE' || transaction.classification === 'REVIEW')
            && transaction.registrationStatus !== 'REGISTERED'
            && transaction.importable
            && !motivosNaoReceita.includes(transaction.classificationReason)
            && !['AUTHORIZED', 'AUTHORISED'].includes(transaction.status?.toUpperCase() ?? '');
    }

    mensagemRevisaoReceitaOpenFinance(transaction: PluggyTransactionPreview): string {
        switch (transaction.classificationReason) {
            case 'REDEMPTION':
                return 'A instituição identificou um possível resgate de investimento. Só confirme como receita se o crédito for rendimento, e não devolução do principal.';
            case 'CONFLICTING_SIGNALS':
                return 'Os dados da instituição trazem sinais diferentes sobre esta movimentação. Confira o extrato antes de confirmar como receita.';
            case 'UNSUPPORTED_STATUS':
                return 'A instituição informou um status fora do padrão. Confira se a entrada foi concluída antes de confirmar como receita.';
            default:
                return 'Não foi possível classificar esta movimentação com segurança. Confira o extrato antes de confirmar como receita.';
        }
    }

    valorReceitaOpenFinance(transaction: PluggyTransactionPreview): number {
        const value = transaction.suggestedAmountBrl
            ?? (transaction.currencyCode?.toUpperCase() === 'BRL'
                ? transaction.amount
                : transaction.amountInAccountCurrency ?? 0);
        return Math.abs(value);
    }

    dataCivilOpenFinance(value: string): string {
        const datePart = value?.slice(0, 10) ?? '';
        return /^\d{4}-\d{2}-\d{2}$/.test(datePart)
            ? datePart
            : new Date(value).toISOString().slice(0, 10);
    }

    formatarDataOpenFinance(value: string): string {
        const [year, month, day] = this.dataCivilOpenFinance(value).split('-');
        return `${day}/${month}/${year}`;
    }

    private obterDataMesInput(date: Date): string {
        const ano = date.getFullYear();
        const mes = String(date.getMonth() + 1).padStart(2, '0');
        return `${ano}-${mes}-${String(date.getDate()).padStart(2, '0')}`;
    }

    private mensagemErroOpenFinance(error: any): string {
        if (error?.status === 503) return error?.error?.message || 'O Open Finance ainda não está configurado para esta conta.';
        if (error?.status === 409) return 'A autorização Open Finance precisa ser renovada. Confira a área Conexões.';
        if (error?.status === 403) return 'Esta conexão Open Finance não está disponível para esta conta.';
        return 'Não foi possível carregar as entradas Open Finance. Tente novamente.';
    }

    carregarContas() {
        this.despesaService.listarContas()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: contas => this.contas = contas,
                error: () => this.contas = []
            });
    }

    carregarRecorrencias() {
        if (!this.regraAtiva('receitas.recorrencia')) return;
        this.carregandoRecorrencias = true;
        this.erroRecorrencias = false;
        this.receitaRecorrenteService.listar()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: response => {
                    this.recorrencias = response.itens ?? [];
                    this.carregandoRecorrencias = false;
                },
                error: () => {
                    this.recorrencias = [];
                    this.carregandoRecorrencias = false;
                    this.erroRecorrencias = true;
                }
            });
    }

    carregarSugestoesRecorrentes() {
        if (!this.regraAtiva('receitas.recorrencia')) return;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.carregandoSugestoesRecorrentes = true;
        this.erroSugestoesRecorrentes = false;
        this.receitaRecorrenteService.listarSugestoes(mes, ano)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: response => {
                    this.sugestoesRecorrentes = response.itens ?? [];
                    this.carregandoSugestoesRecorrentes = false;
                    this.cancelarEdicaoSugestao();
                },
                error: () => {
                    this.sugestoesRecorrentes = [];
                    this.carregandoSugestoesRecorrentes = false;
                    this.erroSugestoesRecorrentes = true;
                }
            });
    }

    carregarReceitas() {
        const revision = ++this.loadRevision;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.paginaAtualReceitas = 1;
        this.receitaDetalhadaId = null;
        this.filtroOrigem = '';
        this.receitas = [];
        this.totalReceitas = 0;
        this.estadoCarregamento = 'loading';
        this.atualizarMensagemCarregamento();

        this.receitaService.obterPorReferencia(mes, ano)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (dados) => {
                    if (revision !== this.loadRevision) return;
                    this.receitas = dados.sort((a, b) =>
                        new Date(b.data).getTime() - new Date(a.data).getTime()
                    );
                    this.totalReceitas = dados.reduce((soma, d) => soma + d.valor, 0);
                    this.estadoCarregamento = this.receitas.length > 0 ? 'loadedWithData' : 'emptyPeriod';
                    this.atualizarMensagemCarregamento();
                    this.verificarTrilhaCrescimento();
                },
                error: (erro) => {
                    if (revision !== this.loadRevision) return;
                    console.error('Erro ao carregar receitas', erro);
                    this.receitas = [];
                    this.totalReceitas = 0;
                    this.estadoCarregamento = 'loadError';
                    this.atualizarMensagemCarregamento();
                }
            });
    }

    carregarDespesasVinculaveis() {
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();

        this.despesaService.obterPorReferencia(mes, ano)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (despesas) => this.despesasVinculaveis = despesas,
                error: () => this.despesasVinculaveis = []
            });
    }

    mudarMes(direcao: number) {
        this.financialContext.setPeriod(this.mesAtual);
        this.financialContext.shiftPeriod(direcao);
        this.mesAtual = this.financialContext.period().date;
        this.carregarReceitas();
        this.carregarDespesasVinculaveis();
        this.carregarSugestoesRecorrentes();
        if (this.mostrarOpenFinance) this.carregarTransacoesOpenFinance();
    }

    // === CALENDÁRIO ===
    abrirCalendario() {
        const input = this.calendarioInput.nativeElement;
        if (typeof input.showPicker === 'function') {
            input.showPicker();
        } else {
            input.click();
        }
    }

    selecionarMesDoCalendario(event: Event) {
        const input = event.target as HTMLInputElement;
        const [ano, mes] = input.value.split('-').map(Number);
        this.financialContext.setPeriod(new Date(ano, mes - 1, 1));
        this.mesAtual = this.financialContext.period().date;
        this.carregarReceitas();
        this.carregarDespesasVinculaveis();
        this.carregarSugestoesRecorrentes();
        if (this.mostrarOpenFinance) this.carregarTransacoesOpenFinance();
    }

    selecionarMes(periodo: Date): void {
        this.financialContext.setPeriod(periodo);
        this.mesAtual = this.financialContext.period().date;
        this.carregarReceitas();
        this.carregarDespesasVinculaveis();
        this.carregarSugestoesRecorrentes();
        if (this.mostrarOpenFinance) this.carregarTransacoesOpenFinance();
    }

    logout(): void {
        this.authService.logout();
        this.router.navigate(['/login']);
    }

    // === MODAL ===
    alternarDetalhesReceita(id: string): void {
        this.receitaDetalhadaId = this.receitaDetalhadaId === id ? null : id;
    }

    abrirModalReceita() {
        this.editando = false;
        this.transacaoOpenFinanceEmRevisao = null;
        this.resetForm();
        this.abrirModal();
    }

    abrirModalEditar(receita: Receita) {
        this.editando = true;
        this.transacaoOpenFinanceEmRevisao = null;
        this.novaReceita = {
            ...receita,
            data: new Date(receita.data).toISOString().split('T')[0],
            mesReferencia: this.obterMesReferenciaInput(receita.mesReferencia || receita.data),
            natureza: receita.natureza ?? 'RendaDisponivel',
            despesaVinculadaId: receita.despesaVinculadaId ?? '',
            idContaFinanceira: receita.idContaFinanceira ?? '',
            idCategoria: receita.idCategoria ?? ''
        };
        this.abrirModal();
    }

    private abrirModal() {
        const modal = new (window as any).bootstrap.Modal(document.getElementById('modalReceita'));
        modal.show();
    }

    private resetForm() {
        this.novaReceita = {
            id: '',
            descricao: '',
            valor: 0,
            data: new Date().toISOString().split('T')[0],
            mesReferencia: this.obterMesReferenciaInput(this.mesAtual),
            natureza: 'RendaDisponivel',
            despesaVinculadaId: '',
            idContaFinanceira: '',
            idCategoria: ''
        };
    }

    // === SALVAR ===
    salvarReceita() {
        if (this.salvandoReceita) return;

        if (this.transacaoOpenFinanceEmRevisao) {
            this.salvarReceitaOpenFinance();
            return;
        }

        if (!this.camposObrigatoriosPreenchidos()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload = {
            descricao: this.novaReceita.descricao.trim(),
            valor: this.novaReceita.valor,
            data: this.novaReceita.data,
            mesReferencia: this.converterMesReferenciaParaApi(this.novaReceita.mesReferencia),
            natureza: this.novaReceita.natureza,
            idContaFinanceira: this.novaReceita.idContaFinanceira || null,
            despesaVinculadaId: this.novaReceita.natureza === 'Reembolso'
                ? this.novaReceita.despesaVinculadaId || null
                : null
        };

        const id = this.editando ? this.novaReceita.id : '';
        const request$ = this.resolverCategoria(this.novaReceita.idCategoria).pipe(
            switchMap(idCategoria => id
                ? this.receitaService.atualizarReceita({ id, ...payload, idCategoria })
                : this.receitaService.criarReceita({ ...payload, idCategoria }))
        );

        this.salvandoReceita = true;
        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: (response: Receita | void) => {
                if (!this.editando) this.funnel?.track('income_saved');
                if (!this.editando && response?.mesReferencia) {
                    const referencia = this.obterMesReferenciaInput(response.mesReferencia);
                    const [ano, mes] = referencia.split('-').map(Number);
                    this.mesAtual = new Date(ano, mes - 1, 1);
                }
                this.fecharModal();
                this.carregarReceitas();
                this.carregarDespesasVinculaveis();
                this.mostrarSucesso();
                this.salvandoReceita = false;
            },
            error: (error: unknown) => {
                this.salvandoReceita = false;
                this.mostrarErro(error);
            }
        });
    }

    private salvarReceitaOpenFinance(): void {
        const transaction = this.transacaoOpenFinanceEmRevisao;
        if (!transaction || !this.openFinanceService) return;
        if (!this.novaReceita.idContaFinanceira) {
            Swal.fire({ icon: 'warning', title: 'Selecione uma conta', text: 'Escolha a conta do YourMoney para esta entrada.' });
            return;
        }
        if (!this.camposObrigatoriosPreenchidos()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const openFinance = this.openFinanceService;
        const payload: PluggyTransactionImportRequest = {
            transactionId: transaction.transactionId,
            recordType: 'revenue',
            reviewedClassification: transaction.classification === 'REVIEW' ? 'revenue' : null,
            description: this.novaReceita.descricao.trim(),
            amount: this.novaReceita.valor,
            date: this.novaReceita.data,
            idContaFinanceira: this.novaReceita.idContaFinanceira,
            natureza: this.novaReceita.natureza,
            despesaVinculadaId: this.novaReceita.natureza === 'Reembolso'
                ? this.novaReceita.despesaVinculadaId || null
                : null
        };
        this.salvandoReceita = true;
        this.resolverCategoria(this.novaReceita.idCategoria).pipe(
            switchMap(idCategoria => openFinance.importarTransacaoPluggy({ ...payload, idCategoria })),
            takeUntil(this.destroy$)
        ).subscribe({
            next: () => {
                this.funnel?.track('income_saved');
                transaction.registrationStatus = 'REGISTERED';
                transaction.registeredRecordType = 'revenue';
                this.transacaoOpenFinanceEmRevisao = null;
                this.salvandoReceita = false;
                this.fecharModal();
                this.carregarReceitas();
                this.carregarDespesasVinculaveis();
                this.carregarTransacoesOpenFinance();
                this.mostrarSucesso();
            },
            error: error => {
                this.salvandoReceita = false;
                this.mostrarErro(error);
            }
        });
    }

    private camposObrigatoriosPreenchidos(): boolean {
        return !!(
            this.novaReceita.descricao.trim() &&
            this.novaReceita.valor > 0 &&
            this.novaReceita.data &&
            this.novaReceita.mesReferencia &&
            this.novaReceita.natureza &&
            (this.novaReceita.natureza !== 'Reembolso' || !!this.novaReceita.despesaVinculadaId)
        );
    }

    onNaturezaReceitaChange() {
        if (this.novaReceita.natureza !== 'Reembolso') {
            this.novaReceita.despesaVinculadaId = '';
        }
    }

    obterNaturezaTexto(natureza?: NaturezaReceita): string {
        const rotulos: Record<NaturezaReceita, string> = {
            RendaDisponivel: 'Renda disponível',
            EntradaVinculadaDespesa: 'Destinada a despesa',
            Reembolso: 'Reembolso'
        };
        return rotulos[natureza ?? 'RendaDisponivel'];
    }

    obterNaturezaClasse(natureza?: NaturezaReceita): string {
        const classes: Record<NaturezaReceita, string> = {
            RendaDisponivel: 'ym-chip receita-natureza natureza-disponivel',
            EntradaVinculadaDespesa: 'ym-chip receita-natureza natureza-vinculada',
            Reembolso: 'ym-chip receita-natureza natureza-reembolso'
        };
        return classes[natureza ?? 'RendaDisponivel'];
    }

    obterImpactoMetas(receita: Receita): string {
        if (receita.consideraNasMetas) return 'Entra na base das metas';
        if (receita.natureza === 'Reembolso') return 'Fora das metas e abate uma despesa';
        return 'Fora das metas';
    }

    obterDespesaSelecionada(): Despesa | undefined {
        return this.despesasVinculaveis.find(d => d.id === this.novaReceita.despesaVinculadaId);
    }

    obterValorPendenteDespesa(despesa: Despesa): number {
        return despesa.valorLiquido ?? Math.max(despesa.valor - (despesa.valorReembolsado ?? 0), 0);
    }

    obterMesReferenciaTexto(mesReferencia?: string): string {
        if (!mesReferencia) return 'Sem referência';

        const data = new Date(`${this.obterMesReferenciaInput(mesReferencia)}-01T00:00:00`);
        return data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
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

    private converterMesReferenciaParaApi(mesReferencia: string): string {
        return `${mesReferencia}-01`;
    }

    private mostrarAlertaCamposObrigatorios() {
        Swal.fire({ icon: 'warning', title: 'Campos obrigatórios!', text: 'Preencha todos os campos.', confirmButtonColor: '#d4af37' });
    }

    private mostrarSucesso() {
        Swal.fire({ icon: 'success', title: this.editando ? 'Atualizada!' : 'Cadastrada!', timer: 2000, showConfirmButton: false });
    }

    private mostrarErro(error: unknown) {
        const httpError = error instanceof HttpErrorResponse ? error : null;
        Swal.fire({
            icon: 'error',
            title: 'Erro!',
            text: this.obterMensagemErro(httpError),
            confirmButtonColor: '#dc3545'
        });
    }

    private obterMensagemErro(error: HttpErrorResponse | null): string {
        if (!error) return 'Não foi possível salvar.';
        if (error.status === 400) {
            if (typeof error.error?.message === 'string') return error.error.message;
            const errors = error.error?.errors;
            if (errors && typeof errors === 'object') {
                const first = Object.values(errors).flat().find(value => typeof value === 'string');
                if (typeof first === 'string') return first;
            }
            return 'Revise os dados informados.';
        }
        if (error.status === 401) return 'Sua sessão expirou. Entre novamente.';
        if (error.status === 403) return 'Você não tem permissão para salvar esta receita.';
        if ([0, 502, 503, 504].includes(error.status)) {
            return 'Serviço temporariamente indisponível. Tente novamente.';
        }
        return 'Não foi possível salvar a receita.';
    }

    private fecharModal() {
        const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById('modalReceita'));
        modal?.hide();
    }

    deletarReceita(id: string) {
        Swal.fire({
            title: 'Deletar?', text: 'Não pode ser desfeito.', icon: 'warning',
            showCancelButton: true, confirmButtonText: 'Sim', cancelButtonText: 'Não',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (result.isConfirmed) {
                this.receitaService.deletarReceita(id)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: () => {
                            this.receitas = this.receitas.filter(d => d.id !== id);
                            if (this.receitaDetalhadaId === id) this.receitaDetalhadaId = null;
                            if (!this.receitas.some(r => origemDaReceita(r).chave === this.filtroOrigem)) this.filtroOrigem = '';
                            this.paginaAtualReceitas = Math.max(1, Math.min(this.paginaAtualReceitas, this.totalPaginasReceitas));
                            this.totalReceitas = this.receitas.reduce((s, d) => s + d.valor, 0);
                            Swal.fire('Deletado!', '', 'success');
                        },
                        error: () => Swal.fire('Erro!', '', 'error')
                    });
            }
        });
    }

    abrirModalRecorrencia(recorrencia?: ReceitaRecorrenteResponse) {
        this.recorrenciaEditandoId = recorrencia?.id ?? '';
        this.novaRecorrencia = this.criarFormularioRecorrencia(recorrencia);
        const modal = new (window as any).bootstrap.Modal(document.getElementById('modalReceitaRecorrente'));
        modal.show();
    }

    salvarRecorrencia() {
        if (this.salvandoRecorrencia) return;
        if (!this.recorrenciaValida()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload: ReceitaRecorrenteRequest = {
            descricao: this.novaRecorrencia.descricao.trim(),
            valorPrevisto: this.novaRecorrencia.valorPrevisto,
            idContaFinanceira: this.novaRecorrencia.idContaFinanceira,
            natureza: this.novaRecorrencia.natureza,
            ehSalario: this.novaRecorrencia.ehSalario,
            consideraReservaEmergencia: this.novaRecorrencia.consideraReservaEmergencia,
            dataRecebimento: this.novaRecorrencia.dataRecebimento,
            dataInicio: this.novaRecorrencia.dataInicio,
            dataTermino: this.novaRecorrencia.dataTermino || null
        };
        const id = this.recorrenciaEditandoId;
        const request$ = this.resolverCategoria(this.novaRecorrencia.idCategoria).pipe(
            switchMap(idCategoria => id
                ? this.receitaRecorrenteService.atualizar(id, { ...payload, idCategoria })
                : this.receitaRecorrenteService.criar({ ...payload, idCategoria }))
        );

        this.salvandoRecorrencia = true;
        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.salvandoRecorrencia = false;
                this.fecharModalPorId('modalReceitaRecorrente');
                this.carregarRecorrencias();
                this.carregarSugestoesRecorrentes();
                Swal.fire({
                    icon: 'success',
                    title: this.recorrenciaEditandoId ? 'Recorrência atualizada!' : 'Recorrência cadastrada!',
                    timer: 1800,
                    showConfirmButton: false
                });
            },
            error: (erro: unknown) => {
                this.salvandoRecorrencia = false;
                this.mostrarErroRecorrencia(erro, 'Não foi possível salvar a recorrência.');
            }
        });
    }

    recorrenciaValida(): boolean {
        return !!(
            this.novaRecorrencia.descricao.trim() &&
            this.novaRecorrencia.valorPrevisto > 0 &&
            this.novaRecorrencia.idContaFinanceira &&
            this.novaRecorrencia.natureza &&
            this.novaRecorrencia.dataRecebimento &&
            this.novaRecorrencia.dataInicio &&
            (!this.novaRecorrencia.dataTermino || this.novaRecorrencia.dataTermino >= this.novaRecorrencia.dataInicio)
        );
    }

    desativarRecorrencia(recorrencia: ReceitaRecorrenteResponse) {
        Swal.fire({
            title: 'Desativar recorrência?',
            text: 'As sugestões futuras deixarão de ser apresentadas.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Desativar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed) return;
            this.receitaRecorrenteService.desativar(recorrencia.id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => this.recarregarVisoesRecorrentes('Recorrência desativada!'),
                    error: erro => this.mostrarErroRecorrencia(erro, 'Não foi possível desativar a recorrência.')
                });
        });
    }

    encerrarRecorrencia(recorrencia: ReceitaRecorrenteResponse) {
        Swal.fire({
            title: 'Encerrar recorrência',
            input: 'date',
            inputValue: this.normalizarDataInput(recorrencia.dataTermino) || this.normalizarDataInput(new Date()),
            showCancelButton: true,
            confirmButtonText: 'Encerrar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed || !result.value) return;
            this.receitaRecorrenteService.encerrar(recorrencia.id, { dataTermino: result.value })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => this.recarregarVisoesRecorrentes('Recorrência encerrada!'),
                    error: erro => this.mostrarErroRecorrencia(erro, 'Não foi possível encerrar a recorrência.')
                });
        });
    }

    editarSugestao(sugestao: SugestaoReceitaRecorrenteResponse) {
        if (sugestao.status !== 'Pendente') return;
        this.sugestaoEmEdicaoId = sugestao.ocorrenciaId;
        this.confirmacaoSugestao = this.criarFormularioSugestao(sugestao);
    }

    cancelarEdicaoSugestao() {
        this.sugestaoEmEdicaoId = '';
        this.confirmacaoSugestao = this.criarFormularioSugestao();
    }

    confirmarSugestao(sugestao: SugestaoReceitaRecorrenteResponse) {
        if (this.salvandoSugestaoRecorrente || sugestao.status !== 'Pendente') return;
        const editando = this.sugestaoEmEdicaoId === sugestao.ocorrenciaId;
        if (editando && !this.sugestaoEditadaValida()) {
            this.mostrarAlertaCamposObrigatorios();
            return;
        }

        const payload: ConfirmarSugestaoReceitaRecorrenteRequest = editando
            ? {
                descricao: this.confirmacaoSugestao.descricao.trim(),
                valor: this.confirmacaoSugestao.valor,
                data: this.confirmacaoSugestao.data,
                idContaFinanceira: this.confirmacaoSugestao.idContaFinanceira,
                natureza: this.confirmacaoSugestao.natureza
            }
            : {};

        this.salvandoSugestaoRecorrente = true;
        this.receitaRecorrenteService.confirmarSugestao(sugestao.ocorrenciaId, payload)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.salvandoSugestaoRecorrente = false;
                    this.cancelarEdicaoSugestao();
                    this.carregarSugestoesRecorrentes();
                    this.carregarReceitas();
                    Swal.fire({ icon: 'success', title: 'Receita confirmada!', timer: 1800, showConfirmButton: false });
                },
                error: erro => {
                    this.salvandoSugestaoRecorrente = false;
                    this.mostrarErroRecorrencia(erro, 'Não foi possível confirmar a sugestão.');
                }
            });
    }

    ignorarSugestao(sugestao: SugestaoReceitaRecorrenteResponse) {
        if (this.salvandoSugestaoRecorrente || sugestao.status !== 'Pendente') return;
        Swal.fire({
            title: 'Ignorar sugestão?',
            text: 'Somente esta sugestão mensal será ignorada.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ignorar',
            cancelButtonText: 'Voltar',
            confirmButtonColor: '#dc3545'
        }).then(result => {
            if (!result.isConfirmed) return;
            this.salvandoSugestaoRecorrente = true;
            this.receitaRecorrenteService.ignorarSugestao(sugestao.ocorrenciaId)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.salvandoSugestaoRecorrente = false;
                        this.cancelarEdicaoSugestao();
                        this.carregarSugestoesRecorrentes();
                    },
                    error: erro => {
                        this.salvandoSugestaoRecorrente = false;
                        this.mostrarErroRecorrencia(erro, 'Não foi possível ignorar a sugestão.');
                    }
                });
        });
    }

    obterStatusSugestaoClasse(status: string): string {
        return {
            Pendente: 'ym-status-pendente',
            Confirmada: 'ym-status-confirmada',
            Ignorada: 'ym-status-ignorada'
        }[status] ?? 'ym-status-pendente';
    }

    obterTotalSugestoesPendentes(): number {
        return this.sugestoesRecorrentes
            .filter(sugestao => sugestao.status === 'Pendente')
            .reduce((total, sugestao) => total + sugestao.valorPrevisto, 0);
    }

    get temReceitaRecorrenteAtiva(): boolean {
        return this.recorrencias.some(recorrencia => recorrencia.ativa);
    }

    get sugestoesPendentes(): SugestaoReceitaRecorrenteResponse[] {
        return this.sugestoesRecorrentes.filter(sugestao => sugestao.status === 'Pendente');
    }

    get receitasFiltradas(): Receita[] {
        const termo = this.normalizarBusca(this.buscaReceitas);
        const receitas = this.filtroOrigem
            ? this.receitas.filter(r => origemDaReceita(r).chave === this.filtroOrigem)
            : this.receitas;
        if (!termo) return receitas;

        return receitas.filter(receita => this.normalizarBusca([
            receita.descricao,
            origemDaReceita(receita).nome,
            receita.contaDescricao,
            receita.despesaVinculadaDescricao,
            this.obterNaturezaTexto(receita.natureza),
            receita.data,
        ].filter(Boolean).join(' ')).includes(termo));
    }

    private normalizarBusca(valor: string): string {
        return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
    }

    atualizarBuscaReceitas(): void {
        this.paginaAtualReceitas = 1;
        this.receitaDetalhadaId = null;
    }

    filtrarOrigem(chave: string): void {
        this.filtroOrigem = chave;
        this.atualizarBuscaReceitas();
    }

    get nomeFiltroOrigem(): string {
        const receita = this.receitas.find(r => origemDaReceita(r).chave === this.filtroOrigem);
        return receita ? origemDaReceita(receita).nome : '';
    }

    get receitasDaPagina(): Receita[] {
        const inicio = (this.paginaAtualReceitas - 1) * this.tamanhoPaginaReceitas;
        return this.receitasFiltradas.slice(inicio, inicio + this.tamanhoPaginaReceitas);
    }

    get totalPaginasReceitas(): number {
        return Math.ceil(this.receitasFiltradas.length / this.tamanhoPaginaReceitas);
    }

    irParaPaginaReceitas(pagina: number): void {
        if (pagina < 1 || pagina > this.totalPaginasReceitas || pagina === this.paginaAtualReceitas) return;

        this.paginaAtualReceitas = pagina;
        this.receitaDetalhadaId = null;
    }

    paginasVisiveisReceitas(): number[] {
        if (this.totalPaginasReceitas <= 1) return [];

        const inicio = Math.max(1, this.paginaAtualReceitas - 2);
        const fim = Math.min(this.totalPaginasReceitas, inicio + 4);
        return Array.from({ length: fim - inicio + 1 }, (_, indice) => inicio + indice);
    }

    private criarFormularioRecorrencia(recorrencia?: ReceitaRecorrenteResponse): ReceitaRecorrenteForm {
        return {
            descricao: recorrencia?.descricao ?? '',
            valorPrevisto: recorrencia?.valorPrevisto ?? 0,
            idContaFinanceira: recorrencia?.idContaFinanceira ?? '',
            natureza: recorrencia?.natureza ?? 'RendaDisponivel',
            idCategoria: recorrencia?.idCategoria ?? '',
            ehSalario: recorrencia?.ehSalario ?? false,
            consideraReservaEmergencia: recorrencia?.consideraReservaEmergencia ?? false,
            dataRecebimento: recorrencia
                ? this.montarDataNoMesAtual(recorrencia.diaRecebimento)
                : this.normalizarDataInput(new Date()),
            dataInicio: this.normalizarDataInput(recorrencia?.dataInicio) || this.converterMesReferenciaParaApi(this.obterMesReferenciaInput(this.mesAtual)),
            dataTermino: this.normalizarDataInput(recorrencia?.dataTermino)
        };
    }

    private criarFormularioSugestao(sugestao?: SugestaoReceitaRecorrenteResponse): ConfirmacaoSugestaoReceitaForm {
        return {
            descricao: sugestao?.descricao ?? '',
            valor: sugestao?.valorPrevisto ?? 0,
            data: this.normalizarDataInput(sugestao?.dataSugerida),
            idContaFinanceira: sugestao?.idContaFinanceira ?? '',
            natureza: sugestao?.natureza ?? 'RendaDisponivel'
        };
    }

    private sugestaoEditadaValida(): boolean {
        return !!(
            this.confirmacaoSugestao.descricao.trim() &&
            this.confirmacaoSugestao.valor > 0 &&
            this.confirmacaoSugestao.data &&
            this.confirmacaoSugestao.idContaFinanceira &&
            this.confirmacaoSugestao.natureza
        );
    }

    private montarDataNoMesAtual(dia: number): string {
        const ano = this.mesAtual.getFullYear();
        const mes = this.mesAtual.getMonth() + 1;
        const diaValido = Math.min(dia, new Date(ano, mes, 0).getDate());
        return `${ano}-${String(mes).padStart(2, '0')}-${String(diaValido).padStart(2, '0')}`;
    }

    private normalizarDataInput(data?: Date | string | null): string {
        if (!data) return '';
        if (typeof data === 'string' && /^\d{4}-\d{2}-\d{2}/.test(data)) return data.substring(0, 10);
        const valor = data instanceof Date ? data : new Date(data);
        return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, '0')}-${String(valor.getDate()).padStart(2, '0')}`;
    }

    private fecharModalPorId(id: string) {
        const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById(id));
        modal?.hide();
    }

    private recarregarVisoesRecorrentes(mensagem: string) {
        this.carregarRecorrencias();
        this.carregarSugestoesRecorrentes();
        Swal.fire({ icon: 'success', title: mensagem, timer: 1600, showConfirmButton: false });
    }

    private mostrarErroRecorrencia(erro: unknown, fallback: string) {
        const httpError = erro instanceof HttpErrorResponse ? erro : null;
        Swal.fire({
            icon: 'error',
            title: 'Erro!',
            text: typeof httpError?.error?.message === 'string' ? httpError.error.message : fallback,
            confirmButtonColor: '#dc3545'
        });
    }

    // === TRILHA ===
    verificarTrilhaCrescimento() {
        this.usuarioCategorizouEsteMes = this.receitas.length > 0;
    }

    private atualizarMensagemCarregamento(): void {
        this.mensagemCarregamento = financialStateMessage(this.estadoCarregamento, this.mesAtual, 'receitas');
    }

}
