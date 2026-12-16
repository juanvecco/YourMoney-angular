import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { InvestimentoGrupoService } from '../../../services/investimento-grupo';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { calcularPlano, montarPainel, PainelMetasComponent } from './painel-metas';

describe('Painel de metas', () => {
  const hoje = new Date(2026, 11, 16);
  const grupo = (id: string, saldo: number, alvo: number | null, pai?: string) =>
    ({ id, nome: id, valorAtualCarteira: saldo, valorAlvo: alvo, grupoPaiId: pai,
      versao: 'v1', descricao: 'Exemplo', imagemUrl: '/uploads/exemplo.png' } as GrupoObjetivoResumo);

  it('calcula os exemplos do Figma a partir do mês seguinte', () => {
    expect(calcularPlano(36000,48000,'2027-12-15',hoje)).toEqual(jasmine.objectContaining({
      percentual: 75, mensal: 1000, meses: 12, falta: 12000
    }));
    expect(calcularPlano(4800,12000,'2027-09-30',hoje).mensal).toBe(800);
  });

  it('arredonda para cima em centavos sem exibir 100% antes da conclusão', () => {
    expect(calcularPlano(0,100,'2027-03-01',hoje).mensal).toBe(33.34);
    expect(calcularPlano(99.99,100,'',hoje).percentual).toBe(99);
    expect(calcularPlano(110,100,'',hoje).falta).toBe(0);
    expect(calcularPlano(0,100,'2026-11-01',hoje).mensal).toBe(0);
  });

  it('soma cada saldo apenas uma vez e mantém objetivos sem alvo disponíveis', () => {
    const p = montarPainel([grupo('Pai',150,200),grupo('Filho',80,100,'Pai'),
      grupo('Outro',120,100),grupo('Sem meta',60,null)],hoje);
    expect(p.total).toBe(270);
    expect(p.falta).toBe(50);
    expect(p.semAlvo.length).toBe(1);
  });

  it('salva o plano em reais preservando vínculo, versão e apresentação', () => {
    const g = grupo('Carro', 3000, 5000, 'Família');
    const api = { resumo: () => of([g]), renomear: jasmine.createSpy().and.returnValue(of(g)) };
    TestBed.configureTestingModule({ imports: [PainelMetasComponent], providers: [
      provideRouter([]), {provide: InvestimentoGrupoService, useValue: api},
      {provide: FinancialVisibilityService, useValue: { valuesHidden: () => false, formatCurrency: String }}
    ]});
    const fixture = TestBed.createComponent(PainelMetasComponent);
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.abrir(g);
    c.valor = '6.500,25';
    c.salvar();
    expect(api.renomear).toHaveBeenCalledWith('Carro', jasmine.objectContaining({
      valorAlvo: 6500.25, grupoPaiId: 'Família', versao: 'v1', imagemUrl: g.imagemUrl, descricao: g.descricao
    }));
  });
});
