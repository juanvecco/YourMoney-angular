import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { DashboardPageComponent } from './dashboard-page';
import { ReceitaService } from '../../../services/receita';
import { DespesaService } from '../../../services/despesa';
import { InvestimentoService } from '../../../services/investimento';
import { AuthService } from '../../../services/auth.service';
import { MovimentacaoService } from '../../../services/movimentacao';
import { OpenFinanceService } from '../../../services/openfinance';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let component: DashboardPageComponent;
  let receitaService: jasmine.SpyObj<ReceitaService>;
  let despesaService: jasmine.SpyObj<DespesaService>;
  let investimentoService: jasmine.SpyObj<InvestimentoService>;
  let authService: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  let movimentacaoService: jasmine.SpyObj<MovimentacaoService>;
  let openFinanceService: jasmine.SpyObj<OpenFinanceService>;
  let funnel: jasmine.SpyObj<FunnelTelemetryService>;

  beforeEach(async () => {
    localStorage.setItem('user_email', 'dashboard-test@example.com');
    localStorage.removeItem('yourmoney.guia.inicial:dashboard-test@example.com');
    sessionStorage.removeItem('yourmoney.openfinance.invite.dismissed:dashboard-test@example.com');
    sessionStorage.removeItem('ym_signup_current_session');
    sessionStorage.removeItem('ym_return_visit_sent');
    receitaService = jasmine.createSpyObj<ReceitaService>('ReceitaService', ['obterPorReferencia']);
    despesaService = jasmine.createSpyObj<DespesaService>('DespesaService', ['obterPorReferencia', 'listarCategorias']);
    investimentoService = jasmine.createSpyObj<InvestimentoService>('InvestimentoService', ['obterPorReferencia']);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate', 'createUrlTree', 'serializeUrl'], { events: of() });
    router.createUrlTree.and.returnValue({} as ReturnType<Router['createUrlTree']>);
    router.serializeUrl.and.returnValue('/');
    movimentacaoService = jasmine.createSpyObj<MovimentacaoService>('MovimentacaoService', ['consultar']);
    openFinanceService = jasmine.createSpyObj<OpenFinanceService>('OpenFinanceService', ['obterStatusConexao']);
    funnel = jasmine.createSpyObj<FunnelTelemetryService>('FunnelTelemetryService', ['track']);
    openFinanceService.obterStatusConexao.and.returnValue(of({ hasConnections: true }));
    movimentacaoService.consultar.and.returnValue(of({
      itens: [], pagina: 1, tamanhoPagina: 10, totalItens: 0, totalPaginas: 0,
      totais: { receitas: 0, despesas: 0, investimentos: 0, saldo: 0 },
    }));

    receitaService.obterPorReferencia.and.returnValue(of([]));
    despesaService.obterPorReferencia.and.returnValue(of([]));
    despesaService.listarCategorias.and.returnValue(of([]));
    investimentoService.obterPorReferencia.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: {} },
        { provide: ReceitaService, useValue: receitaService },
        { provide: DespesaService, useValue: despesaService },
        { provide: InvestimentoService, useValue: investimentoService },
        { provide: MovimentacaoService, useValue: movimentacaoService },
        { provide: OpenFinanceService, useValue: openFinanceService },
        { provide: FunnelTelemetryService, useValue: funnel },
        { provide: AuthService, useValue: authService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    localStorage.removeItem('user_email');
    localStorage.removeItem('yourmoney.guia.inicial:dashboard-test@example.com');
    sessionStorage.removeItem('yourmoney.openfinance.invite.dismissed:dashboard-test@example.com');
    sessionStorage.removeItem('ym_signup_current_session');
    sessionStorage.removeItem('ym_return_visit_sent');
  });

  it('opens the optional bank invitation only when requested', () => {
    openFinanceService.obterStatusConexao.and.returnValue(of({ hasConnections: false }));
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('.ym-open-finance-dialog') as HTMLDialogElement;
    expect(dialog.open).toBeFalse();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.ym-start-guide__optional button')?.click();
    expect(dialog.open).toBeTrue();
    expect(dialog.textContent).toContain('Suas contas, em uma só visão');
    const signup = dialog.querySelector<HTMLAnchorElement>('a[href="https://meu.pluggy.ai/"]');
    expect(signup?.target).toBe('_blank');
    expect(signup?.rel).toContain('noopener');
    expect(router.navigate).not.toHaveBeenCalledWith(['/openfinance']);
  });

  it('cycles through benefits and remembers dismissal for the current user session', () => {
    openFinanceService.obterStatusConexao.and.returnValue(of({ hasConnections: false }));
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('.ym-open-finance-dialog') as HTMLDialogElement;
    component.abrirConviteOpenFinance();
    const secondSlide = dialog.querySelector<HTMLButtonElement>('[aria-label="Mostrar benefício 2"]');
    secondSlide?.click();
    fixture.detectChanges();
    expect(dialog.textContent).toContain('Movimentos organizados');

    dialog.querySelector<HTMLButtonElement>('.ym-open-finance-dialog-later')?.click();
    expect(dialog.open).toBeFalse();
    expect(sessionStorage.getItem('yourmoney.openfinance.invite.dismissed:dashboard-test@example.com')).toBe('1');
    component.ngOnInit();
    expect(dialog.open).toBeFalse();
  });

  it('hides the invitation when a bank is already connected', () => {
    fixture.detectChanges();
    component.abrirConviteOpenFinance();
    expect((fixture.nativeElement.querySelector('.ym-open-finance-dialog') as HTMLDialogElement).open).toBeFalse();
  });

  it('guides the first account setup and lets the user reopen the guide', () => {
    fixture.detectChanges();
    const nativeElement = fixture.nativeElement as HTMLElement;
    expect(nativeElement.textContent).toContain('Comece em 3 passos');
    expect(nativeElement.textContent).toContain('Adicione uma conta ou cartão manual');
    expect(nativeElement.textContent).toContain('movimentações registradas no YourMoney');
    expect(component.estadoResumo).toBe('emptyPeriod');
    expect(nativeElement.querySelector<HTMLElement>('.ym-dashboard-kpis')?.hidden).toBeTrue();
    expect(funnel.track).toHaveBeenCalledWith('monthly_summary_viewed');
    nativeElement.querySelector<HTMLButtonElement>('.ym-start-guide__steps li button')?.click();
    expect(router.navigate).toHaveBeenCalledWith(['/configuracao'], { queryParams: { secao: 'contas' } });

    nativeElement.querySelector<HTMLButtonElement>('.ym-start-guide__dismiss')?.click();
    fixture.detectChanges();
    expect(localStorage.getItem('yourmoney.guia.inicial:dashboard-test@example.com')).toBe('1');
    nativeElement.querySelector<HTMLButtonElement>('.ym-start-guide__reopen')?.click();
    fixture.detectChanges();
    expect(nativeElement.textContent).toContain('Comece em 3 passos');
  });

  it('hides the invitation when connection status cannot be checked', () => {
    openFinanceService.obterStatusConexao.and.returnValue(throwError(() => new Error('offline')));
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.ym-open-finance-dialog') as HTMLDialogElement).open).toBeFalse();
  });

  it('maps positive monthly totals without adding the positive balance to the chart', () => {
    const resumo = component.criarResumoGrafico(
      [
        {
          id: 'receita-1',
          descricao: 'Salario',
          valor: 5000,
          data: '2026-05-01',
          natureza: 'RendaDisponivel',
          consideraNasMetas: true,
          valorAbatidoEmDespesa: 0
        }
      ],
      [
        {
          id: 'despesa-1',
          descricao: 'Mercado',
          valor: 1200,
          data: '2026-05-02',
          idContaFinanceira: 'conta-1',
          idCategoria: 'categoria-1'
        }
      ],
      [
        {
          id: 'investimento-1',
          nome: 'Tesouro',
          descricao: 'Tesouro direto',
          tipo: 'Renda fixa',
          quantidade: 1,
          precoMedio: 1000,
          valorAtual: 1500,
          dataInvestimento: '2026-05-03T00:00:00',
          dataResgate: '2026-12-03T00:00:00',
          ativo: true
        }
      ],
      new Date(2026, 4, 1)
    );

    expect(resumo.estado).toBe('pronto');
    expect(resumo.periodoReferencia.mes).toBe(5);
    expect(resumo.periodoReferencia.ano).toBe(2026);
    expect(resumo.items.map(item => item.id)).toEqual(['receitas', 'despesas', 'investimentos']);
    expect(resumo.items.find(item => item.id === 'saldo')).toBeUndefined();
    expect(resumo.total).toBe(7700);
  });

  it('keeps a negative balance in the chart', () => {
    const resumo = component.criarResumoGrafico(
      [
        {
          id: 'receita-1',
          descricao: 'Salario',
          valor: 1000,
          data: '2026-05-01',
          natureza: 'RendaDisponivel',
          consideraNasMetas: true,
          valorAbatidoEmDespesa: 0
        }
      ],
      [
        {
          id: 'despesa-1',
          descricao: 'Mercado',
          valor: 1200,
          data: '2026-05-02',
          idContaFinanceira: 'conta-1',
          idCategoria: 'categoria-1'
        }
      ],
      [],
      new Date(2026, 4, 1)
    );

    expect(resumo.items.find(item => item.id === 'saldo')).toEqual(jasmine.objectContaining({
      rotulo: 'Saldo negativo',
      valor: 200
    }));
  });

  it('recalculates chart data when the dashboard month changes', () => {
    component.mesAtual = new Date(2026, 4, 1);
    fixture.detectChanges();

    component.proximoMes();

    expect(receitaService.obterPorReferencia).toHaveBeenCalledWith(6, 2026);
    expect(despesaService.obterPorReferencia).toHaveBeenCalledWith(6, 2026);
    expect(investimentoService.obterPorReferencia).toHaveBeenCalledWith(6, 2026);
  });

  it('returns an empty state when the period has no chartable values', () => {
    const resumo = component.criarResumoGrafico([], [], [], new Date(2026, 4, 1));

    expect(resumo.estado).toBe('vazio');
    expect(resumo.items.length).toBe(0);
    expect(resumo.mensagemEstado).toContain('Nenhum dado financeiro');
  });

  it('shows error state text when a required chart source fails', () => {
    spyOn(console, 'error');
    receitaService.obterPorReferencia.and.returnValue(throwError(() => new Error('falha')));

    fixture.detectChanges();

    expect(component.resumoGrafico.estado).toBe('erro');
    expect(component.resumoGrafico.mensagemEstado).toContain('Nao foi possivel');
  });

  it('expands a nature to show only the expenses included in its total', () => {
    fixture.detectChanges();
    component.estadoResumo = 'loadedWithData';
    component.categorias = [
      { id: 'tipo-essencial', descricao: 'Essencial', tipoTransacao: 1 },
      { id: 'natureza-moradia', descricao: 'Moradia', tipoTransacao: 1, categoriaPaiId: 'tipo-essencial' },
      { id: 'categoria-aluguel', descricao: 'Aluguel', tipoTransacao: 1, categoriaPaiId: 'natureza-moradia' },
      { id: 'categoria-iptu', descricao: 'IPTU', tipoTransacao: 1, categoriaPaiId: 'natureza-moradia' },
      { id: 'tipo-nao-essencial', descricao: 'Não essencial', tipoTransacao: 1 },
      { id: 'natureza-lazer', descricao: 'Lazer', tipoTransacao: 1, categoriaPaiId: 'tipo-nao-essencial' },
      { id: 'categoria-cinema', descricao: 'Cinema', tipoTransacao: 1, categoriaPaiId: 'natureza-lazer' },
    ];
    component.despesas = [
      { id: 'despesa-aluguel', descricao: 'Aluguel', valor: 1200, data: '2026-05-05', idContaFinanceira: 'conta-1', idCategoria: 'categoria-aluguel' },
      { id: 'despesa-iptu', descricao: 'IPTU', valor: 300, data: '2026-05-10', idContaFinanceira: 'conta-1', idCategoria: 'categoria-iptu' },
      { id: 'despesa-cinema', descricao: 'Cinema', valor: 45, data: '2026-05-12', idContaFinanceira: 'conta-1', idCategoria: 'categoria-cinema' },
    ];
    component.atualizarAgrupamentosDespesa();
    fixture.detectChanges();

    const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.ym-nature-toggle'));
    const moradiaButton = buttons.find(button => button.getAttribute('aria-label')?.includes('Despesas de Moradia:'))!;
    const moradia = component.despesasPorNatureza.find(item => item.id === 'natureza-moradia');
    expect(moradia?.valor).toBe(1500);
    expect(moradia?.percentual).toBeCloseTo((1500 / 1545) * 100, 4);
    expect(moradiaButton.textContent).toContain('97.1%');
    expect(parseFloat(moradiaButton.querySelector<HTMLElement>('.ym-nature-share > span')?.style.width ?? '0')).toBeCloseTo((1500 / 1545) * 100, 2);
    expect(moradiaButton.getAttribute('aria-expanded')).toBe('false');

    moradiaButton.click();
    fixture.detectChanges();

    const details = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#natureza-detalhes-natureza-moradia')!;
    expect(details.hidden).toBeFalse();
    expect(details.textContent).toContain('Aluguel');
    expect(details.textContent).toContain('IPTU');
    expect(details.textContent).not.toContain('Cinema');
    expect(moradiaButton.getAttribute('aria-expanded')).toBe('true');

    moradiaButton.click();
    fixture.detectChanges();
    expect(details.hidden).toBeTrue();
  });

  it('renders chart state text and legend markup for responsive layout', () => {
    receitaService.obterPorReferencia.and.returnValue(of([
      {
        id: 'receita-1',
        descricao: 'Salario',
        valor: 3000,
        data: '2026-05-01',
        natureza: 'RendaDisponivel',
        consideraNasMetas: true,
        valorAbatidoEmDespesa: 0
      }
    ]));

    fixture.detectChanges();

    const nativeElement = fixture.nativeElement as HTMLElement;

    expect(nativeElement.querySelector('.ym-chart-card')).not.toBeNull();
    expect(nativeElement.querySelector('.ym-chart-legend')).not.toBeNull();
    expect(nativeElement.textContent).toContain('Receitas');
  });

  it('does not render a duplicated logout action inside the page', () => {
    fixture.detectChanges();

    const nativeElement = fixture.nativeElement as HTMLElement;
    const logoutButton = nativeElement.querySelector('button[aria-label="Sair da conta"]');

    expect(logoutButton).toBeNull();
  });
});
