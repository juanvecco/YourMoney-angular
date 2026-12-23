import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { EvolucaoCarteiraComponent } from './evolucao-carteira';

describe('EvolucaoCarteiraComponent', () => {
  const url = environment.apiUrl + '/Investimento/painel/saldo-mensal';
  const oculto = signal(false);
  let fixture: ComponentFixture<EvolucaoCarteiraComponent>;
  let http: HttpTestingController;
  let painel: HTMLElement;

  beforeEach(async () => {
    oculto.set(false);
    await TestBed.configureTestingModule({
      imports: [EvolucaoCarteiraComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: FinancialVisibilityService, useValue: {
          valuesHidden: oculto, formatCurrency: FinancialVisibilityService.prototype.formatCurrency
        } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EvolucaoCarteiraComponent);
    painel = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  function carregar(saldos: { mes: string; total: number }[]) {
    fixture.componentRef.setInput('total', saldos[saldos.length - 1].total);
    fixture.detectChanges();
    http.expectOne({ method: 'POST', url }).flush(saldos);
    fixture.detectChanges();
  }

  it('alterna entre 6 e 12 meses sem registrar o saldo novamente', () => {
    carregar(Array.from({ length: 12 }, (_, indice) => ({
      mes: new Date(Date.UTC(2025, indice + 1, 1)).toISOString().slice(0, 10),
      total: 100 + indice
    })));
    const botao = (meses: number) => painel.querySelector<HTMLButtonElement>(`button[aria-label="${meses} meses"]`)!;
    const pontos = () => painel.querySelectorAll('.grafico button');
    expect(pontos().length).toBe(6);
    expect(pontos()[0].getAttribute('aria-label')).toContain('Ago 2025');
    botao(12).click();
    fixture.detectChanges();
    expect(botao(12).getAttribute('aria-pressed')).toBe('true');
    expect(pontos().length).toBe(12);
    expect(pontos()[0].getAttribute('aria-label')).toContain('Fev 2025');
    botao(6).click();
    fixture.detectChanges();
    expect(pontos().length).toBe(6);
    http.expectNone(url);
  });

  it('trata zero como saldo registrado e calcula a variação em centavos na virada do ano', () => {
    carregar([{ mes: '2025-12-01', total: 0 }, { mes: '2026-01-01', total: 19.99 }]);
    expect(painel.querySelectorAll('.grafico button').length).toBe(2);
    expect(painel.querySelector('.grafico button')?.getAttribute('aria-label')).toContain('0,00');
    expect(fixture.componentInstance.grafico()?.variacao).toBe(19.99);
    expect(painel.querySelector('.positivo')?.textContent).toContain('19,99');
  });

  it('não traça uma linha nem calcula variação entre meses separados por uma lacuna', () => {
    carregar([{ mes: '2026-03-01', total: 50 }, { mes: '2026-05-01', total: 150 }]);
    expect(painel.querySelectorAll('.grafico button').length).toBe(2);
    expect(fixture.componentInstance.grafico()?.linha).toBe('');
    expect(fixture.componentInstance.grafico()?.variacao).toBeNull();
    expect(painel.textContent).toContain('Sem registro no mês anterior');
  });

  it('oculta saldo, variação, curva e rótulos acessíveis sem perder o histórico', () => {
    carregar([{ mes: '2026-05-01', total: 235 }, { mes: '2026-06-01', total: 175 }]);
    expect(painel.querySelector('.negativo')?.textContent).toContain('60,00');
    oculto.set(true);
    fixture.detectChanges();
    expect(painel.textContent).not.toContain('R$');
    expect(painel.querySelector('.grafico, [aria-label*="R$"]')).toBeNull();
    expect(painel.textContent).toContain('Valores ocultos');
    oculto.set(false);
    fixture.detectChanges();
    expect(painel.querySelectorAll('.grafico button').length).toBe(2);
    expect(painel.querySelector('.total')?.textContent).toContain('175,00');
    http.expectNone(url);
  });
});
