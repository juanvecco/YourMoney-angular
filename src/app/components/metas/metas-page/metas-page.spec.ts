import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { planejamentoMensal, progressoMeta, visualMeta } from './planejamento-mensal';
import { MetasPageComponent } from './metas-page';
import { MetaMensalService } from '../../../services/meta-mensal';
import { ReceitaRecorrenteService } from '../../../services/receita-recorrente';
import { MetasMensaisResumo } from '../../../models/meta-mensal.model';
import { AuthService } from '../../../services/auth.service';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('MetasPageComponent', () => {
  let component: MetasPageComponent;
  let service: jasmine.SpyObj<MetaMensalService>;
  let receitaRecorrenteService: jasmine.SpyObj<ReceitaRecorrenteService>;
  let authService: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;

  const resumo: MetasMensaisResumo = {
    mesReferencia: '2026-06-01',
    receitaTotal: 10000,
    receitaTotalBruta: 11000,
    receitaElegivelMetas: 10000,
    receitaExcluidaMetas: 1000,
    despesaTotal: 2500,
    despesaTotalBruta: 2700,
    despesaTotalReembolsada: 200,
    percentualTotalComprometido: 35,
    valorTotalReservado: 3500,
    percentualRestante: 65,
    valorRestanteAntesDespesas: 6500,
    saldoFinal: 4000,
    valorFaltante: 0,
    status: 'disponivel',
    alertas: [],
    metas: [
      {
        id: 'meta-1',
        nome: 'Investimento',
        tipoDefinicao: 'Percentual',
        percentualReceita: 25,
        valorMeta: null,
        valorCalculado: 2500,
        mesReferencia: '2026-06-01'
      }
    ]
  };

  beforeEach(() => {
    service = jasmine.createSpyObj<MetaMensalService>('MetaMensalService', [
      'obterResumo',
      'criarMeta',
      'atualizarMeta',
      'deletarMeta'
    ]);
    service.obterResumo.and.returnValue(of(resumo));
    service.criarMeta.and.returnValue(of(resumo.metas[0]));
    service.atualizarMeta.and.returnValue(of(resumo.metas[0]));
    service.deletarMeta.and.returnValue(of(void 0));
    receitaRecorrenteService = jasmine.createSpyObj<ReceitaRecorrenteService>('ReceitaRecorrenteService', [
      'obterProjecaoReserva'
    ]);
    receitaRecorrenteService.obterProjecaoReserva.and.returnValue(of({ itens: [] }));
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    spyOn(window, 'confirm').and.returnValue(true);

    component = new MetasPageComponent(service, authService, router, undefined, undefined, undefined, null,
      receitaRecorrenteService);
    component.mesAtual = new Date(2026, 5, 1);
  });

  it('loads summary and exposes calculated values', () => {
    component.carregarResumo();

    expect(service.obterResumo).toHaveBeenCalledWith(6, 2026);
    expect(component.estado).toBe('loaded');
    expect(component.resumo?.valorTotalReservado).toBe(3500);
    expect(component.resumo?.receitaElegivelMetas).toBe(10000);
    expect(component.resumo?.receitaExcluidaMetas).toBe(1000);
    expect(component.resumo?.despesaTotalReembolsada).toBe(200);
    expect(component.metas[0].valorCalculado).toBe(2500);
    expect(component.formatarMoeda(2500)).toContain('2.500,00');
  });

  it('handles empty and error states', () => {
    service.obterResumo.and.returnValue(of({ ...resumo, metas: [] }));
    component.carregarResumo();
    expect(component.estado).toBe('empty');

    service.obterResumo.and.returnValue(throwError(() => new Error('falha')));
    component.carregarResumo();
    expect(component.estado).toBe('error');
    expect(component.mensagemErro).toContain('Não foi possível');
  });

  it('loads separate reserve projections without combining equal descriptions', () => {
    receitaRecorrenteService.obterProjecaoReserva.and.returnValue(of({
      itens: [
        {
          receitaRecorrenteId: 'rec-1',
          descricao: 'Salário',
          contaDescricao: 'Principal',
          ehSalario: true,
          dataInicio: '2027-02-01T00:00:00',
          aindaNaoComecou: true,
          valorMensal: 5000,
          valorSeisMeses: 30000,
          valorDozeMeses: 60000
        },
        {
          receitaRecorrenteId: 'rec-2',
          descricao: 'Salário',
          contaDescricao: 'Família',
          ehSalario: true,
          dataInicio: '2026-01-01T00:00:00',
          aindaNaoComecou: false,
          valorMensal: 3500,
          valorSeisMeses: 21000,
          valorDozeMeses: 42000
        }
      ]
    }));

    component.carregarProjecaoReserva();

    expect(component.projecoesReserva.length).toBe(2);
    expect(component.projecoesReserva[0].valorSeisMeses).toBe(30000);
    expect(component.projecoesReserva[0].aindaNaoComecou).toBeTrue();
    expect(component.projecoesReserva[0].dataInicio).toBe('2027-02-01T00:00:00');
    expect(component.projecoesReserva[1].valorDozeMeses).toBe(42000);
    expect(component.totalReservaMensal).toBe(8500);
    expect(component.totalReservaSeisMeses).toBe(51000);
    expect(component.totalReservaDozeMeses).toBe(102000);
  });

  it('formats future reserve start month in Brazilian Portuguese without a timezone shift', () => {
    expect(component.formatarMesInicio('2027-02-01T00:00:00')).toBe('fevereiro de 2027');
    expect(component.formatarMesInicio('invalid')).toBe('');
  });

  it('creates percentage and value goals with discriminated payloads', () => {
    component.resumo = resumo;
    component.formulario = {
      id: '',
      nome: ' Investimento ',
      tipoDefinicao: 'Percentual',
      percentualReceita: 25,
      valorMeta: null
    };
    component.salvarMeta();

    expect(service.criarMeta).toHaveBeenCalledWith({
      nome: 'Investimento',
      tipoDefinicao: 'Percentual',
      percentualReceita: 25,
      valorMeta: null,
      mesReferencia: '2026-06-01'
    });

    component.resumo = resumo;
    component.formulario = {
      id: '',
      nome: ' Reserva ',
      tipoDefinicao: 'Valor',
      percentualReceita: null,
      valorMeta: 1000
    };
    component.salvarMeta();

    expect(service.criarMeta).toHaveBeenCalledWith({
      nome: 'Reserva',
      tipoDefinicao: 'Valor',
      percentualReceita: null,
      valorMeta: 1000,
      mesReferencia: '2026-06-01'
    });
  });

  it('loads the principal field, edits, changes mode, and deletes', () => {
    component.resumo = resumo;
    component.editarMeta(resumo.metas[0]);
    expect(component.formulario.tipoDefinicao).toBe('Percentual');
    component.formulario.percentualReceita = 30;
    component.salvarMeta();

    expect(service.atualizarMeta).toHaveBeenCalledWith({
      id: 'meta-1',
      nome: 'Investimento',
      tipoDefinicao: 'Percentual',
      percentualReceita: 30,
      valorMeta: null
    });

    component.editarMeta(resumo.metas[0]);
    component.alterarTipoDefinicao('Valor');
    expect(component.formulario.percentualReceita).toBeNull();
    expect(component.formulario.valorMeta).toBeNull();
    component.formulario.valorMeta = 1500;
    component.salvarMeta();

    expect(service.atualizarMeta).toHaveBeenCalledWith({
      id: 'meta-1',
      nome: 'Investimento',
      tipoDefinicao: 'Valor',
      percentualReceita: null,
      valorMeta: 1500
    });

    component.excluirMeta(resumo.metas[0]);

    expect(service.deletarMeta).toHaveBeenCalledWith('meta-1');
  });

  it('blocks invalid form and shows alert status labels', () => {
    expect(component.formulario.tipoDefinicao).toBe('Percentual');
    component.formulario = {
      id: '',
      nome: '',
      tipoDefinicao: 'Percentual',
      percentualReceita: 0,
      valorMeta: null
    };

    expect(component.formularioValido()).toBeFalse();
    expect(component.obterStatusTexto('faltando')).toBe('Está faltando dinheiro');

    component.resumo = {
      ...resumo,
      status: 'faltando',
      valorFaltante: 1000,
      alertas: ['As metas ultrapassam 100% da receita do mês.']
    };

    expect(component.temAlertas).toBeTrue();
  });

  it('cancels editing and restores the default percentage form', () => {
    component.editarMeta(resumo.metas[0]);
    component.formulario.percentualReceita = 30;

    component.cancelarEdicao();

    expect(component.editando).toBeFalse();
    expect(component.formulario.id).toBe('');
    expect(component.formulario.nome).toBe('');
    expect(component.formulario.tipoDefinicao).toBe('Percentual');
    expect(component.formulario.percentualReceita).toBeNull();
  });

  it('blocks value mode without revenue and displays unavailable percentages safely', () => {
    component.resumo = {
      ...resumo,
      receitaTotal: 0,
      receitaElegivelMetas: 0,
      percentualTotalComprometido: null,
      percentualRestante: null
    };
    component.formulario = {
      id: '',
      nome: 'Reserva',
      tipoDefinicao: 'Valor',
      percentualReceita: null,
      valorMeta: 1000
    };

    expect(component.formularioValido()).toBeFalse();
    expect(component.formatarPercentual(null)).toBe('Indisponível');
    expect(component.formatarPercentual(Number.NaN)).toBe('Indisponível');
  });

  it('preserves the form and shows the backend validation message', () => {
    service.criarMeta.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { message: 'Não há receita elegível positiva.' }
    })));
    component.resumo = resumo;
    component.formulario = {
      id: '',
      nome: 'Reserva',
      tipoDefinicao: 'Valor',
      percentualReceita: null,
      valorMeta: 1000
    };

    component.salvarMeta();

    expect(component.mensagemErro).toBe('Não há receita elegível positiva.');
    expect(component.formulario.nome).toBe('Reserva');
    expect(component.formulario.valorMeta).toBe(1000);
    expect(component.salvando).toBeFalse();
  });

  it('renders eligible, excluded, gross and reimbursed summary labels', async () => {
    await TestBed.configureTestingModule({
      imports: [MetasPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MetaMensalService, useValue: service },
        { provide: AuthService, useValue: authService }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(MetasPageComponent);
    fixture.componentInstance.mesAtual = new Date(2026, 5, 1);
    fixture.detectChanges();

    const nativeElement = fixture.nativeElement as HTMLElement;
    const shell = nativeElement.querySelector('.ym-shell');
    const text = nativeElement.textContent ?? '';
    expect(shell?.firstElementChild?.classList.contains('ym-container')).toBeTrue();
    expect(text).toContain('Receita elegível para metas');
    expect(text).toContain('fora das metas');
    expect(text).toContain('Receita bruta');
    expect(text).toContain('reembolsada');
    expect(text).toContain('25% da receita');
    expect(text).toContain('Confirmado no mês');
    expect(text).not.toContain('Definir meta por');
    fixture.componentInstance.novaMeta();
    fixture.detectChanges();
    expect(nativeElement.textContent).toContain('Definir meta por');
  });

  it('keeps excess in one goal separate from what is missing in another', () => {
    const a = { ...resumo.metas[0], valorCalculado: 100, valorConfirmado: 150 };
    const b = { ...a, id: 'outra', valorConfirmado: 50 };
    const dados = planejamentoMensal({ ...resumo, valorTotalReservado: 200, metas: [a, b] });
    expect(dados).toEqual(jasmine.objectContaining({
      confirmado: 200, falta: 50, atingidas: 1, percentual: 75, excedente: 50
    }));
    expect(progressoMeta(a).largura).toBe(100);
  });

  it('handles zero income, negative balances and rounding to cents', () => {
    const vazio = planejamentoMensal({ ...resumo, metas: [], valorTotalReservado: 0, receitaElegivelMetas: 0 });
    expect(vazio.percentual).toBeNull();
    expect(vazio.exibirBarra).toBeFalse();
    expect(planejamentoMensal({ ...resumo, saldoFinal: -100 }).exibirBarra).toBeFalse();
    expect(progressoMeta({ ...resumo.metas[0], valorCalculado: .3, valorConfirmado: .1 }).falta).toBe(.2);
    expect(progressoMeta({ ...resumo.metas[0], valorCalculado: 0 }).atingida).toBeFalse();
  });

  it('infers goal icons, honoring only supported overrides', () => {
    expect(visualMeta('Minha viagem').icone).toBe('bi-airplane');
    expect(visualMeta('Minha viagem', 'bi-house-door').icone).toBe('bi-house-door');
    expect(visualMeta('Indefinida', 'teste').icone).toBe('bi-bullseye');
  });

  it('logs out using the existing authenticated flow', () => {
    component.logout();

    expect(authService.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
