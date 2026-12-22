import { Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { ReceitaPageComponent } from './receita-page';
import { ReceitaService } from '../../../services/receita';
import { DespesaService } from '../../../services/despesa';
import { ReceitaRecorrenteService } from '../../../services/receita-recorrente';
import { AuthService } from '../../../services/auth.service';
import Swal from 'sweetalert2';
import { CriarReceitaResponse, Receita } from '../../../models/receita.model';
import { Categoria, Despesa } from '../../../models/despesa.model';
import { FinancialNavigationContextService } from '../../../services/financial-navigation-context.service';
import { RegraNegocioService } from '../../../services/regra-negocio.service';
import { escolhaNova, origemDaReceita } from './origem-receita';
import { agruparOrigens } from './resumo-origens';
import { OpenFinanceService } from '../../../services/openfinance';
import { PluggyTransactionPreview } from '../../../models/pluggy.model';

describe('ReceitaPageComponent', () => {
  let component: ReceitaPageComponent;
  let receitaService: jasmine.SpyObj<ReceitaService>;
  let despesaService: jasmine.SpyObj<DespesaService>;
  let receitaRecorrenteService: jasmine.SpyObj<ReceitaRecorrenteService>;
  let authService: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;

  const criarReceitaMock = (overrides: Partial<Receita> = {}): Receita => ({
    id: 'receita-1',
    descricao: 'Salario',
    valor: 5000,
    data: '2026-03-01',
    mesReferencia: '2026-03-01',
    natureza: 'RendaDisponivel',
    consideraNasMetas: true,
    despesaVinculadaId: null,
    despesaVinculadaDescricao: null,
    valorAbatidoEmDespesa: 0,
    ...overrides
  });

  const criarDespesaMock = (overrides: Partial<Despesa> = {}): Despesa => ({
    id: 'despesa-1',
    descricao: 'Compra para terceiro',
    valor: 150,
    data: '2026-05-02',
    idContaFinanceira: 'conta-1',
    idCategoria: 'categoria-1',
    valorReembolsado: 0,
    valorLiquido: 150,
    possuiReembolso: false,
    ...overrides
  });

  beforeEach(() => {
    receitaService = jasmine.createSpyObj<ReceitaService>('ReceitaService', [
      'obterPorReferencia',
      'criarReceita',
      'atualizarReceita',
      'deletarReceita'
    ]);
    despesaService = jasmine.createSpyObj<DespesaService>('DespesaService', ['obterPorReferencia', 'listarContas', 'listarCategorias', 'criarCategoria']);
    receitaRecorrenteService = jasmine.createSpyObj<ReceitaRecorrenteService>('ReceitaRecorrenteService', [
      'listar',
      'obterPorId',
      'criar',
      'atualizar',
      'desativar',
      'encerrar',
      'listarSugestoes',
      'confirmarSugestao',
      'ignorarSugestao'
    ]);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    receitaService.obterPorReferencia.and.returnValue(of([]));
    despesaService.obterPorReferencia.and.returnValue(of([]));
    despesaService.listarContas.and.returnValue(of([]));
    despesaService.listarCategorias.and.returnValue(of([]));
    receitaRecorrenteService.listar.and.returnValue(of({ itens: [] }));
    receitaRecorrenteService.listarSugestoes.and.returnValue(of({ mes: 7, ano: 2026, itens: [] }));
    (window as any).bootstrap = {
      Modal: {
        getInstance: () => ({ hide: () => undefined })
      }
    };

    component = new ReceitaPageComponent(
      receitaService,
      despesaService,
      receitaRecorrenteService,
      authService,
      router
    );
  });

  it('loads recurring revenue once after business rules are available', () => {
    const regras = jasmine.createSpyObj<RegraNegocioService>('RegraNegocioService', ['carregar', 'estaAtiva']);
    regras.carregar.and.returnValue(of([]));
    regras.estaAtiva.and.returnValue(true);
    component = new ReceitaPageComponent(receitaService, despesaService, receitaRecorrenteService,
      authService, router, new FinancialNavigationContextService(), regras);

    component.ngOnInit();

    expect(receitaRecorrenteService.listar).toHaveBeenCalledTimes(1);
    expect(receitaRecorrenteService.listarSugestoes).toHaveBeenCalledTimes(1);
    component.ngOnDestroy();
  });

  it('loads receitas by selected month and updates total', () => {
    component.mesAtual = new Date(2026, 2, 1);
    receitaService.obterPorReferencia.and.returnValue(of([
      criarReceitaMock({ id: 'receita-1', descricao: 'Salario', valor: 5000 }),
      criarReceitaMock({ id: 'receita-2', descricao: 'Bonus', valor: 750, data: '2026-03-15' })
    ]));

    component.carregarReceitas();

    expect(receitaService.obterPorReferencia).toHaveBeenCalledWith(3, 2026);
    expect(component.totalReceitas).toBe(5750);
    expect(component.estadoCarregamento).toBe('loadedWithData');
  });

  it('loads only income categories and sends the selected category with a manual entry', () => {
    const categorias: Categoria[] = [
      { id: 'income-beneficio', descricao: 'Benefício', tipoTransacao: 1, tipoMovimentacao: 'Receita', icone: 'saude' },
      { id: 'expense-home', descricao: 'Casa', tipoTransacao: 1, tipoMovimentacao: 'Despesa' },
    ];
    despesaService.listarCategorias.and.returnValue(of(categorias));
    component.ngOnInit();
    expect(component.categoriasReceita.map(item => item.id)).toEqual(['income-beneficio']);

    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    receitaService.criarReceita.and.returnValue(of({
      ...criarReceitaMock(), id: 'income-1', mesReferencia: '2026-07-01', idCategoria: 'income-beneficio'
    } as CriarReceitaResponse));
    component.novaReceita = {
      id: '', descricao: 'Benefício', idContaFinanceira: '', idCategoria: 'income-beneficio',
      valor: 1500, data: '2026-07-05', mesReferencia: '2026-07', natureza: 'RendaDisponivel', despesaVinculadaId: ''
    };
    component.salvarReceita();

    expect(receitaService.criarReceita).toHaveBeenCalledWith(jasmine.objectContaining({ idCategoria: 'income-beneficio' }));
    component.ngOnDestroy();
  });

  it('agrupa o mês inteiro por origem sem deduzir a categoria pela descrição', () => {
    const itens = Array.from({ length: 11 }, (_, index) => criarReceitaMock({
      id: String(index), descricao: 'CDB', valor: 10, idCategoria: 'rend', categoriaDescricao: 'Rendimentos'
    }));
    component.receitas = [...itens, criarReceitaMock({ descricao: 'Salário' })];
    const resumo = agruparOrigens(component.receitas);
    expect(resumo.map(g => [g.nome, g.total])).toEqual([['Rendimentos', 110], ['Sem categoria', 5000]]);
    expect(resumo[0].icone).toBe('bi-graph-up-arrow');
    expect(origemDaReceita(criarReceitaMock({ categoriaDescricao: 'SALARIO' })).icone).toBe('bi-briefcase');

    component.paginaAtualReceitas = 2;
    component.receitaDetalhadaId = '10';
    component.filtrarOrigem('rend');
    expect(component.paginaAtualReceitas).toBe(1);
    expect(component.receitaDetalhadaId).toBeNull();
    expect(component.receitasDaPagina.length).toBe(10);
    component.buscaReceitas = 'Salário';
    expect(component.receitasFiltradas).toEqual([]);
    component.carregarReceitas();
    expect(component.filtroOrigem).toBe('');
  });

  it('reaproveita a categoria criada em outra aba e preserva a natureza ao editar', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    despesaService.criarCategoria.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    despesaService.listarCategorias.and.returnValue(of([
      { id: 'gasto', descricao: 'Salário', tipoMovimentacao: 'Despesa', tipoTransacao: 1 },
      { id: 'renda', descricao: 'SALARIO', tipoMovimentacao: 'Receita', tipoTransacao: 1 },
    ]));
    receitaService.atualizarReceita.and.returnValue(of(criarReceitaMock()));
    component.editando = true;
    Object.assign(component.novaReceita, {
      id: 'anterior', descricao: 'Folha', valor: 3000, natureza: 'EntradaVinculadaDespesa', idCategoria: escolhaNova('Salário')
    });
    component.salvarReceita();
    expect(receitaService.atualizarReceita).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      id: 'anterior', idCategoria: 'renda', natureza: 'EntradaVinculadaDespesa'
    }));
  });

  it('preserva a escolha e não cria receita sem categoria se o cadastro da origem falhar', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    despesaService.criarCategoria.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    Object.assign(component.novaReceita, { descricao: 'Venda', valor: 45, idCategoria: escolhaNova('Vendas') });
    component.salvarReceita();
    expect(receitaService.criarReceita).not.toHaveBeenCalled();
    expect(component.novaReceita.idCategoria).toBe(escolhaNova('Vendas'));
    expect(component.salvandoReceita).toBeFalse();
  });

  it('envia a origem da receita revisada no Open Finance', () => {
    const openFinance = jasmine.createSpyObj<OpenFinanceService>('OpenFinanceService', ['importarTransacaoPluggy']);
    openFinance.importarTransacaoPluggy.and.returnValue(new Subject());
    component = new ReceitaPageComponent(receitaService, despesaService, receitaRecorrenteService, authService,
      router, new FinancialNavigationContextService(), null, openFinance);
    component.transacaoOpenFinanceEmRevisao = { transactionId: 'of-1', classification: 'REVIEW' } as PluggyTransactionPreview;
    Object.assign(component.novaReceita, { descricao: 'Crédito', valor: 20, idContaFinanceira: 'conta', idCategoria: 'rend' });
    component.salvarReceita();
    expect(openFinance.importarTransacaoPluggy).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      recordType: 'revenue', reviewedClassification: 'revenue', idCategoria: 'rend'
    }));
    component.ngOnDestroy();
  });

  it('shows empty-period and load-error states for receitas', () => {
    component.mesAtual = new Date(2026, 4, 1);
    receitaService.obterPorReferencia.and.returnValue(of([]));

    component.carregarReceitas();

    expect(component.estadoCarregamento).toBe('emptyPeriod');
    expect(component.mensagemCarregamento).toContain('Nenhum registro');

    spyOn(console, 'error');
    receitaService.obterPorReferencia.and.returnValue(throwError(() => new Error('falha')));

    component.carregarReceitas();

    expect(component.estadoCarregamento).toBe('loadError');
    expect(component.totalReceitas).toBe(0);
    expect(component.mensagemCarregamento).toContain('Não foi possível');
  });

  it('creates receita once and reloads the returned reference month', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const response: CriarReceitaResponse = {
      id: 'receita-1',
      descricao: 'Salário',
      valor: 5250.75,
      data: '2026-06-05',
      mesReferencia: '2026-05-01',
      natureza: 'RendaDisponivel',
      consideraNasMetas: true,
      despesaVinculadaId: null,
      despesaVinculadaDescricao: null,
      valorAbatidoEmDespesa: 0
    };
    receitaService.criarReceita.and.returnValue(of(response));
    component.novaReceita = {
      id: '',
      descricao: ' Salário ',
      idContaFinanceira: '',
      valor: 5250.75,
      data: '2026-06-05',
      mesReferencia: '2026-05',
      natureza: 'RendaDisponivel',
      despesaVinculadaId: '',
      idCategoria: ''
    };

    component.salvarReceita();

    expect(receitaService.criarReceita).toHaveBeenCalledOnceWith({
      descricao: 'Salário',
      valor: 5250.75,
      data: '2026-06-05',
      mesReferencia: '2026-05-01',
      natureza: 'RendaDisponivel',
      idContaFinanceira: null,
      idCategoria: null,
      despesaVinculadaId: null
    });
    expect(component.mesAtual.getMonth()).toBe(4);
    expect(receitaService.obterPorReferencia).toHaveBeenCalledWith(5, 2026);
    expect(despesaService.obterPorReferencia).toHaveBeenCalledWith(5, 2026);
    expect(component.salvandoReceita).toBeFalse();
  });

  it('sends linked expense only for reimbursement entries', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const response = criarReceitaMock({
      natureza: 'Reembolso',
      consideraNasMetas: false,
      despesaVinculadaId: 'despesa-1',
      valorAbatidoEmDespesa: 150
    }) as CriarReceitaResponse;
    receitaService.criarReceita.and.returnValue(of(response));
    component.novaReceita = {
      id: '',
      descricao: 'Reembolso compra',
      idContaFinanceira: '',
      valor: 150,
      data: '2026-06-05',
      mesReferencia: '2026-06',
      natureza: 'Reembolso',
      despesaVinculadaId: 'despesa-1',
      idCategoria: ''
    };

    component.salvarReceita();

    expect(receitaService.criarReceita).toHaveBeenCalledOnceWith({
      descricao: 'Reembolso compra',
      valor: 150,
      data: '2026-06-05',
      mesReferencia: '2026-06-01',
      natureza: 'Reembolso',
      idContaFinanceira: null,
      idCategoria: null,
      despesaVinculadaId: 'despesa-1'
    });
  });

  it('requires linked expense when nature is reimbursement', () => {
    const alert = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    component.novaReceita = {
      id: '',
      descricao: 'Reembolso compra',
      idContaFinanceira: '',
      valor: 150,
      data: '2026-06-05',
      mesReferencia: '2026-06',
      natureza: 'Reembolso',
      despesaVinculadaId: '',
      idCategoria: ''
    };

    component.salvarReceita();

    expect(receitaService.criarReceita).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(jasmine.objectContaining({ icon: 'warning' }));
  });

  it('shows nature labels, goal impact, and pending expense value', () => {
    despesaService.obterPorReferencia.and.returnValue(of([
      criarDespesaMock({ valor: 150, valorReembolsado: 50, valorLiquido: 100 })
    ]));
    component.novaReceita.despesaVinculadaId = 'despesa-1';

    component.carregarDespesasVinculaveis();

    expect(component.obterNaturezaTexto('EntradaVinculadaDespesa')).toBe('Destinada a despesa');
    expect(component.obterNaturezaClasse('Reembolso')).toContain('natureza-reembolso');
    expect(component.obterImpactoMetas(criarReceitaMock({ natureza: 'Reembolso', consideraNasMetas: false }))).toContain('abate uma despesa');
    expect(component.obterDespesaSelecionada()?.id).toBe('despesa-1');
    expect(component.obterValorPendenteDespesa(component.despesasVinculaveis[0])).toBe(100);
  });

  it('clears linked expense when leaving reimbursement nature', () => {
    component.novaReceita.natureza = 'EntradaVinculadaDespesa';
    component.novaReceita.despesaVinculadaId = 'despesa-1';

    component.onNaturezaReceitaChange();

    expect(component.novaReceita.despesaVinculadaId).toBe('');
  });

  it('blocks repeated submissions while saving', () => {
    const pending = new Subject<CriarReceitaResponse>();
    receitaService.criarReceita.and.returnValue(pending);
    component.novaReceita = {
      id: '',
      descricao: 'Salário',
      idContaFinanceira: '',
      valor: 5000,
      data: '2026-06-05',
      mesReferencia: '2026-05',
      natureza: 'RendaDisponivel',
      despesaVinculadaId: '',
      idCategoria: ''
    };

    component.salvarReceita();
    component.salvarReceita();

    expect(receitaService.criarReceita).toHaveBeenCalledTimes(1);
    expect(component.salvandoReceita).toBeTrue();
  });

  it('preserves form and shows backend validation message', () => {
    const alert = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    receitaService.criarReceita.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Valor deve ser maior que zero.' }
    })));
    component.novaReceita = {
      id: '',
      descricao: 'Salário',
      idContaFinanceira: '',
      valor: 5000,
      data: '2026-06-05',
      mesReferencia: '2026-05',
      natureza: 'RendaDisponivel',
      despesaVinculadaId: '',
      idCategoria: ''
    };

    component.salvarReceita();

    expect(component.novaReceita.descricao).toBe('Salário');
    expect(component.salvandoReceita).toBeFalse();
    expect(alert).toHaveBeenCalledWith(jasmine.objectContaining({
      text: 'Valor deve ser maior que zero.'
    }));
  });

  [
    { status: 401, message: 'Sua sessão expirou. Entre novamente.' },
    { status: 403, message: 'Você não tem permissão para salvar esta receita.' },
    { status: 503, message: 'Serviço temporariamente indisponível. Tente novamente.' }
  ].forEach(({ status, message }) => {
    it(`keeps the form and classifies HTTP ${status}`, () => {
      const alert = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
      receitaService.criarReceita.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      component.novaReceita = {
        id: '',
        descricao: 'Salário',
        idContaFinanceira: '',
        valor: 5000,
        data: '2026-06-05',
        mesReferencia: '2026-05',
        natureza: 'RendaDisponivel',
        despesaVinculadaId: '',
        idCategoria: ''
      };

      component.salvarReceita();

      expect(component.novaReceita.data).toBe('2026-06-05');
      expect(component.salvandoReceita).toBeFalse();
      expect(alert).toHaveBeenCalledWith(jasmine.objectContaining({ text: message }));
    });
  });

  it('saves salary and emergency reserve flags independently', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    receitaRecorrenteService.criar.and.returnValue(of({
      id: 'rec-1',
      descricao: 'Salário principal',
      valorPrevisto: 5000,
      idContaFinanceira: 'conta-1',
      contaDescricao: 'Principal',
      natureza: 'RendaDisponivel',
      ehSalario: true,
      consideraReservaEmergencia: false,
      diaRecebimento: 5,
      dataInicio: '2026-07-01',
      dataTermino: null,
      ativa: true
    }));
    component.novaRecorrencia = {
      descricao: ' Salário principal ',
      valorPrevisto: 5000,
      idContaFinanceira: 'conta-1',
      natureza: 'RendaDisponivel',
      ehSalario: true,
      consideraReservaEmergencia: false,
      dataRecebimento: '2026-07-05',
      dataInicio: '2026-07-01',
      dataTermino: '',
      idCategoria: 'income-beneficio'
    };

    component.salvarRecorrencia();

    expect(receitaRecorrenteService.criar).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      descricao: 'Salário principal',
      ehSalario: true,
      consideraReservaEmergencia: false,
      idCategoria: 'income-beneficio',
      dataTermino: null
    }));
  });

  it('confirms a monthly suggestion only after explicit action and reloads receitas', () => {
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const sugestao = {
      ocorrenciaId: 'oc-1',
      receitaRecorrenteId: 'rec-1',
      mesReferencia: '2026-07-01',
      status: 'Pendente' as const,
      descricao: 'Salário',
      valorPrevisto: 5000,
      dataSugerida: '2026-07-05',
      idContaFinanceira: 'conta-1',
      contaDescricao: 'Principal',
      natureza: 'RendaDisponivel' as const,
      receitaConfirmadaId: null
    };
    receitaRecorrenteService.confirmarSugestao.and.returnValue(of({
      ...criarReceitaMock(),
      mesReferencia: '2026-07-01'
    }));

    component.confirmarSugestao(sugestao);

    expect(receitaRecorrenteService.confirmarSugestao).toHaveBeenCalledOnceWith('oc-1', {});
    expect(receitaService.obterPorReferencia).toHaveBeenCalled();
  });
});
