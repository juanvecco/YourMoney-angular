import { AfterViewInit, Component, effect, ElementRef, OnDestroy, OnInit, Optional, ViewChild } from '@angular/core';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import Chart from 'chart.js/auto';
import type { ChartConfiguration } from 'chart.js';
import { ReceitaService } from '../../../services/receita';
import { Receita } from '../../../models/receita.model';
import { AtualizarDespesaRequest, Categoria, ContaFinanceira, Despesa, DespesaService } from '../../../services/despesa';
import { InvestimentoService, Investimento } from '../../../services/investimento';
import { ItemGraficoFinanceiro, ResumoGraficoDashboard } from '../../../models/dashboard-grafico.model';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ThemeService } from '../../../services/theme.service';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { MovimentacaoService } from '../../../services/movimentacao';
import { FinancialViewState, financialStateMessage } from '../../../models/financial-view-state.model';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { ResumoFinanceiroMensal } from '../../../models/movimentacao.model';
import { OpenFinanceService } from '../../../services/openfinance';

interface HistoricoFinanceiroItem extends ResumoFinanceiroMensal {
    rotulo: string;
}

interface DespesasPorNaturezaItem {
    id: string;
    descricao: string;
    valor: number;
    percentual: number;
    despesas: Despesa[];
    despesasDiretas: Despesa[];
    subcategorias: DespesaPorSubcategoriaItem[];
}

interface DespesaPorSubcategoriaItem {
    id: string;
    descricao: string;
    valor: number;
    percentual: number;
    despesas: Despesa[];
}

@Component({
    selector: 'app-dashboard-page',
    standalone: true,
    imports: [CommonModule, FormsModule, DecimalPipe, FinancialValuePipe, MonthPickerComponent, PageHeaderComponent, ViewStateComponent],
    templateUrl: './dashboard-page.html',
    styleUrls: ['./dashboard-page.css']
})
export class DashboardPageComponent implements OnInit, AfterViewInit, OnDestroy {
    @ViewChild('graficoFinanceiroCanvas') graficoFinanceiroCanvas?: ElementRef<HTMLCanvasElement>;
    @ViewChild('graficoHistoricoCanvas') graficoHistoricoCanvas?: ElementRef<HTMLCanvasElement>;
    @ViewChild('openFinanceInviteDialog') openFinanceInviteDialog?: ElementRef<HTMLDialogElement>;
    @ViewChild('dialogEdicaoDespesa') dialogEdicaoDespesa?: ElementRef<HTMLDialogElement>;

    readonly slidesOpenFinance = [
        { titulo: 'Bancos em um só lugar', descricao: 'Acompanhe as instituições que você escolher em uma visão mais clara.', icone: 'bi-bank' },
        { titulo: 'Movimentos organizados', descricao: 'Consulte saldos e transações sem montar planilhas de extratos.', icone: 'bi-arrow-left-right' },
        { titulo: 'Você decide o que entra', descricao: 'Revise cada lançamento antes de incluí-lo no seu controle.', icone: 'bi-check2-circle' },
    ] as const;
    slideOpenFinanceAtual = 0;

    receitas: Receita[] = [];
    despesas: Despesa[] = [];
    investimentos: Investimento[] = [];
    categorias: Categoria[] = [];
    despesasPorTipo: { descricao: string; valor: number }[] = [];
    despesasPorNatureza: DespesasPorNaturezaItem[] = [];
    naturezaExpandidaId: string | null = null;
    subcategoriaExpandidaId: string | null = null;
    formularioEdicaoDespesa: AtualizarDespesaRequest | null = null;
    categoriaCaminhoEdicao: string[] = [];
    niveisCategoriaEdicao: number[] = [0];
    contasEdicaoDespesa: ContaFinanceira[] = [];
    carregandoContasEdicaoDespesa = false;
    salvandoEdicaoDespesa = false;
    erroEdicaoDespesa = '';
    resumoGrafico: ResumoGraficoDashboard = this.criarResumoGrafico([], [], [], new Date(), 'carregando');
    historicoFinanceiro: HistoricoFinanceiroItem[] = [];
    estadoHistorico: FinancialViewState = 'loading';
    mensagemHistorico = '';
    mostrarConviteOpenFinance = false;
    mostrarGuia = true;

    private graficoFinanceiro?: Chart;
    private graficoHistorico?: Chart;
    private viewInicializada = false;
    private loadRevision = 0;
    private contasEdicaoCarregadas = false;
    private statusCarregamentoGrafico: Record<'receitas' | 'despesas' | 'investimentos', 'carregando' | 'pronto' | 'erro'> = {
        receitas: 'carregando',
        despesas: 'carregando',
        investimentos: 'carregando'
    };

    resumo = {
        receitas: 0,
        despesas: 0,
        investimentos: 0,
        sobrou: 0
    };
    estadoResumo: FinancialViewState = 'loading';
    mensagemResumo = '';

    mesAtual = new Date();

    selecionarMes(periodo: Date): void {
        this.financialContext.setPeriod(periodo);
        this.mesAtual = this.financialContext.period().date;
        this.carregarDadosMesAtual();
    }

    constructor(
        private router: Router,
        private receitaService: ReceitaService,
        private despesaService: DespesaService,
        private investimentoService: InvestimentoService,
        private themeService: ThemeService,
        private financialContext: FinancialNavigationContextService,
        private movimentacaoService: MovimentacaoService,
        private readonly financialVisibility: FinancialVisibilityService,
        private readonly openFinanceService: OpenFinanceService,
        @Optional() private readonly funnel: FunnelTelemetryService | null = null
    ) {
        this.mesAtual = this.financialContext.period().date;
        effect(() => {
            this.themeService.theme();
            this.financialVisibility.valuesHidden();
            if (this.viewInicializada) queueMicrotask(() => {
                this.atualizarGraficoFinanceiro();
                this.atualizarGraficoHistorico();
            });
        });
    }

    ngOnInit(): void {
        try {
            if (!sessionStorage.getItem('ym_signup_current_session') && !sessionStorage.getItem('ym_return_visit_sent')) {
                this.funnel?.track('return_visit');
                sessionStorage.setItem('ym_return_visit_sent', '1');
            }
        } catch { this.funnel?.track('return_visit'); }
        this.mostrarGuia = !this.guiaDispensado();
        this.carregarDadosMesAtual();
        this.openFinanceService.obterStatusConexao().subscribe({
            next: status => {
                this.mostrarConviteOpenFinance = !status.hasConnections && !this.conviteOpenFinanceDispensado();
            },
            error: () => this.mostrarConviteOpenFinance = false,
        });
    }

    selecionarSlideOpenFinance(indice: number): void {
        if (indice >= 0 && indice < this.slidesOpenFinance.length) this.slideOpenFinanceAtual = indice;
    }

    fecharConviteOpenFinance(): void {
        this.openFinanceInviteDialog?.nativeElement.close();
        this.conviteOpenFinanceFechado();
    }

    conviteOpenFinanceFechado(): void {
        this.mostrarConviteOpenFinance = false;
        try { sessionStorage.setItem(this.chaveConviteOpenFinance(), '1'); } catch { /* Navegação privada pode bloquear armazenamento. */ }
    }

    private conviteOpenFinanceDispensado(): boolean {
        try { return sessionStorage.getItem(this.chaveConviteOpenFinance()) === '1'; } catch { return false; }
    }

    private chaveConviteOpenFinance(): string {
        const email = localStorage.getItem('user_email') ?? '';
        return `yourmoney.openfinance.invite.dismissed:${email}`;
    }

    abrirConviteOpenFinance(): void {
        const dialog = this.openFinanceInviteDialog?.nativeElement;
        if (this.mostrarConviteOpenFinance && dialog && !dialog.open) dialog.showModal();
    }

    fecharGuia(): void {
        this.mostrarGuia = false;
        try { localStorage.setItem(this.chaveGuia(), '1'); } catch { /* O guia pode ser reaberto nesta sessão. */ }
    }

    reabrirGuia(): void {
        this.mostrarGuia = true;
    }

    abrirContas(): void {
        this.router.navigate(['/configuracao'], { queryParams: { secao: 'contas' } });
    }

    private guiaDispensado(): boolean {
        try { return localStorage.getItem(this.chaveGuia()) === '1'; } catch { return false; }
    }

    private chaveGuia(): string {
        const email = localStorage.getItem('user_email') ?? '';
        return `yourmoney.guia.inicial:${email}`;
    }

    ngAfterViewInit(): void {
        this.viewInicializada = true;
        this.atualizarGraficoFinanceiro();
        this.atualizarGraficoHistorico();
    }

    ngOnDestroy(): void {
        this.destruirGraficoFinanceiro();
        this.destruirGraficoHistorico();
    }

    carregarDadosMesAtual() {
        const revision = ++this.loadRevision;
        const mes = this.mesAtual.getMonth() + 1;
        const ano = this.mesAtual.getFullYear();
        this.receitas = [];
        this.despesas = [];
        this.investimentos = [];
        this.despesasPorTipo = [];
        this.despesasPorNatureza = [];
        this.naturezaExpandidaId = null;
        this.subcategoriaExpandidaId = null;
        this.estadoResumo = 'loading';
        this.mensagemResumo = financialStateMessage('loading', this.mesAtual, 'o resumo financeiro');
        this.historicoFinanceiro = [];
        this.estadoHistorico = 'loading';
        this.mensagemHistorico = '';
        this.atualizarResumo();
        this.statusCarregamentoGrafico = {
            receitas: 'carregando',
            despesas: 'carregando',
            investimentos: 'carregando'
        };
        this.resumoGrafico = this.criarResumoGrafico([], [], [], this.mesAtual, 'carregando');
        this.atualizarGraficoFinanceiro();
        this.atualizarGraficoHistorico();

        const referencia = ano + '-' + String(mes).padStart(2, '0');
        const inicioHistorico = new Date(ano, mes - 6, 1);
        const referenciaInicial = this.formatarReferenciaMes(inicioHistorico);
        this.movimentacaoService.consultar({
            mesInicial: referenciaInicial, mesFinal: referencia, pagina: 1, tamanhoPagina: 10
        }).subscribe({
            next: response => {
                if (revision !== this.loadRevision) return;
                const totaisPorMes = response.totaisPorMes ?? [];
                const totalMesAtual = totaisPorMes.find(item => item.mesReferencia === referencia);
                this.resumo = {
                    receitas: totalMesAtual?.receitas ?? 0,
                    despesas: totalMesAtual?.despesas ?? 0,
                    investimentos: totalMesAtual?.investimentos ?? 0,
                    sobrou: totalMesAtual?.saldo ?? 0
                };
                this.estadoResumo = totalMesAtual?.totalItens ? 'loadedWithData' : 'emptyPeriod';
                this.funnel?.track('monthly_summary_viewed');
                this.mensagemResumo = totalMesAtual?.totalItens
                    ? ''
                    : financialStateMessage('emptyPeriod', this.mesAtual, 'movimentações');
                this.historicoFinanceiro = this.criarHistoricoMensal(totaisPorMes, inicioHistorico, this.mesAtual);
                this.estadoHistorico = response.totalItens ? 'loadedWithData' : 'emptyPeriod';
                this.mensagemHistorico = response.totalItens
                    ? ''
                    : 'Ainda não há movimentações suficientes para montar o histórico.';
                this.atualizarGraficoHistorico();
            },
            error: () => {
                if (revision !== this.loadRevision) return;
                this.resumo = { receitas: 0, despesas: 0, investimentos: 0, sobrou: 0 };
                this.estadoResumo = 'loadError';
                this.mensagemResumo = financialStateMessage('loadError', this.mesAtual, 'o resumo financeiro');
                this.estadoHistorico = 'loadError';
                this.mensagemHistorico = 'Não foi possível carregar o histórico financeiro.';
            }
        });

        this.despesaService.listarCategorias().subscribe({
            next: (categorias) => {
                if (revision !== this.loadRevision) return;
                this.categorias = categorias;
                this.atualizarAgrupamentosDespesa();
            },
            error: (erro) => {
                if (revision !== this.loadRevision) return;
                console.error('Erro ao carregar categorias:', erro);
            }
        });

        this.receitaService.obterPorReferencia(mes, ano).subscribe({
            next: (receitas) => {
                if (revision !== this.loadRevision) return;
                this.receitas = receitas;
                this.statusCarregamentoGrafico.receitas = 'pronto';
                this.atualizarResumo();
                this.atualizarResumoGrafico();
            },
            error: (erro) => {
                if (revision !== this.loadRevision) return;
                console.error('Erro ao carregar receitas:', erro);
                this.receitas = [];
                this.statusCarregamentoGrafico.receitas = 'erro';
                this.atualizarResumo();
                this.atualizarResumoGrafico();
            }
        });

        this.despesaService.obterPorReferencia(mes, ano).subscribe({
            next: (despesas) => {
                if (revision !== this.loadRevision) return;
                this.despesas = despesas;
                this.statusCarregamentoGrafico.despesas = 'pronto';
                this.atualizarResumo();
                this.atualizarAgrupamentosDespesa();
                this.atualizarResumoGrafico();
            },
            error: (erro) => {
                if (revision !== this.loadRevision) return;
                console.error('Erro ao carregar despesas:', erro);
                this.despesas = [];
                this.despesasPorTipo = [];
                this.despesasPorNatureza = [];
                this.naturezaExpandidaId = null;
                this.subcategoriaExpandidaId = null;
                this.statusCarregamentoGrafico.despesas = 'erro';
                this.atualizarResumo();
                this.atualizarResumoGrafico();
            }
        });

        this.investimentoService.obterPorReferencia(mes, ano).subscribe({
            next: (investimentos) => {
                if (revision !== this.loadRevision) return;
                this.investimentos = investimentos;
                this.statusCarregamentoGrafico.investimentos = 'pronto';
                this.atualizarResumo();
                this.atualizarResumoGrafico();
            },
            error: (erro) => {
                if (revision !== this.loadRevision) return;
                console.error('Erro ao carregar investimentos:', erro);
                this.investimentos = [];
                this.statusCarregamentoGrafico.investimentos = 'erro';
                this.atualizarResumo();
                this.atualizarResumoGrafico();
            }
        });
    }

    atualizarResumo() {
        if (this.estadoResumo !== 'loading') return;
        const totalReceitas = this.receitas.reduce((soma, r) => soma + r.valor, 0);
        const totalDespesas = this.despesas.reduce((soma, d) => soma + d.valor, 0);
        const totalInvestimentos = this.investimentos.reduce((soma, i) => soma + i.valorAtual, 0);
        this.resumo = {
            receitas: totalReceitas,
            despesas: totalDespesas,
            investimentos: totalInvestimentos,
            sobrou: totalReceitas - totalDespesas
        };
    }

    atualizarAgrupamentosDespesa() {
        const totalPorTipo = new Map<string, number>();
        const despesasPorNatureza = new Map<string, DespesasPorNaturezaItem>();
        const subcategoriasPorNatureza = new Map<string, Map<string, DespesaPorSubcategoriaItem>>();

        this.despesas.forEach((despesa) => {
            const caminho = this.obterCaminhoCategoria(despesa.idCategoria);
            const tipo = caminho[0];
            const natureza = caminho[1];
            const naturezaId = natureza?.id || 'sem-natureza';

            const descricaoTipo = tipo?.descricao || 'Sem tipo';
            totalPorTipo.set(descricaoTipo, (totalPorTipo.get(descricaoTipo) || 0) + despesa.valor);
            let resumoNatureza = despesasPorNatureza.get(naturezaId);
            if (!resumoNatureza) {
                resumoNatureza = {
                    id: naturezaId,
                    descricao: natureza?.descricao || 'Sem natureza',
                    valor: 0,
                    percentual: 0,
                    despesas: [],
                    despesasDiretas: [],
                    subcategorias: [],
                };
                despesasPorNatureza.set(naturezaId, resumoNatureza);
            }
            resumoNatureza.valor += despesa.valor;
            resumoNatureza.despesas.push(despesa);

            const subcategoria = caminho[2];
            if (!subcategoria) {
                resumoNatureza.despesasDiretas.push(despesa);
                return;
            }

            let subcategorias = subcategoriasPorNatureza.get(naturezaId);
            if (!subcategorias) {
                subcategorias = new Map<string, DespesaPorSubcategoriaItem>();
                subcategoriasPorNatureza.set(naturezaId, subcategorias);
            }
            let resumoSubcategoria = subcategorias.get(subcategoria.id);
            if (!resumoSubcategoria) {
                resumoSubcategoria = { id: subcategoria.id, descricao: subcategoria.descricao, valor: 0, percentual: 0, despesas: [] };
                subcategorias.set(subcategoria.id, resumoSubcategoria);
            }
            resumoSubcategoria.valor += despesa.valor;
            resumoSubcategoria.despesas.push(despesa);
        });

        this.despesasPorTipo = this.mapParaListaOrdenada(totalPorTipo);
        const naturezasOrdenadas = Array.from(despesasPorNatureza.values())
            .sort((a, b) => b.valor - a.valor);
        const totalDespesas = this.somarValores(naturezasOrdenadas.map(item => item.valor));
        this.despesasPorNatureza = naturezasOrdenadas.map(item => ({
            ...item,
            percentual: totalDespesas > 0 ? Math.max(0, (item.valor / totalDespesas) * 100) : 0,
            subcategorias: Array.from(subcategoriasPorNatureza.get(item.id)?.values() ?? [])
                .sort((a, b) => b.valor - a.valor)
                .map(subcategoria => ({
                    ...subcategoria,
                    percentual: item.valor > 0 ? Math.max(0, (subcategoria.valor / item.valor) * 100) : 0
                }))
        }));
    }

    alternarDetalhesNatureza(item: DespesasPorNaturezaItem): void {
        this.naturezaExpandidaId = this.naturezaExpandidaId === item.id ? null : item.id;
        this.subcategoriaExpandidaId = null;
    }

    alternarDetalhesSubcategoria(item: DespesaPorSubcategoriaItem): void {
        this.subcategoriaExpandidaId = this.subcategoriaExpandidaId === item.id ? null : item.id;
    }

    formatarDataDespesa(data: string): string {
        const [ano, mes, dia] = data.substring(0, 10).split('-').map(Number);
        return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR');
    }

    abrirEdicaoDespesa(despesa: Despesa): void {
        const mesReferencia = despesa.mesReferencia || despesa.data;
        this.formularioEdicaoDespesa = {
            id: despesa.id,
            descricao: despesa.descricao,
            valor: despesa.valor,
            data: despesa.data.substring(0, 10),
            mesReferencia: `${mesReferencia.substring(0, 7)}-01`,
            idContaFinanceira: despesa.idContaFinanceira || '',
            idCategoria: despesa.idCategoria,
        };
        this.categoriaCaminhoEdicao = this.obterCaminhoCategoria(despesa.idCategoria).map(categoria => categoria.id);
        this.atualizarNiveisCategoriaEdicao();
        this.erroEdicaoDespesa = '';
        this.dialogEdicaoDespesa?.nativeElement.showModal();
        this.carregarContasParaEdicao();
    }

    fecharEdicaoDespesa(): void {
        const dialog = this.dialogEdicaoDespesa?.nativeElement;
        if (dialog?.open) dialog.close();
        this.formularioEdicaoDespesa = null;
        this.categoriaCaminhoEdicao = [];
        this.niveisCategoriaEdicao = [0];
        this.erroEdicaoDespesa = '';
    }

    salvarEdicaoDespesa(): void {
        const formulario = this.formularioEdicaoDespesa;
        if (!formulario || this.salvandoEdicaoDespesa || this.carregandoContasEdicaoDespesa) return;
        if (!formulario.descricao.trim() || !Number.isFinite(Number(formulario.valor)) || formulario.valor <= 0
            || !formulario.data || !/^\d{4}-\d{2}-01$/.test(formulario.mesReferencia)
            || !formulario.idContaFinanceira || !formulario.idCategoria) {
            this.erroEdicaoDespesa = 'Preencha descrição, valor, data, mês de referência, conta e categoria.';
            return;
        }

        this.salvandoEdicaoDespesa = true;
        this.erroEdicaoDespesa = '';
        this.despesaService.atualizarDespesa({
            ...formulario,
            descricao: formulario.descricao.trim(),
            valor: Number(formulario.valor),
        }).subscribe({
            next: () => {
                this.salvandoEdicaoDespesa = false;
                this.fecharEdicaoDespesa();
                this.carregarDadosMesAtual();
            },
            error: () => {
                this.salvandoEdicaoDespesa = false;
                this.erroEdicaoDespesa = 'Não foi possível atualizar a despesa. Confira os dados e tente novamente.';
            }
        });
    }

    categoriasNoNivelEdicao(nivel: number): Categoria[] {
        const categoriaPaiId = nivel === 0 ? null : this.categoriaCaminhoEdicao[nivel - 1];
        if (nivel > 0 && !categoriaPaiId) return [];

        return this.categorias
            .filter(categoria => {
                const paiCorresponde = categoriaPaiId
                    ? categoria.categoriaPaiId === categoriaPaiId
                    : !categoria.categoriaPaiId;
                return paiCorresponde && categoria.tipoMovimentacao !== 'Receita';
            })
            .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR', { sensitivity: 'base' }));
    }

    rotuloCategoriaEdicao(nivel: number): string {
        if (nivel === 0) return 'Tipo da despesa';
        if (nivel === 1) return 'Natureza';
        if (nivel === 2) return 'Categoria';
        return `Subcategoria ${nivel - 2}`;
    }

    selecionarCategoriaEdicao(nivel: number, categoriaId: string): void {
        const caminho = this.categoriaCaminhoEdicao.slice(0, nivel);
        if (categoriaId && this.categoriasNoNivelEdicao(nivel).some(categoria => categoria.id === categoriaId)) {
            caminho[nivel] = categoriaId;
        }

        this.categoriaCaminhoEdicao = caminho;
        if (this.formularioEdicaoDespesa) {
            this.formularioEdicaoDespesa.idCategoria = caminho[caminho.length - 1] ?? '';
        }
        this.atualizarNiveisCategoriaEdicao();
    }

    descricaoCategoriaSelecionadaEdicao(): string {
        const categoria = this.categorias.find(item => item.id === this.formularioEdicaoDespesa?.idCategoria);
        return categoria ? this.descricaoCategoriaParaEdicao(categoria) : 'Escolha uma categoria';
    }

    descricaoCategoriaParaEdicao(categoria: Categoria): string {
        return this.obterCaminhoCategoria(categoria.id).map(item => item.descricao).join(' › ');
    }

    private carregarContasParaEdicao(): void {
        if (this.contasEdicaoCarregadas || this.carregandoContasEdicaoDespesa) return;
        this.carregandoContasEdicaoDespesa = true;
        this.despesaService.listarContas().subscribe({
            next: contas => {
                this.contasEdicaoDespesa = contas;
                this.contasEdicaoCarregadas = true;
                this.carregandoContasEdicaoDespesa = false;
            },
            error: () => {
                this.carregandoContasEdicaoDespesa = false;
                this.erroEdicaoDespesa = 'Não foi possível carregar as contas. Feche e abra a edição novamente.';
            }
        });
    }

    private obterCaminhoCategoria(idCategoria: string): Categoria[] {
        const caminho: Categoria[] = [];
        const visitadas = new Set<string>();
        let categoria = this.categorias.find(item => item.id === idCategoria);
        while (categoria && !visitadas.has(categoria.id)) {
            visitadas.add(categoria.id);
            caminho.unshift(categoria);
            const categoriaPaiId = categoria.categoriaPaiId;
            categoria = categoriaPaiId ? this.categorias.find(item => item.id === categoriaPaiId) : undefined;
        }
        return caminho;
    }

    private atualizarNiveisCategoriaEdicao(): void {
        const niveis = [0];
        for (let nivel = 0; nivel < this.categoriaCaminhoEdicao.length; nivel++) {
            const categoriaSelecionada = this.categoriaCaminhoEdicao[nivel];
            if (!categoriaSelecionada || !this.categoriasNoNivelEdicao(nivel).some(categoria => categoria.id === categoriaSelecionada)) {
                break;
            }
            if (!this.categoriasNoNivelEdicao(nivel + 1).length) break;
            niveis.push(nivel + 1);
        }
        this.niveisCategoriaEdicao = niveis;
    }

    private mapParaListaOrdenada(totalMap: Map<string, number>): { descricao: string; valor: number }[] {
        return Array.from(totalMap, ([descricao, valor]) => ({ descricao, valor }))
            .sort((a, b) => b.valor - a.valor);
    }

    criarResumoGrafico(
        receitas: Receita[],
        despesas: Despesa[],
        investimentos: Investimento[],
        periodo: Date,
        estadoForcado?: ResumoGraficoDashboard['estado']
    ): ResumoGraficoDashboard {
        const totalReceitas = this.somarValores(receitas.map(receita => receita.valor));
        const totalDespesas = this.somarValores(despesas.map(despesa => despesa.valor));
        const totalInvestimentos = this.somarValores(investimentos.map(investimento => investimento.valorAtual));
        const saldo = totalReceitas - totalDespesas;

        const itensBase: ItemGraficoFinanceiro[] = [
            { id: 'receitas', rotulo: 'Receitas', tipo: 'receita', valor: totalReceitas, cor: '#16794c' },
            { id: 'despesas', rotulo: 'Despesas', tipo: 'despesa', valor: totalDespesas, cor: '#c2413a' },
            { id: 'investimentos', rotulo: 'Investimentos', tipo: 'investimento', valor: totalInvestimentos, cor: '#5d5fef' }
        ];

        if (saldo < 0) {
            itensBase.push({ id: 'saldo', rotulo: 'Saldo negativo', tipo: 'saldo', valor: Math.abs(saldo), cor: '#b45309' });
        }

        const items = itensBase.filter(item => Number.isFinite(item.valor) && item.valor > 0);
        const total = this.arredondarMoeda(items.reduce((soma, item) => soma + item.valor, 0));
        const estado = estadoForcado ?? (items.length > 0 ? 'pronto' : 'vazio');

        return {
            periodoReferencia: {
                mes: periodo.getMonth() + 1,
                ano: periodo.getFullYear(),
                rotulo: periodo.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
            },
            total,
            items: items.map(item => ({
                ...item,
                valor: this.arredondarMoeda(item.valor),
                percentual: total > 0 ? this.arredondarMoeda((item.valor / total) * 100) : 0
            })),
            estado,
            mensagemEstado: this.obterMensagemEstadoGrafico(estado)
        };
    }

    private atualizarResumoGrafico(): void {
        const status = Object.values(this.statusCarregamentoGrafico);
        if (status.includes('erro')) {
            this.resumoGrafico = this.criarResumoGrafico(this.receitas, this.despesas, this.investimentos, this.mesAtual, 'erro');
        } else if (status.includes('carregando')) {
            this.resumoGrafico = this.criarResumoGrafico(this.receitas, this.despesas, this.investimentos, this.mesAtual, 'carregando');
        } else {
            this.resumoGrafico = this.criarResumoGrafico(this.receitas, this.despesas, this.investimentos, this.mesAtual);
        }

        this.atualizarGraficoFinanceiro();
    }

    private atualizarGraficoFinanceiro(): void {
        if (!this.viewInicializada || !this.graficoFinanceiroCanvas) {
            return;
        }

        if (this.resumoGrafico.estado !== 'pronto' || this.resumoGrafico.items.length === 0) {
            this.destruirGraficoFinanceiro();
            return;
        }

        const configuracao = this.criarConfiguracaoGrafico();

        if (!this.graficoFinanceiro) {
            this.graficoFinanceiro = new Chart(this.graficoFinanceiroCanvas.nativeElement, configuracao);
            return;
        }

        this.graficoFinanceiro.data = configuracao.data;
        this.graficoFinanceiro.options = configuracao.options ?? {};
        this.graficoFinanceiro.update();
    }

    private criarConfiguracaoGrafico(): ChartConfiguration<'doughnut', number[], string> {
        return {
            type: 'doughnut',
            data: {
                labels: this.resumoGrafico.items.map(item => item.rotulo),
                datasets: [
                    {
                        data: this.resumoGrafico.items.map(item => item.valor),
                        backgroundColor: this.resumoGrafico.items.map(item => this.corSemanticaGrafico(item.tipo)),
                        borderColor: this.tokenCss('--ym-chart-border', '#ffffff'),
                        borderWidth: 3,
                        hoverOffset: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: this.tokenCss('--ym-chart-tooltip', '#0f172a'),
                        titleColor: this.tokenCss('--ym-chart-tooltip-text', '#ffffff'),
                        bodyColor: this.tokenCss('--ym-chart-tooltip-text', '#ffffff'),
                        borderColor: this.tokenCss('--ym-chart-tooltip-border', '#6b7f8b'),
                        borderWidth: 1,
                        padding: 12,
                        callbacks: {
                            label: (context) => {
                                const label = context.label || 'Valor';
                                const value = typeof context.parsed === 'number' ? context.parsed : 0;
                                return `${label}: ${this.formatarMoeda(value)}`;
                            }
                        }
                    }
                },
                cutout: '62%'
            }
        };
    }

    private corSemanticaGrafico(tipo: ItemGraficoFinanceiro['tipo']): string {
        const tokens: Record<ItemGraficoFinanceiro['tipo'], string> = {
            receita: '--ym-success', despesa: '--ym-danger', investimento: '--ym-investment', saldo: '--ym-primary'
        };
        return this.tokenCss(tokens[tipo], '#64748b');
    }

    private tokenCss(name: string, fallback: string): string {
        if (typeof getComputedStyle !== 'function') return fallback;
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    }

    private destruirGraficoFinanceiro(): void {
        this.graficoFinanceiro?.destroy();
        this.graficoFinanceiro = undefined;
    }

    private criarHistoricoMensal(
        totais: ResumoFinanceiroMensal[],
        inicio: Date,
        fim: Date
    ): HistoricoFinanceiroItem[] {
        const porReferencia = new Map(totais.map(item => [item.mesReferencia, item]));
        const historico: HistoricoFinanceiroItem[] = [];
        const cursor = new Date(inicio.getFullYear(), inicio.getMonth(), 1);
        const ultimoMes = new Date(fim.getFullYear(), fim.getMonth(), 1);

        while (cursor <= ultimoMes) {
            const mesReferencia = this.formatarReferenciaMes(cursor);
            const total = porReferencia.get(mesReferencia);
            historico.push({
                mesReferencia,
                totalItens: total?.totalItens ?? 0,
                receitas: total?.receitas ?? 0,
                despesas: total?.despesas ?? 0,
                investimentos: total?.investimentos ?? 0,
                saldo: total?.saldo ?? 0,
                rotulo: cursor.toLocaleDateString('pt-BR', { month: 'short' })
            });
            cursor.setMonth(cursor.getMonth() + 1);
        }

        return historico;
    }

    private formatarReferenciaMes(data: Date): string {
        return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
    }

    private atualizarGraficoHistorico(): void {
        if (!this.viewInicializada || !this.graficoHistoricoCanvas) return;
        if (this.estadoHistorico !== 'loadedWithData' || this.historicoFinanceiro.length === 0) {
            this.destruirGraficoHistorico();
            return;
        }

        const configuracao = this.criarConfiguracaoGraficoHistorico();
        if (!this.graficoHistorico) {
            this.graficoHistorico = new Chart(this.graficoHistoricoCanvas.nativeElement, configuracao);
            return;
        }

        this.graficoHistorico.data = configuracao.data;
        this.graficoHistorico.options = configuracao.options ?? {};
        this.graficoHistorico.update();
    }

    private criarConfiguracaoGraficoHistorico(): ChartConfiguration<'bar', number[], string> {
        const valuesVisible = !this.financialVisibility.valuesHidden();
        const months = this.historicoFinanceiro;
        const dados = (selector: (item: HistoricoFinanceiroItem) => number) =>
            months.map(item => valuesVisible ? selector(item) : 0);
        const formatter = new Intl.NumberFormat('pt-BR', {
            style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1
        });

        return {
            type: 'bar',
            data: {
                labels: months.map(item => item.rotulo),
                datasets: [
                    { label: 'Receitas', data: dados(item => item.receitas), backgroundColor: this.tokenCss('--ym-success', '#16794c'), borderRadius: 5, maxBarThickness: 28 },
                    { label: 'Despesas', data: dados(item => item.despesas), backgroundColor: this.tokenCss('--ym-danger', '#c2413a'), borderRadius: 5, maxBarThickness: 28 },
                    { label: 'Investimentos', data: dados(item => item.investimentos), backgroundColor: this.tokenCss('--ym-investment', '#5d5fef'), borderRadius: 5, maxBarThickness: 28 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: this.tokenCss('--ym-text', '#1f2937'), usePointStyle: true, padding: 18 }
                    },
                    tooltip: {
                        backgroundColor: this.tokenCss('--ym-chart-tooltip', '#0f172a'),
                        titleColor: this.tokenCss('--ym-chart-tooltip-text', '#ffffff'),
                        bodyColor: this.tokenCss('--ym-chart-tooltip-text', '#ffffff'),
                        borderColor: this.tokenCss('--ym-chart-tooltip-border', '#6b7f8b'),
                        borderWidth: 1,
                        padding: 12,
                        callbacks: {
                            label: context => `${context.dataset.label}: ${this.formatarMoeda(Number(context.parsed.y))}`
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: this.tokenCss('--ym-muted', '#64748b') }
                    },
                    y: {
                        beginAtZero: true,
                        grid: { color: this.tokenCss('--ym-border', 'rgba(100,116,139,.18)') },
                        ticks: {
                            color: this.tokenCss('--ym-muted', '#64748b'),
                            callback: value => this.financialVisibility.valuesHidden() ? '....' : formatter.format(Number(value))
                        }
                    }
                }
            }
        };
    }

    private destruirGraficoHistorico(): void {
        this.graficoHistorico?.destroy();
        this.graficoHistorico = undefined;
    }

    private obterMensagemEstadoGrafico(estado: ResumoGraficoDashboard['estado']): string | undefined {
        if (estado === 'carregando') {
            return 'Carregando grafico financeiro...';
        }

        if (estado === 'vazio') {
            return 'Nenhum dado financeiro para montar o grafico neste periodo.';
        }

        if (estado === 'erro') {
            return 'Nao foi possivel carregar os dados do grafico.';
        }

        return undefined;
    }

    private somarValores(valores: number[]): number {
        return this.arredondarMoeda(valores.reduce((soma, valor) => soma + (Number.isFinite(valor) ? valor : 0), 0));
    }

    private arredondarMoeda(valor: number): number {
        return Math.round((valor + Number.EPSILON) * 100) / 100;
    }

    formatarMoeda(valor: number): string {
        return this.financialVisibility.valuesHidden() ? '....' : this.financialVisibility.formatCurrency(valor);
    }

    adicionarReceita(): void {
        this.router.navigate(['/receitas']);
    }

    adicionarDespesa(): void {
        this.router.navigate(['/despesas']);
    }

    verCarteira(): void {
        this.router.navigate(['/investimento']);
    }

    mesAnterior(): void {
        const data = new Date(this.mesAtual);
        data.setMonth(data.getMonth() - 1);
        this.mesAtual = data;
        this.financialContext.setPeriod(data);
        this.carregarDadosMesAtual();
    }

    proximoMes(): void {
        const data = new Date(this.mesAtual);
        data.setMonth(data.getMonth() + 1);
        this.mesAtual = data;
        this.financialContext.setPeriod(data);
        this.carregarDadosMesAtual();
    }
}
