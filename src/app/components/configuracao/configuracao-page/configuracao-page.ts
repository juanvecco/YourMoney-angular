import { CommonModule } from '@angular/common';
import { CdkDrag, CdkDropList, CdkDropListGroup, CdkDragDrop } from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, Optional } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Categoria, ContaFinanceira } from '../../../models/despesa.model';
import { CategoriaPayload, CategoriaService } from '../../../services/categoria';
import { ContaFinanceiraService } from '../../../services/conta';
import { FeedbackService } from '../../../services/feedback.service';
import { CriarCategoriaComponent } from '../../categoria/criar-categoria/criar-categoria';
import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { ViewStateComponent } from '../../shared/view-state/view-state';
import { RegraNegocio } from '../../../models/regra-negocio.model';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import { AuthService } from '../../../services/auth.service';
import { ExternalAccountLinkStatus, PendingGoogleLink, OnboardingGoal } from '../../../models/auth.model';
import { PluggyExpenseCategoryMapping, PluggyProviderCategory } from '../../../models/pluggy.model';
import { OpenFinanceService } from '../../../services/openfinance';
import { CobrancaService } from '../../../services/cobranca.service';
import { CobrancaResumo } from '../../../models/cobranca.model';
import { TextSizePreference, TextSizePreferenceService } from '../../../services/text-size-preference.service';
import { map, of, switchMap } from 'rxjs';
import { ConfiguracaoOverviewComponent } from '../configuracao-overview/configuracao-overview';

type SecaoConfiguracao = 'visao-geral' | 'perfil' | 'categorias' | 'correspondencias' | 'contas' | 'conexoes' | 'regras' | 'seguranca' | 'objetivos' | 'cobranca' | 'acessibilidade';

const caminhosConfiguracao: Record<SecaoConfiguracao, string> = {
  'visao-geral': '',
  perfil: 'perfil',
  categorias: 'categoria',
  correspondencias: 'correspondencias',
  contas: 'contas',
  conexoes: 'conexoes',
  regras: 'regras',
  seguranca: 'seguranca',
  objetivos: 'objetivos',
  cobranca: 'plano-e-cobranca',
  acessibilidade: 'acessibilidade',
};

@Component({
  selector: 'app-configuracao-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CdkDropListGroup, CdkDropList, CdkDrag, CriarCategoriaComponent, ConfiguracaoOverviewComponent, PageHeaderComponent, ViewStateComponent],
  templateUrl: './configuracao-page.html',
  styleUrl: './configuracao-page.css',
})
export class ConfiguracaoPageComponent implements OnInit {
  private readonly tipoTransacaoDespesa = 1;
  private categoriaRevision = 0;
  private contaRevision = 0;

  secao: SecaoConfiguracao = 'visao-geral';
  perfilNome = '';
  perfilEmail = '';
  private readonly textosSecao: Record<SecaoConfiguracao, { titulo: string; descricao: string }> = {
    'visao-geral': { titulo: 'Configurações', descricao: 'Gerencie seus dados e preferências do YourMoney.' },
    perfil: { titulo: 'Perfil', descricao: 'Confira os dados associados à sua conta.' },
    categorias: { titulo: 'Categorias', descricao: 'Organize despesas e receitas com nomes fáceis de reconhecer.' },
    correspondencias: { titulo: 'Correspondências', descricao: 'Associe categorias de Open Finance às categorias do YourMoney.' },
    contas: { titulo: 'Contas', descricao: 'Crie e organize as contas usadas nos seus lançamentos.' },
    conexoes: { titulo: 'Conexões', descricao: 'Acesse suas conexões financeiras e a experiência Open Finance.' },
    regras: { titulo: 'Regras de negócio', descricao: 'Escolha quais funções fazem sentido para sua organização financeira.' },
    seguranca: { titulo: 'Segurança e acesso', descricao: 'Gerencie os métodos usados para entrar na sua conta.' },
    objetivos: { titulo: 'Objetivos', descricao: 'Escolha o que deseja acompanhar no YourMoney.' },
    cobranca: { titulo: 'Plano e cobrança', descricao: 'Consulte sua assinatura e as condições de cobrança.' },
    acessibilidade: { titulo: 'Acessibilidade', descricao: 'Ajuste o tamanho do texto para ler com mais conforto.' },
  };
  readonly opcoesObjetivo: { value: OnboardingGoal; label: string }[] = [
    { value: 'gastos', label: 'Acompanhar gastos' },
    { value: 'cartao', label: 'Conferir fatura' },
    { value: 'objetivos', label: 'Organizar objetivos' },
    { value: 'saldo', label: 'Entender o saldo do mês' },
  ];
  readonly opcoesTamanhoTexto: { value: TextSizePreference; label: string; description: string }[] = [
    { value: 'standard', label: 'Padrão', description: 'Use o tamanho original do YourMoney.' },
    { value: 'large', label: 'Grande', description: 'Aumente o texto e os controles.' },
    { value: 'extraLarge', label: 'Muito grande', description: 'Use a maior ampliação disponível.' },
  ];
  objetivosIniciais: OnboardingGoal[] = [];
  carregandoObjetivos = false;
  salvandoObjetivos = false;
  erroObjetivos = '';
  sucessoObjetivos = '';
  categorias: Categoria[] = [];
  categoriasEspecificas: Categoria[] = [];
  categoriasReceita: Categoria[] = [];
  buscaCategorias = '';
  contas: ContaFinanceira[] = [];
  instituicoesBancarias: string[] = [];
  mostrarModalCategoria = false;
  categoriaEmEdicao: Categoria | null = null;
  carregandoCategorias = false;
  carregandoContas = false;
  salvandoCategoria = false;
  erroCategoriaModal = '';
  salvandoConta = false;
  mensagemErro = '';
  mensagemSucesso = '';
  contaDescricao = '';
  contaEditando: ContaFinanceira | null = null;
  regras: RegraNegocio[] = [];
  buscaRegras = '';
  carregandoRegras = false;
  erroRegras = '';
  salvandoRegraCodigo = '';
  carregandoVinculoGoogle = false;
  vinculandoGoogle = false;
  googleLinkStatus: ExternalAccountLinkStatus | null = null;
  googleLinkPendente: PendingGoogleLink | null = null;
  senhaAtualGoogle = '';
  erroVinculoGoogle = '';
  sucessoVinculoGoogle = '';
  categoriasPluggy: PluggyProviderCategory[] = [];
  correspondenciasPluggy: PluggyExpenseCategoryMapping[] = [];
  destinoCategoriaPorOrigem: Record<string, string> = {};
  buscaCategoriaPluggy = '';
  carregandoCorrespondencias = false;
  salvandoCorrespondencia = '';
  erroCorrespondencias = '';
  sucessoCorrespondencias = '';
  private correspondenciasCarregadas = false;
  cobranca: CobrancaResumo | null = null;
  carregandoCobranca = false;
  iniciandoCheckout = false;
  solicitandoCancelamento = false;
  erroCobranca = '';
  avisoRetornoCobranca = '';

  constructor(
    private readonly categoriaService: CategoriaService,
    private readonly contaService: ContaFinanceiraService,
    private readonly feedback: FeedbackService,
    private readonly regraNegocioService: RegraNegocioService,
    private readonly authService: AuthService,
    private readonly cobrancaService: CobrancaService,
    readonly textSizePreference: TextSizePreferenceService,
    @Optional() private readonly route: ActivatedRoute | null = null,
    @Optional() private readonly router: Router | null = null,
    @Optional() private readonly openFinanceService: OpenFinanceService | null = null,
  ) {}

  get tituloSecao(): string {
    return this.textosSecao[this.secao].titulo;
  }

  get descricaoSecao(): string {
    return this.textosSecao[this.secao].descricao;
  }

  ngOnInit(): void {
    const secaoDaRota = this.route?.snapshot.data?.['secao'] as string | undefined;
    const secaoDaQuery = this.route?.snapshot.queryParamMap.get('secao');
    const retornoCobranca = this.route?.snapshot.queryParamMap.get('asaas');
    const resultadoGoogle = this.route?.snapshot.queryParamMap.get('google');
    const secaoSolicitada = secaoDaRota && secaoDaRota !== 'visao-geral'
      ? secaoDaRota
      : secaoDaQuery || (retornoCobranca ? 'cobranca' : resultadoGoogle ? 'seguranca' : secaoDaRota);
    const secaoNormalizada = this.normalizarSecao(secaoSolicitada);
    if (secaoNormalizada
      && (secaoNormalizada !== 'correspondencias' || this.regraAtiva('openfinance.visivel'))
      && (secaoNormalizada !== 'conexoes' || this.regraAtiva('openfinance.visivel'))) {
      this.secao = secaoNormalizada;
    }
    if (retornoCobranca === 'confirmando') this.avisoRetornoCobranca = 'Voltamos do pagamento. Estamos aguardando a confirmação do Asaas; não pague novamente agora.';
    else if (retornoCobranca === 'cancelado') this.avisoRetornoCobranca = 'Você voltou sem concluir o pagamento. Nenhuma assinatura foi confirmada.';
    else if (retornoCobranca === 'expirado') this.avisoRetornoCobranca = 'O link de pagamento expirou. Consulte a situação abaixo antes de iniciar outra tentativa.';
    if (resultadoGoogle === 'pendente') this.carregarGooglePendente();
    else if (resultadoGoogle === 'conectado') this.sucessoVinculoGoogle = 'Google conectado à sua conta YourMoney.';
    else if (resultadoGoogle === 'conflito') this.erroVinculoGoogle = 'Esta conta Google já está conectada a outra conta. Nenhum vínculo foi alterado.';
    else if (resultadoGoogle === 'email-diferente') this.erroVinculoGoogle = 'Escolha o Google que usa o mesmo e-mail verificado da sua conta YourMoney.';
    else if (resultadoGoogle === 'cancelado') this.sucessoVinculoGoogle = 'Conexão cancelada. Sua conta não foi alterada.';
    else if (resultadoGoogle === 'erro') this.erroVinculoGoogle = 'Não foi possível conectar o Google. Sua conta e seus dados continuam inalterados. Tente novamente.';
    this.carregarDadosPerfil();
    this.carregarStatusVinculoGoogle();
    if (this.secao === 'objetivos') this.carregarObjetivos();
    if (this.secao === 'cobranca') this.carregarCobranca();
    this.carregarCategorias();
    this.carregarContas();
    this.carregarInstituicoesBancarias();
    this.carregarRegras();
  }

  regraAtiva(codigo: string): boolean {
    return this.regraNegocioService.estaAtiva(codigo);
  }

  selecionarSecao(secao: SecaoConfiguracao): void {
    if (this.secao === secao) return;
    this.secao = secao;
    this.limparMensagens();
    if (this.router) {
      const caminho = caminhosConfiguracao[secao];
      void this.router.navigate(caminho ? ['/configuracao', caminho] : ['/configuracao']);
      return;
    }
    this.carregarDadosSecao(secao);
  }

  private carregarDadosSecao(secao: SecaoConfiguracao): void {
    if (secao === 'regras') this.carregarRegras();
    if (secao === 'seguranca') this.carregarStatusVinculoGoogle();
    if (secao === 'objetivos') this.carregarObjetivos();
    if (secao === 'cobranca') this.carregarCobranca();
    if (secao === 'correspondencias' && !this.carregandoCategorias) this.carregarCorrespondenciasPluggy();
  }

  private normalizarSecao(secao: string | null | undefined): SecaoConfiguracao | null {
    if (secao === 'categoria') return 'categorias';
    if (secao === 'plano-e-cobranca') return 'cobranca';
    return secao && Object.prototype.hasOwnProperty.call(caminhosConfiguracao, secao) ? secao as SecaoConfiguracao : null;
  }

  selecionarTamanhoTexto(value: TextSizePreference): void {
    this.textSizePreference.setSize(value);
  }

  rotuloTamanhoTextoAtual(): string {
    return this.opcoesTamanhoTexto.find(option => option.value === this.textSizePreference.currentSize())?.label ?? 'Padrão';
  }

  private carregarDadosPerfil(): void {
    try {
      this.perfilNome = localStorage.getItem('username')?.trim() ?? '';
      this.perfilEmail = localStorage.getItem('user_email')?.trim() ?? '';
    } catch {
      this.perfilNome = '';
      this.perfilEmail = '';
    }
  }

  carregarObjetivos(): void {
    this.carregandoObjetivos = true;
    this.erroObjetivos = '';
    this.authService.getOnboardingGoals().subscribe({
      next: response => { this.objetivosIniciais = response.objetivosIniciais; this.carregandoObjetivos = false; },
      error: () => { this.carregandoObjetivos = false; this.erroObjetivos = 'Não foi possível carregar seus objetivos. Tente novamente.'; },
    });
  }

  alternarObjetivo(value: OnboardingGoal): void {
    this.objetivosIniciais = this.objetivosIniciais.includes(value)
      ? this.objetivosIniciais.filter(item => item !== value)
      : [...this.objetivosIniciais, value];
    this.sucessoObjetivos = '';
  }

  salvarObjetivos(): void {
    if (this.salvandoObjetivos) return;
    this.salvandoObjetivos = true;
    this.erroObjetivos = '';
    this.sucessoObjetivos = '';
    this.authService.updateOnboardingGoals(this.objetivosIniciais).subscribe({
      next: response => { this.objetivosIniciais = response.objetivosIniciais; this.salvandoObjetivos = false; this.sucessoObjetivos = 'Objetivos salvos.'; },
      error: () => { this.salvandoObjetivos = false; this.erroObjetivos = 'Não foi possível salvar seus objetivos. Tente novamente.'; },
    });
  }

  limparObjetivos(): void { this.objetivosIniciais = []; this.salvarObjetivos(); }

  carregarCobranca(): void {
    this.carregandoCobranca = true;
    this.erroCobranca = '';
    this.cobrancaService.obterResumo().subscribe({
      next: resumo => { this.cobranca = resumo; this.carregandoCobranca = false; },
      error: () => {
        this.carregandoCobranca = false;
        this.erroCobranca = 'Não foi possível consultar a cobrança agora. Tente novamente.';
      },
    });
  }

  iniciarCheckout(): void {
    if (this.iniciandoCheckout) return;
    this.iniciandoCheckout = true;
    this.erroCobranca = '';
    this.cobrancaService.iniciarCheckout().subscribe({
      next: response => {
        if (!this.checkoutAsaasSeguro(response.checkoutUrl)) {
          this.iniciandoCheckout = false;
          this.erroCobranca = 'O endereço de pagamento não pôde ser validado. Nenhum dado foi enviado. Tente novamente mais tarde.';
          return;
        }
        window.location.assign(response.checkoutUrl);
      },
      error: (error: HttpErrorResponse) => {
        this.iniciandoCheckout = false;
        const mensagem = error.status === 409
          ? 'Já existe uma tentativa em andamento. Aguarde a confirmação antes de iniciar outra.'
          : error.status === 503
            ? 'A contratação ainda não está disponível. Tente novamente mais tarde.'
            : 'Não foi possível abrir o pagamento. Tente novamente mais tarde.';
        this.cobrancaService.obterResumo().subscribe({
          next: resumo => { this.cobranca = resumo; this.erroCobranca = mensagem; },
          error: () => { this.erroCobranca = mensagem; },
        });
      },
    });
  }

  async solicitarCancelamento(): Promise<void> {
    if (this.solicitandoCancelamento || !this.cobranca?.assinatura?.podeCancelar) return;
    const confirmar = await this.feedback.confirm({
      kind: 'confirmation',
      title: 'Encerrar assinatura?',
      message: 'O Asaas encerrará a assinatura e removerá cobranças pendentes ou vencidas. Pagamentos já confirmados não serão estornados. Seu acesso ao YourMoney não muda por causa deste pedido.',
      confirmLabel: 'Encerrar assinatura',
      cancelLabel: 'Manter assinatura',
      destructive: true,
    });
    if (!confirmar) return;
    this.solicitandoCancelamento = true;
    this.erroCobranca = '';
    this.cobrancaService.cancelar().subscribe({
      next: () => {
        this.solicitandoCancelamento = false;
        this.avisoRetornoCobranca = 'Recebemos o pedido. A assinatura e as cobranças pendentes serão atualizadas quando o Asaas confirmar.';
        this.carregarCobranca();
      },
      error: () => {
        this.solicitandoCancelamento = false;
        this.erroCobranca = 'Não foi possível confirmar o cancelamento. A renovação ainda pode estar ativa. Tente novamente ou fale com o suporte.';
      },
    });
  }

  rotuloStatusCobranca(status: string): string {
    const rotulos: Record<string, string> = {
      criando_checkout: 'Preparando o pagamento',
      aguardando_pagamento: 'Aguardando pagamento',
      aguardando_assinatura: 'Pagamento recebido; ativação em confirmação',
      aguardando_confirmacao: 'Aguardando confirmação',
      ativa: 'Ativa',
      cancelamento_pendente: 'Encerramento em confirmação',
      cancelada: 'Assinatura encerrada',
      checkout_cancelado: 'Pagamento cancelado',
      checkout_expirado: 'Link de pagamento expirado',
      expirada: 'Expirada',
      falha_confirmada: 'Não foi possível iniciar o pagamento',
      criacao_inconclusiva: 'Estamos verificando o início do pagamento',
    };
    return rotulos[status] ?? 'Em confirmação';
  }

  rotuloPagamentoCobranca(status: string): string {
    const rotulos: Record<string, string> = {
      nao_iniciado: 'Nenhuma cobrança iniciada',
      aguardando_pagamento: 'Aguardando pagamento',
      em_analise: 'Pagamento em análise',
      pago: 'Pagamento confirmado',
      em_atraso: 'Pagamento em atraso',
      recusado: 'Pagamento não aprovado',
      estornado: 'Pagamento estornado',
      estorno_parcial: 'Estorno parcial',
      em_contestacao: 'Pagamento em contestação',
      removido: 'Cobrança removida',
    };
    return rotulos[status] ?? 'Aguardando confirmação';
  }

  checkoutAsaasSeguro(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password
        && ['asaas.com', 'www.asaas.com', 'sandbox.asaas.com'].includes(url.hostname);
    } catch {
      return false;
    }
  }

  carregarStatusVinculoGoogle(): void {
    this.carregandoVinculoGoogle = true;
    this.authService.getExternalAccountLinkStatus().subscribe({
      next: status => {
        this.googleLinkStatus = status;
        this.carregandoVinculoGoogle = false;
      },
      error: () => {
        this.googleLinkStatus = null;
        this.carregandoVinculoGoogle = false;
        this.erroVinculoGoogle ||= 'Não foi possível consultar os métodos de acesso. Atualize a página e tente novamente.';
      },
    });
  }

  carregarGooglePendente(): void {
    this.secao = 'seguranca';
    this.authService.getPendingGoogleLink().subscribe({
      next: pending => this.googleLinkPendente = pending,
      error: (error: HttpErrorResponse) => {
        this.googleLinkPendente = null;
        this.erroVinculoGoogle = error.status === 410
          ? 'A confirmação expirou ou não está mais disponível. Inicie novamente a conexão com Google.'
          : error.status === 401
            ? 'Sua sessão expirou. Entre novamente e inicie a conexão do Google.'
            : 'Não foi possível recuperar a confirmação. Atualize a página e tente novamente.';
        this.limparResultadoPendenteGoogle();
      },
    });
  }

  iniciarVinculoGoogle(): void {
    if (this.vinculandoGoogle) return;
    if (!this.senhaAtualGoogle) {
      this.erroVinculoGoogle = 'Digite a senha atual da sua conta YourMoney para continuar.';
      return;
    }
    this.erroVinculoGoogle = '';
    this.sucessoVinculoGoogle = '';
    this.vinculandoGoogle = true;
    this.authService.prepareGoogleLink(this.senhaAtualGoogle).subscribe({
      next: result => {
        try {
          this.authService.startGoogleLink(result.continuationPath);
        } catch {
          this.vinculandoGoogle = false;
          this.erroVinculoGoogle = 'Não foi possível iniciar a conexão com Google. Tente novamente.';
        }
      },
      error: error => {
        this.vinculandoGoogle = false;
        this.erroVinculoGoogle = this.mensagemFalhaVinculo(error);
      },
    });
  }

  confirmarVinculoGoogle(): void {
    if (!this.googleLinkPendente || this.vinculandoGoogle) return;
    this.vinculandoGoogle = true;
    this.erroVinculoGoogle = '';
    this.authService.confirmGoogleLink().subscribe({
      next: status => {
        this.googleLinkStatus = status;
        this.googleLinkPendente = null;
        this.senhaAtualGoogle = '';
        this.vinculandoGoogle = false;
        this.sucessoVinculoGoogle = 'Google conectado à sua conta YourMoney. Seu acesso por e-mail e senha continua ativo.';
        this.limparResultadoPendenteGoogle();
      },
      error: error => {
        this.vinculandoGoogle = false;
        this.erroVinculoGoogle = this.mensagemFalhaVinculo(error);
        this.carregarStatusVinculoGoogle();
      },
    });
  }

  cancelarVinculoGoogle(): void {
    if (this.vinculandoGoogle) return;
    this.vinculandoGoogle = true;
    this.authService.cancelGoogleLink().subscribe({
      next: () => {
        this.googleLinkPendente = null;
        this.vinculandoGoogle = false;
        this.sucessoVinculoGoogle = 'Conexão cancelada. Sua conta não foi alterada.';
        this.limparResultadoPendenteGoogle();
      },
      error: () => {
        this.googleLinkPendente = null;
        this.vinculandoGoogle = false;
        this.erroVinculoGoogle = 'A confirmação foi cancelada nesta tela. Se a tentativa ainda estiver ativa, ela expirará em poucos minutos.';
      },
    });
  }

  private mensagemFalhaVinculo(error: HttpErrorResponse): string {
    const message = error.error?.mensagem || error.error?.message;
    if (typeof message === 'string' && message.trim()) return message;
    if (error.status === 401) return 'Sua sessão expirou. Entre novamente e inicie a conexão do Google.';
    if (error.status === 409) return 'Esta conta Google já está conectada a outra conta ou o método já está conectado aqui.';
    if (error.status === 422) return 'O Google precisa usar o mesmo e-mail verificado da sua conta YourMoney.';
    if (error.status === 503) return 'A conexão com Google não está disponível no momento.';
    if (error.status === 410) return 'A confirmação expirou ou não está mais disponível. Inicie novamente a conexão com Google.';
    return 'Não foi possível concluir a conexão. Sua conta e seus dados permanecem inalterados.';
  }

  private limparResultadoPendenteGoogle(): void {
    if (!this.router || !this.route) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { google: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  carregarRegras(forcar = false): void {
    this.carregandoRegras = true;
    this.erroRegras = '';
    this.regraNegocioService.carregar(forcar).subscribe({
      next: regras => {
        this.regras = regras;
        this.carregandoRegras = false;
      },
      error: () => {
        this.erroRegras = 'Não foi possível carregar as regras. Tente novamente.';
        this.carregandoRegras = false;
      },
    });
  }

  get regrasFiltradas(): RegraNegocio[] {
    const termo = this.normalizarBusca(this.buscaRegras);
    if (!termo) return this.regras;
    return this.regras.filter(regra =>
      this.normalizarBusca(`${regra.nome} ${regra.descricao} ${regra.grupo}`).includes(termo));
  }

  get gruposRegras(): { nome: string; regras: RegraNegocio[] }[] {
    const grupos = new Map<string, RegraNegocio[]>();
    for (const regra of this.regrasFiltradas) {
      const grupo = grupos.get(regra.grupo) ?? [];
      grupo.push(regra);
      grupos.set(regra.grupo, grupo);
    }
    return Array.from(grupos, ([nome, regras]) => ({ nome, regras }));
  }

  dependenciaDescricao(regra: RegraNegocio): string {
    const pendentes = regra.dependencias.filter(codigo =>
      !this.regras.find(item => item.codigo === codigo)?.efetiva);
    return pendentes.map(codigo => this.regras.find(item => item.codigo === codigo)?.nome ?? codigo).join(', ');
  }

  alterarRegra(regra: RegraNegocio, ativa: boolean): void {
    if (this.salvandoRegraCodigo) return;
    const anterior = regra.ativa;
    regra.ativa = ativa;
    this.salvandoRegraCodigo = regra.codigo;
    this.erroRegras = '';
    this.regraNegocioService.atualizar(regra.codigo, ativa).subscribe({
      next: atualizada => {
        regra.ativa = atualizada.ativa;
        regra.efetiva = atualizada.efetiva;
        this.regras = [...(this.regraNegocioService.regras() ?? this.regras)];
        this.salvandoRegraCodigo = '';
      },
      error: () => {
        regra.ativa = anterior;
        this.regras = [...(this.regraNegocioService.regras() ?? this.regras)];
        this.erroRegras = `Não foi possível salvar “${regra.nome}”. Tente novamente.`;
        this.salvandoRegraCodigo = '';
      },
    });
  }

  private normalizarBusca(valor: string): string {
    return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  }

  carregarCategorias(): void {
    const revision = ++this.categoriaRevision;
    this.carregandoCategorias = true;
    this.mensagemErro = '';
    const provisionarCategorias = this.categoriaService.aplicarCategoriasOpenFinance?.() ?? of([] as Categoria[]);
    provisionarCategorias.pipe(
      switchMap(() => this.categoriaService.listarCategorias()),
    ).subscribe({
      next: categorias => {
        if (revision !== this.categoriaRevision) return;
        this.categorias = categorias;
        this.categoriasEspecificas = this.obterCategoriasEspecificas(categorias);
        this.categoriasReceita = categorias.filter(categoria => categoria.tipoMovimentacao === 'Receita' && !categoria.categoriaPaiId)
          .sort((a, b) => a.descricao.localeCompare(b.descricao));
        this.carregandoCategorias = false;
        if (this.secao === 'correspondencias') this.carregarCorrespondenciasPluggy();
      },
      error: () => {
        if (revision !== this.categoriaRevision) return;
        this.mensagemErro = 'Não foi possível carregar as categorias.';
        this.carregandoCategorias = false;
      },
    });
  }

  carregarCorrespondenciasPluggy(forcar = false): void {
    if (!this.openFinanceService || this.carregandoCorrespondencias
      || (this.correspondenciasCarregadas && !forcar)) return;
    this.carregandoCorrespondencias = true;
    this.erroCorrespondencias = '';
    this.openFinanceService.listarCategoriasPluggy().pipe(
      switchMap(categorias => {
        const elegiveis = categorias.filter(categoria => this.eCategoriaPluggyDeDespesa(categoria));
        return this.openFinanceService!.aplicarCorrespondenciasCategoriasPadrao(elegiveis).pipe(
          map(correspondencias => ({ categorias: elegiveis, correspondencias })),
        );
      }),
    ).subscribe({
      next: resultado => {
        this.categoriasPluggy = resultado.categorias;
        this.correspondenciasPluggy = resultado.correspondencias;
        this.destinoCategoriaPorOrigem = Object.fromEntries(
          this.correspondenciasPluggy
            .filter(item => item.idCategoria)
            .map(item => [item.providerCategoryId, item.idCategoria!]),
        );
        this.correspondenciasCarregadas = true;
        this.carregandoCorrespondencias = false;
      },
      error: (error: HttpErrorResponse) => {
        this.carregandoCorrespondencias = false;
        this.erroCorrespondencias = error.status === 503
          ? 'Configure as credenciais Pluggy em Configurações → Conexões para carregar o catálogo.'
          : error.status === 502
            ? 'A Pluggy não respondeu. Tente carregar o catálogo novamente.'
            : 'Não foi possível carregar as categorias e correspondências Open Finance.';
      },
    });
  }

  get categoriasPluggyVisiveis(): PluggyProviderCategory[] {
    const busca = this.normalizarBusca(this.buscaCategoriaPluggy);
    return this.categoriasPluggy.filter(categoria => {
      if (!busca) return true;
      return this.normalizarBusca(`${this.caminhoCategoriaPluggy(categoria)} ${categoria.descriptionTranslated ?? ''} ${categoria.description}`)
        .includes(busca);
    });
  }

  get categoriasDestinoOpenFinance(): Categoria[] {
    return this.categorias
      .filter(categoria => this.eCategoriaDespesa(categoria))
      .sort((a, b) => this.obterCaminhoCategoria(a).localeCompare(this.obterCaminhoCategoria(b))
        || a.descricao.localeCompare(b.descricao));
  }

  private eCategoriaPluggyDeDespesa(categoria: PluggyProviderCategory): boolean {
    const excludedRoots = new Set(['income', 'investments', 'samepersontransfer', 'transfers']);
    let current: PluggyProviderCategory | undefined = categoria;
    let depth = 0;
    let root: PluggyProviderCategory | undefined;
    while (current && depth++ <= this.categoriasPluggy.length + 1) {
      root = current;
      current = current.parentId ? this.categoriasPluggy.find(item => item.id === current!.parentId) : undefined;
    }
    const nomeRaiz = this.normalizarChaveCategoria(root?.description ?? '');
    if (excludedRoots.has(nomeRaiz)) return false;
    if (nomeRaiz === 'loansandfinancing') {
      return ['latepaymentandoverdraftcosts', 'interestscharged']
        .includes(this.normalizarChaveCategoria(categoria.description));
    }
    return true;
  }

  nomeCategoriaPluggy(categoria: PluggyProviderCategory): string {
    return categoria.descriptionTranslated?.trim() || categoria.description;
  }

  caminhoCategoriaPluggy(categoria: PluggyProviderCategory): string {
    const parts = [this.nomeCategoriaPluggy(categoria)];
    let parentId = categoria.parentId;
    let depth = 0;
    while (parentId && depth++ < 4) {
      const parent = this.categoriasPluggy.find(item => item.id === parentId);
      if (!parent) break;
      parts.unshift(this.nomeCategoriaPluggy(parent));
      parentId = parent.parentId;
    }
    return parts.join(' › ');
  }

  correspondenciaCategoria(providerCategoryId: string): PluggyExpenseCategoryMapping | undefined {
    return this.correspondenciasPluggy.find(item => item.providerCategoryId === providerCategoryId);
  }

  destinoDescricao(providerCategoryId: string): string {
    const targetId = this.correspondenciaCategoria(providerCategoryId)?.idCategoria;
    return this.categorias.find(categoria => categoria.id === targetId)?.descricao ?? '';
  }

  destinoCategoriaId(origem: PluggyProviderCategory): string {
    if (Object.prototype.hasOwnProperty.call(this.destinoCategoriaPorOrigem, origem.id))
      return this.destinoCategoriaPorOrigem[origem.id] ?? '';
    const mapped = this.correspondenciaCategoria(origem.id)?.idCategoria;
    return mapped || this.sugerirDestinoCategoria(origem)?.id || '';
  }

  destinoCategoriaSugerida(origem: PluggyProviderCategory): Categoria | undefined {
    const mapping = this.correspondenciaCategoria(origem.id);
    if (mapping?.requiresConfirmation || mapping?.idCategoria) return undefined;
    return this.sugerirDestinoCategoria(origem);
  }

  private sugerirDestinoCategoria(origem: PluggyProviderCategory): Categoria | undefined {
    const provider = this.normalizarChaveCategoria(origem.description);
    const groups: { providers: string[]; targets: string[] }[] = [
      { providers: ['grocery', 'groceries', 'supermarket', 'supermarkets'], targets: ['mercado'] },
      { providers: ['pharmacy', 'pharmacies', 'drugstore'], targets: ['farmacia'] },
      { providers: ['dentist'], targets: ['dentista'] },
      { providers: ['optometry'], targets: ['otica', 'optica'] },
      { providers: ['hospitalclinicsandlabs'], targets: ['consultaseexames'] },
      { providers: ['clothing', 'clothes', 'apparel'], targets: ['vestuario', 'roupa', 'roupas'] },
      { providers: ['electronics'], targets: ['eletronicos'] },
      { providers: ['petsuppliesandvet'], targets: ['pet', 'animais'] },
      { providers: ['bookstore'], targets: ['livraria', 'livros'] },
      { providers: ['taxiandridehailing', 'taxi', 'ridehailing'], targets: ['transporteporaplicativo'] },
      { providers: ['publictransportation'], targets: ['transportepublico'] },
      { providers: ['gasstations', 'gasstation'], targets: ['combustivel'] },
      { providers: ['parking'], targets: ['estacionamento'] },
      { providers: ['vehiclemaintenance'], targets: ['manutencaoveicular'] },
      { providers: ['rent'], targets: ['aluguel'] },
      { providers: ['water'], targets: ['agua'] },
      { providers: ['electricity'], targets: ['energiaeletrica', 'luz'] },
      { providers: ['internet'], targets: ['internet'] },
      { providers: ['mobile'], targets: ['telefonia'] },
      { providers: ['tv'], targets: ['tv'] },
      { providers: ['onlinecourses'], targets: ['cursos'] },
      { providers: ['university', 'school', 'kindergarten'], targets: ['escolafaculdade', 'escola', 'faculdade'] },
      { providers: ['gymsandfitnesscenters'], targets: ['academia'] },
      { providers: ['eatingout'], targets: ['restaurante'] },
      { providers: ['cinematheaterandconcerts'], targets: ['cinemaeshows'] },
      { providers: ['airportandairlines', 'accommodation', 'bustickets'], targets: ['viagens'] },
      { providers: ['gaming'], targets: ['jogos'] },
      { providers: ['videostreaming', 'musicstreaming'], targets: ['streaming'] },
      { providers: ['accountfees', 'wiretransferfeesandatmfees'], targets: ['tarifasbancarias'] },
      { providers: ['creditcardfees'], targets: ['tarifasdecartao'] },
      { providers: ['latepaymentandoverdraftcosts', 'interestscharged'], targets: ['jurosmultas'] },
      { providers: ['taxonfinancialoperations'], targets: ['iof'] },
    ];
    const group = groups.find(item => item.providers.includes(provider));
    if (!group) return undefined;
    const matches = this.categoriasDestinoOpenFinance.filter(category =>
      group.targets.includes(this.normalizarChaveCategoria(category.descricao)));
    return matches.length === 1 ? matches[0] : undefined;
  }

  categoriaPrecisaConfirmacao(categoria: PluggyProviderCategory): boolean {
    const mapping = this.correspondenciaCategoria(categoria.id);
    return mapping?.requiresConfirmation === true
      || (!mapping && this.normalizarChaveCategoria(categoria.description) === 'fooddelivery');
  }

  private normalizarChaveCategoria(value: string): string {
    return this.normalizarBusca(value).replace(/[^a-z0-9]/g, '');
  }

  associarCategoriaArrastada(
    event: CdkDragDrop<string, any, any>,
    destino: Categoria,
  ): void {
    const origem = event.item.data as PluggyProviderCategory | undefined;
    if (origem) this.salvarCorrespondenciaPluggy(origem, destino.id, false);
  }

  salvarDestinoSelecionado(origem: PluggyProviderCategory): void {
    const targetId = this.destinoCategoriaId(origem);
    if (targetId) this.salvarCorrespondenciaPluggy(origem, targetId, false);
  }

  exigirConfirmacaoManual(origem: PluggyProviderCategory): void {
    this.salvarCorrespondenciaPluggy(origem, null, true);
  }

  private salvarCorrespondenciaPluggy(
    origem: PluggyProviderCategory,
    idCategoria: string | null,
    requiresConfirmation: boolean,
  ): void {
    if (!this.openFinanceService || this.salvandoCorrespondencia) return;
    this.salvandoCorrespondencia = origem.id;
    this.erroCorrespondencias = '';
    this.sucessoCorrespondencias = '';
    const mapping: PluggyExpenseCategoryMapping = {
      providerCategoryId: origem.id,
      providerDescription: origem.descriptionTranslated?.trim() || origem.description,
      idCategoria,
      requiresConfirmation,
    };
    this.openFinanceService.salvarCorrespondenciaCategoria(mapping).subscribe({
      next: saved => {
        this.correspondenciasPluggy = [
          ...this.correspondenciasPluggy.filter(item => item.providerCategoryId !== saved.providerCategoryId),
          saved,
        ];
        if (saved.idCategoria) this.destinoCategoriaPorOrigem[saved.providerCategoryId] = saved.idCategoria;
        else delete this.destinoCategoriaPorOrigem[saved.providerCategoryId];
        this.sucessoCorrespondencias = saved.requiresConfirmation
          ? `“${this.nomeCategoriaPluggy(origem)}” pedirá confirmação em cada despesa.`
          : `“${this.nomeCategoriaPluggy(origem)}” foi associada a “${this.categorias.find(item => item.id === saved.idCategoria)?.descricao ?? 'categoria'}”.`;
        this.salvandoCorrespondencia = '';
      },
      error: (error: HttpErrorResponse) => {
        this.erroCorrespondencias = error.error?.message || 'Não foi possível salvar esta correspondência.';
        this.salvandoCorrespondencia = '';
      },
    });
  }

  removerCorrespondencia(origem: PluggyProviderCategory): void {
    if (!this.openFinanceService || this.salvandoCorrespondencia) return;
    this.salvandoCorrespondencia = origem.id;
    this.openFinanceService.removerCorrespondenciaCategoria(origem.id).subscribe({
      next: () => {
        this.correspondenciasPluggy = this.correspondenciasPluggy.filter(item => item.providerCategoryId !== origem.id);
        delete this.destinoCategoriaPorOrigem[origem.id];
        this.salvandoCorrespondencia = '';
        this.sucessoCorrespondencias = `A correspondência de “${this.nomeCategoriaPluggy(origem)}” foi removida.`;
      },
      error: () => {
        this.salvandoCorrespondencia = '';
        this.erroCorrespondencias = 'Não foi possível remover a correspondência.';
      },
    });
  }

  carregarContas(): void {
    const revision = ++this.contaRevision;
    this.carregandoContas = true;
    this.contaService.listarContas().subscribe({
      next: contas => {
        if (revision !== this.contaRevision) return;
        this.contas = contas;
        this.carregandoContas = false;
      },
      error: () => {
        if (revision !== this.contaRevision) return;
        this.mensagemErro = 'Não foi possível carregar as contas.';
        this.carregandoContas = false;
      },
    });
  }

  carregarInstituicoesBancarias(): void {
    // Mantém compatibilidade com stubs e integrações antigas que ainda não oferecem o catálogo.
    if (typeof this.contaService.listarInstituicoesBancarias !== 'function') return;
    this.contaService.listarInstituicoesBancarias().subscribe({
      next: instituicoes => this.instituicoesBancarias = instituicoes,
      error: () => this.instituicoesBancarias = [],
    });
  }

  abrirModalCategoria(): void {
    if (this.salvandoCategoria) return;
    this.erroCategoriaModal = '';
    this.categoriaEmEdicao = null;
    this.mostrarModalCategoria = true;
  }

  editarCategoria(categoria: Categoria): void {
    this.erroCategoriaModal = '';
    this.categoriaEmEdicao = { ...categoria };
    this.mostrarModalCategoria = true;
  }

  fecharModalCategoria(): void {
    if (this.salvandoCategoria) return;
    this.mostrarModalCategoria = false;
    this.categoriaEmEdicao = null;
    this.erroCategoriaModal = '';
  }

  salvarCategoria(evento: { id?: string; payload: CategoriaPayload }): void {
    if (this.salvandoCategoria) return;
    this.limparMensagens();
    this.erroCategoriaModal = '';
    this.salvandoCategoria = true;
    const requisicao = evento.id
      ? this.categoriaService.atualizarCategoria(evento.id, evento.payload)
      : this.categoriaService.criarCategoria(evento.payload);
    requisicao.subscribe({
      next: () => {
        this.salvandoCategoria = false;
        this.mensagemSucesso = evento.id ? 'Categoria atualizada.' : 'Categoria cadastrada.';
        this.mostrarModalCategoria = false;
        this.categoriaEmEdicao = null;
        this.carregarCategorias();
      },
      error: () => {
        this.salvandoCategoria = false;
        this.erroCategoriaModal = 'Não foi possível salvar. Confira se já existe uma categoria com esse nome e tente novamente.';
      },
    });
  }

  async removerCategoria(categoria: Categoria): Promise<void> {
    const confirmar = await this.feedback.confirm({
      kind: 'confirmation', title: 'Remover categoria?',
      message: 'A categoria “' + categoria.descricao + '” deixará de aparecer nas seleções.',
      confirmLabel: 'Remover categoria', destructive: true,
    });
    if (!confirmar) return;
    this.limparMensagens();
    this.categoriaService.removerCategoria(categoria.id).subscribe({
      next: () => { this.mensagemSucesso = 'Categoria removida.'; this.carregarCategorias(); },
      error: () => this.mensagemErro = 'Não foi possível remover a categoria.',
    });
  }

  editarConta(conta: ContaFinanceira): void {
    this.contaEditando = conta;
    this.contaDescricao = conta.descricao;
  }

  cancelarConta(): void {
    this.contaEditando = null;
    this.contaDescricao = '';
  }

  salvarConta(): void {
    const descricao = this.contaDescricao.trim();
    if (!descricao || this.salvandoConta) return;
    this.limparMensagens();
    this.salvandoConta = true;
    const requisicao = this.contaEditando
      ? this.contaService.atualizarConta(this.contaEditando.id, { descricao })
      : this.contaService.criarConta({ descricao });
    requisicao.subscribe({
      next: () => {
        this.mensagemSucesso = this.contaEditando ? 'Conta atualizada.' : 'Conta criada.';
        this.salvandoConta = false;
        this.cancelarConta();
        this.carregarContas();
      },
      error: () => {
        this.salvandoConta = false;
        this.mensagemErro = 'Não foi possível salvar a conta.';
      },
    });
  }

  async removerConta(conta: ContaFinanceira): Promise<void> {
    const confirmar = await this.feedback.confirm({
      kind: 'confirmation', title: 'Remover conta?',
      message: 'A conta “' + conta.descricao + '” será removida se não possuir movimentações vinculadas.',
      confirmLabel: 'Remover conta', destructive: true,
    });
    if (!confirmar) return;
    this.limparMensagens();
    this.contaService.removerConta(conta.id).subscribe({
      next: () => { this.mensagemSucesso = 'Conta removida.'; this.carregarContas(); },
      error: (error: HttpErrorResponse) => {
        this.mensagemErro = error.status === 409
          ? 'Esta conta está em uso. Mova ou preserve os lançamentos vinculados antes de removê-la.'
          : 'Não foi possível remover a conta.';
      },
    });
  }

  obterCaminhoCategoria(categoria: Categoria): string {
    const natureza = this.categorias.find(c => c.id === categoria.categoriaPaiId);
    const tipo = this.categorias.find(c => c.id === natureza?.categoriaPaiId);
    return [tipo?.descricao, natureza?.descricao].filter(Boolean).join(' / ');
  }

  get categoriasEspecificasVisiveis(): Categoria[] {
    return this.filtrarCategoriasConfiguracao(this.categoriasEspecificas, 'despesa');
  }

  get categoriasReceitaVisiveis(): Categoria[] {
    return this.filtrarCategoriasConfiguracao(this.categoriasReceita, 'receita');
  }

  get temBuscaCategorias(): boolean { return !!this.buscaCategorias.trim(); }

  private filtrarCategoriasConfiguracao(categorias: Categoria[], tipo: string): Categoria[] {
    const termo = this.normalizarBusca(this.buscaCategorias);
    if (!termo) return categorias;
    return categorias.filter(categoria => this.normalizarBusca(
      `${categoria.descricao} ${this.obterCaminhoCategoria(categoria)} ${tipo}`
    ).includes(termo));
  }

  classeIconeCategoria(icone?: Categoria['icone']): string {
    const classes: Record<NonNullable<Categoria['icone']>, string> = {
      casa: 'bi-house-door',
      saude: 'bi-heart-pulse',
      alimentacao: 'bi-basket2',
      transporte: 'bi-car-front',
      outros: 'bi-stars',
    };
    return classes[icone ?? 'outros'];
  }

  private limparMensagens(): void {
    this.mensagemErro = '';
    this.mensagemSucesso = '';
  }

  private obterCategoriasEspecificas(categorias: Categoria[]): Categoria[] {
    return categorias.filter(categoria => {
      const natureza = categorias.find(c => c.id === categoria.categoriaPaiId);
      const tipo = categorias.find(c => c.id === natureza?.categoriaPaiId);
      return this.eCategoriaDespesa(categoria) && !!natureza && !!tipo && !tipo.categoriaPaiId;
    }).sort((a, b) => a.descricao.localeCompare(b.descricao));
  }

  private eCategoriaDespesa(categoria: Categoria): boolean {
    return categoria.tipoMovimentacao !== 'Receita';
  }
}
