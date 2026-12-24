import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, Optional, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import {
  AtualizarMetaMensalRequest,
  CriarMetaMensalRequest,
  MetaMensal,
  MetaMensalStatus,
  MetasMensaisResumo,
  TipoDefinicaoMeta
} from '../../../models/meta-mensal.model';
import { ProjecaoReservaEmergenciaItem } from '../../../models/receita-recorrente.model';
import { AuthService } from '../../../services/auth.service';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import { MetaMensalService } from '../../../services/meta-mensal';
import { ReceitaRecorrenteService } from '../../../services/receita-recorrente';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { MonthPickerComponent } from '../../shared/month-picker/month-picker';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { FinancialViewState, financialStateMessage } from '../../../models/financial-view-state.model';
import { GrupoObjetivoInvestimento } from '../../../models/investimento-grupo.model';
import { Investimento } from '../../../models/investimento.model';
import { InvestimentoGrupoService } from '../../../services/investimento-grupo';
import { InvestimentoService } from '../../../services/investimento';
import { ConfirmarAporteDialogComponent } from '../../investimento/confirmar-aporte-dialog/confirmar-aporte-dialog';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { PainelMetasComponent } from './painel-metas';
import { FinancialValueInputDirective } from '../../../directives/financial-value-input.directive';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { ListaMetasComponent } from './lista-metas';
import { ResumoMetasComponent } from './resumo-metas';
import { iconesMeta, preferenciaMeta, salvarIconeMeta, visualMeta } from './planejamento-mensal';

type MetasViewState = 'loading' | 'loaded' | 'empty' | 'error';

@Component({
  selector: 'app-metas-page',
  standalone: true,
  imports: [CommonModule, FormsModule, FinancialValuePipe, FinancialValueInputDirective, MonthPickerComponent, PageHeaderComponent, ViewStateComponent, ConfirmarAporteDialogComponent, PainelMetasComponent, ResumoMetasComponent, ListaMetasComponent],
  templateUrl: './metas-page.html',
  styleUrls: ['./metas-page.scss']
})
export class MetasPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private loadRevision = 0;
  private definicaoOriginal: Pick<MetaMensal, 'tipoDefinicao' | 'percentualReceita' | 'valorMeta'> | null = null;

  @ViewChild('calendarioInput') calendarioInput!: ElementRef<HTMLInputElement>;
  @ViewChild(ConfirmarAporteDialogComponent) aporteDialog?: ConfirmarAporteDialogComponent;
  @ViewChild(PainelMetasComponent) painel?: PainelMetasComponent;

  @ViewChild('nomeMeta') set nomeMeta(input: ElementRef<HTMLInputElement> | undefined) {
    if (input) input.nativeElement.focus();
  }

  readonly icones = iconesMeta;
  iconeEscolhido = '';
  formularioAberto = false;
  mostrarPlanos = false;
  objetivoBloqueado = false;
  criandoObjetivo = false;
  resumo: MetasMensaisResumo | null = null;
  metas: MetaMensal[] = [];
  projecoesReserva: ProjecaoReservaEmergenciaItem[] = [];
  carregandoProjecaoReserva = false;
  erroProjecaoReserva = false;
  estado: MetasViewState = 'loading';
  mensagemErro = '';
  mesAtual = new Date();
  salvando = false;
  grupos: GrupoObjetivoInvestimento[] = [];
  investimentos: Investimento[] = [];
  novoObjetivo = { nome: '', valorAlvo: null as number | null, dataAlvo: '' };
  editando = false;
  formulario: {
    id: string;
    nome: string;
    tipoDefinicao: TipoDefinicaoMeta;
    percentualReceita: number | null;
    valorMeta: number | null;
    grupoObjetivoInvestimentoId?: string | null;
  } = {
    id: '',
    nome: '',
    tipoDefinicao: 'Percentual',
    percentualReceita: null,
    valorMeta: null,
    grupoObjetivoInvestimentoId: null
  };

  constructor(
    private metaMensalService: MetaMensalService,
    private authService: AuthService,
    private router: Router,
    private financialContext: FinancialNavigationContextService = new FinancialNavigationContextService(),
    private grupoService: InvestimentoGrupoService = undefined!,
    private investimentoService: InvestimentoService = undefined!,
    @Optional() private readonly regras: RegraNegocioService | null = null,
    @Optional() private readonly receitaRecorrenteService: ReceitaRecorrenteService | null = null,
    @Optional() private readonly visibilidade: FinancialVisibilityService | null = null
  ) {
    this.mesAtual = this.financialContext.period().date;
  }

  ngOnInit(): void {
    this.carregarResumo();
    if (this.regras) {
      this.regras.carregar().pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.carregarApoio();
          this.carregarProjecaoReserva();
        },
        error: () => { }
      });
    } else {
      this.carregarApoio();
      this.carregarProjecaoReserva();
    }
  }

  regraAtiva(codigo: string): boolean {
    return this.regras?.estaAtiva(codigo) ?? true;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  carregarResumo(): void {
    const revision = ++this.loadRevision;
    const mes = this.mesAtual.getMonth() + 1;
    const ano = this.mesAtual.getFullYear();
    this.estado = 'loading';
    this.mensagemErro = '';

    this.metaMensalService.obterResumo(mes, ano)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (resumo) => {
          if (revision !== this.loadRevision) return;
          this.resumo = resumo;
          this.metas = resumo.metas;
          this.estado = resumo.metas.length > 0 ? 'loaded' : 'empty';
        },
        error: () => {
          if (revision !== this.loadRevision) return;
          this.estado = 'error';
          this.resumo = null;
          this.metas = [];
          this.mensagemErro = 'Não foi possível carregar as metas do mês.';
        }
      });
  }

  carregarProjecaoReserva(): void {
    if (!this.regraAtiva('receitas.reserva-emergencia') || !this.receitaRecorrenteService) return;

    this.carregandoProjecaoReserva = true;
    this.erroProjecaoReserva = false;
    this.receitaRecorrenteService.obterProjecaoReserva()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          this.projecoesReserva = response.itens ?? [];
          this.carregandoProjecaoReserva = false;
        },
        error: () => {
          this.projecoesReserva = [];
          this.carregandoProjecaoReserva = false;
          this.erroProjecaoReserva = true;
        }
      });
  }

  formatarMesInicio(dataInicio: string): string {
    const match = /^(\d{4})-(\d{2})/.exec(dataInicio ?? '');
    if (!match) return '';

    const ano = Number(match[1]);
    const mes = Number(match[2]);
    if (mes < 1 || mes > 12) return '';

    return new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric'
    }).format(new Date(ano, mes - 1, 1));
  }

  get totalReservaMensal(): number {
    return this.projecoesReserva.reduce((total, item) => total + item.valorMensal, 0);
  }

  get totalReservaSeisMeses(): number {
    return this.projecoesReserva.reduce((total, item) => total + item.valorSeisMeses, 0);
  }

  get totalReservaDozeMeses(): number {
    return this.projecoesReserva.reduce((total, item) => total + item.valorDozeMeses, 0);
  }

  get oculto(): boolean {
    return this.visibilidade?.valuesHidden() ?? false;
  }

  get visualFormulario() {
    return visualMeta(this.formulario.nome, this.iconeEscolhido);
  }

  novaMeta(): void {
    this.resetarFormulario();
    this.formularioAberto = true;
    if (this.temReceitaElegivelPositiva) this.formulario.tipoDefinicao = 'Valor';
  }

  salvarMeta(): void {
    if (this.oculto || this.criandoObjetivo || this.salvando || !this.formularioValido()) return;

    this.salvando = true;
    this.mensagemErro = '';

    const icone = this.iconeEscolhido;
    const formulario = this.formulario;
    const request = this.editando
      ? this.criarRequestAtualizacao()
      : this.criarRequestCadastro();
    const operacao$ = this.editando
      ? this.metaMensalService.atualizarMeta(request as AtualizarMetaMensalRequest)
      : this.metaMensalService.criarMeta(request as CriarMetaMensalRequest);

    operacao$.pipe(takeUntil(this.destroy$)).subscribe({
      next: meta => {
        salvarIconeMeta(meta.id, icone);
        if (formulario === this.formulario) this.resetarFormulario();
        this.salvando = false;
        this.carregarResumo();
      },
      error: (erro: HttpErrorResponse) => {
        if (formulario === this.formulario) this.mensagemErro = this.obterMensagemErro(erro);
        this.salvando = false;
      }
    });
  }

  alterarTipoDefinicao(tipoDefinicao: TipoDefinicaoMeta): void {
    if (tipoDefinicao === this.formulario.tipoDefinicao) return;

    this.formulario.tipoDefinicao = tipoDefinicao;
    this.formulario.percentualReceita = null;
    this.formulario.valorMeta = null;
    this.mensagemErro = '';
  }

  editarMeta(meta: MetaMensal): void {
    this.resetarFormulario();
    this.formularioAberto = true;
    this.editando = true;
    this.objetivoBloqueado = (meta.valorConfirmado ?? 0) > 0;
    this.iconeEscolhido = preferenciaMeta(meta.id);
    this.formulario = {
      id: meta.id,
      nome: meta.nome,
      tipoDefinicao: meta.tipoDefinicao,
      percentualReceita: meta.tipoDefinicao === 'Percentual' ? meta.percentualReceita : null,
      valorMeta: meta.tipoDefinicao === 'Valor' ? meta.valorMeta : null,
      grupoObjetivoInvestimentoId: meta.grupoObjetivoInvestimentoId ?? null
    };
    this.definicaoOriginal = {
      tipoDefinicao: meta.tipoDefinicao,
      percentualReceita: meta.percentualReceita,
      valorMeta: meta.valorMeta
    };
    this.mensagemErro = '';
  }

  cancelarEdicao(): void {
    this.resetarFormulario();
  }

  excluirMeta(meta: MetaMensal): void {
    if (!confirm(`Excluir a meta "${meta.nome}"?`)) return;

    this.metaMensalService.deletarMeta(meta.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          salvarIconeMeta(meta.id, '');
          if (meta.id === this.formulario.id) this.resetarFormulario();
          this.carregarResumo();
        },
        error: () => {
          this.mensagemErro = 'Não foi possível excluir a meta.';
        }
      });
  }

  mudarMes(direcao: number): void {
    this.financialContext.setPeriod(this.mesAtual);
    this.financialContext.shiftPeriod(direcao);
    this.mesAtual = this.financialContext.period().date;
    this.resetarFormulario();
    this.carregarResumo();
  }

  abrirCalendario(): void {
    const input = this.calendarioInput.nativeElement;
    if (typeof input.showPicker === 'function') {
      input.showPicker();
    } else {
      input.click();
    }
  }

  selecionarMesDoCalendario(event: Event): void {
    const input = event.target as HTMLInputElement;
    const [ano, mes] = input.value.split('-').map(Number);
    this.financialContext.setPeriod(new Date(ano, mes - 1, 1));
    this.mesAtual = this.financialContext.period().date;
    this.resetarFormulario();
    this.carregarResumo();
  }

  selecionarMes(periodo: Date): void {
    this.financialContext.setPeriod(periodo);
    this.mesAtual = this.financialContext.period().date;
    this.resetarFormulario();
    this.carregarResumo();
  }

  get estadoCompartilhado(): FinancialViewState {
    if (this.estado === 'loading') return 'loading';
    if (this.estado === 'error') return 'loadError';
    if (this.estado === 'empty') return 'emptyPeriod';
    return 'loadedWithData';
  }

  get mensagemEstado(): string {
    return this.mensagemErro || financialStateMessage(this.estadoCompartilhado, this.mesAtual, 'metas');
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  formularioValido(): boolean {
    const nome = this.formulario.nome.trim();
    if (!nome || nome.length > 100) return false;

    if (this.formulario.tipoDefinicao === 'Percentual') {
      return this.valorValido(this.formulario.percentualReceita, 4);
    }

    return this.valorValido(this.formulario.valorMeta, 2)
      && (this.temReceitaElegivelPositiva || this.podeRenomearMetaPorValorSemReceita());
  }

  formatarMoeda(valor = 0): string {
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  formatarPercentual(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) {
      return 'Indisponível';
    }

    return `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`;
  }

  obterStatusTexto(status?: MetaMensalStatus): string {
    const rotulos: Record<MetaMensalStatus, string> = {
      disponivel: 'Há dinheiro disponível',
      zerado: 'Planejamento zerado',
      faltando: 'Está faltando dinheiro'
    };
    return rotulos[status ?? 'zerado'];
  }

  get temAlertas(): boolean {
    return !!this.resumo?.alertas?.length;
  }

  get temReceitaElegivelPositiva(): boolean {
    return (this.resumo?.receitaElegivelMetas ?? this.resumo?.receitaTotal ?? 0) > 0;
  }

  private resetarFormulario(): void {
    this.formularioAberto = false;
    this.objetivoBloqueado = false;
    this.novoObjetivo = { nome: '', valorAlvo: null, dataAlvo: '' };
    this.iconeEscolhido = '';
    this.mensagemErro = '';
    this.editando = false;
    this.definicaoOriginal = null;
    this.formulario = {
      id: '',
      nome: '',
      tipoDefinicao: 'Percentual',
      percentualReceita: null,
      valorMeta: null,
      grupoObjetivoInvestimentoId: null
    };
  }

  private criarRequestCadastro(): CriarMetaMensalRequest {
    const base = {
      nome: this.formulario.nome.trim(),
      mesReferencia: this.converterMesReferenciaParaApi(this.mesAtual),
      ...(this.formulario.grupoObjetivoInvestimentoId
        ? { grupoObjetivoInvestimentoId: this.formulario.grupoObjetivoInvestimentoId }
        : {})
    };

    return this.formulario.tipoDefinicao === 'Valor'
      ? { ...base, tipoDefinicao: 'Valor', valorMeta: Number(this.formulario.valorMeta), percentualReceita: null }
      : { ...base, tipoDefinicao: 'Percentual', percentualReceita: Number(this.formulario.percentualReceita), valorMeta: null };
  }

  private criarRequestAtualizacao(): AtualizarMetaMensalRequest {
    const base = {
      id: this.formulario.id,
      nome: this.formulario.nome.trim(),
      ...(this.formulario.grupoObjetivoInvestimentoId
        ? { grupoObjetivoInvestimentoId: this.formulario.grupoObjetivoInvestimentoId }
        : {})
    };

    return this.formulario.tipoDefinicao === 'Valor'
      ? { ...base, tipoDefinicao: 'Valor', valorMeta: Number(this.formulario.valorMeta), percentualReceita: null }
      : { ...base, tipoDefinicao: 'Percentual', percentualReceita: Number(this.formulario.percentualReceita), valorMeta: null };
  }

  private valorValido(valor: number | null, casasDecimais: number): boolean {
    if (valor === null || !Number.isFinite(Number(valor)) || Number(valor) <= 0) return false;

    const fator = 10 ** casasDecimais;
    return Math.abs(Number(valor) * fator - Math.round(Number(valor) * fator)) < 0.0000001;
  }

  private podeRenomearMetaPorValorSemReceita(): boolean {
    return this.editando
      && this.definicaoOriginal?.tipoDefinicao === 'Valor'
      && Number(this.definicaoOriginal.valorMeta) === Number(this.formulario.valorMeta);
  }

  private obterMensagemErro(erro: HttpErrorResponse): string {
    const mensagem = erro.error?.message;
    return typeof mensagem === 'string' && mensagem.trim()
      ? mensagem
      : 'Não foi possível salvar a meta.';
  }

  private converterMesReferenciaParaApi(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    return `${ano}-${mes}-01`;
  }

  criarObjetivo(): void {
    const nome = this.novoObjetivo.nome.trim();
    if (!nome || !this.grupoService || this.objetivoBloqueado || this.criandoObjetivo || this.oculto) return;
    const formulario = this.formulario;
    this.criandoObjetivo = true;
    this.mensagemErro = '';
    this.grupoService.criar({ nome, valorAlvo: this.novoObjetivo.valorAlvo,
      dataAlvo: this.novoObjetivo.dataAlvo || null }).pipe(takeUntil(this.destroy$)).subscribe({
      next: grupo => {
        this.criandoObjetivo = false;
        this.painel?.carregar();
        this.grupos = [...this.grupos, grupo].sort((a, b) => a.nome.localeCompare(b.nome));
        if (formulario !== this.formulario) return;
        this.formulario.grupoObjetivoInvestimentoId = grupo.id;
        this.novoObjetivo = { nome: '', valorAlvo: null, dataAlvo: '' };
      },
      error: erro => {
        this.criandoObjetivo = false;
        if (formulario === this.formulario) this.mensagemErro = this.obterMensagemErro(erro);
      }
    });
  }

  confirmarAporte(meta: MetaMensal): void { this.aporteDialog?.abrir(meta); }

  atualizarPlanos(): void {
    this.carregarResumo();
    this.carregarApoio();
  }

  private carregarApoio(): void {
    if (!this.regraAtiva('investimentos.objetivos')) return;
    if (this.grupoService)
      this.grupoService.listar().pipe(takeUntil(this.destroy$)).subscribe({ next: grupos => this.grupos = grupos });
    if (this.investimentoService)
      this.investimentoService.obterConsolidado().pipe(takeUntil(this.destroy$)).subscribe({ next: carteira => this.investimentos = carteira.itens });
  }

}
