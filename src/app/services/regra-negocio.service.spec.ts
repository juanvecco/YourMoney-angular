import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../environments/environment';
import { RegraNegocio } from '../models/regra-negocio.model';
import { RegraNegocioService } from './regra-negocio.service';

describe('RegraNegocioService', () => {
  let service: RegraNegocioService;
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/regras-negocio`;
  const renda: RegraNegocio = {
    codigo: 'receitas.recorrencia', nome: 'Recorrência de receitas', descricao: 'Sugestões mensais',
    grupo: 'Receitas', ativa: true, efetiva: true, dependencias: [],
  };
  const reserva: RegraNegocio = {
    codigo: 'receitas.reserva-emergencia', nome: 'Reserva', descricao: 'Projeção',
    grupo: 'Planejamento', ativa: true, efetiva: true, dependencias: ['receitas.recorrencia'],
  };

  beforeEach(() => {
    localStorage.setItem('access_token', 'usuario-a');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RegraNegocioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('access_token');
  });

  it('loads choices and makes dependent rules ineffective when the parent is off', () => {
    service.carregar().subscribe();
    http.expectOne(url).flush([renda, reserva]);
    expect(service.estaAtiva('receitas.reserva-emergencia')).toBeTrue();

    service.atualizar('receitas.recorrencia', false).subscribe();
    const req = http.expectOne(`${url}/receitas.recorrencia`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ ativa: false });
    req.flush({ ...renda, ativa: false, efetiva: false });
    expect(service.estaAtiva('receitas.reserva-emergencia')).toBeFalse();
  });

  it('activates prerequisites before enabling a dependent rule', () => {
    service.carregar().subscribe();
    http.expectOne(url).flush([
      { ...renda, ativa: false, efetiva: false },
      { ...reserva, ativa: false, efetiva: false },
    ]);

    let atualizada: RegraNegocio | undefined;
    service.atualizar('receitas.reserva-emergencia', true).subscribe(regra => atualizada = regra);

    const prerequisito = http.expectOne(`${url}/receitas.recorrencia`);
    expect(prerequisito.request.body).toEqual({ ativa: true });
    prerequisito.flush({ ...renda, ativa: true, efetiva: true });

    const reservaRequest = http.expectOne(`${url}/receitas.reserva-emergencia`);
    expect(reservaRequest.request.body).toEqual({ ativa: true });
    reservaRequest.flush({ ...reserva, ativa: true, efetiva: true });

    expect(atualizada?.efetiva).toBeTrue();
    expect(service.estaAtiva('receitas.recorrencia')).toBeTrue();
    expect(service.estaAtiva('receitas.reserva-emergencia')).toBeTrue();
  });

  it('clears cached choices when another session signs in', () => {
    service.carregar().subscribe();
    http.expectOne(url).flush([renda]);
    localStorage.setItem('access_token', 'usuario-b');
    service.carregar().subscribe();
    expect(service.estaAtiva('receitas.recorrencia')).toBeFalse();
    http.expectOne(url).flush([{ ...renda, ativa: false, efetiva: false }]);
    expect(service.estaAtiva('receitas.recorrencia')).toBeFalse();
  });

  it('shares a pending rules request even when a caller forces refresh', () => {
    const first = jasmine.createSpy('first');
    const second = jasmine.createSpy('second');
    service.carregar().subscribe(first);
    service.carregar(true).subscribe(second);

    const pending = http.match(url);
    expect(pending.length).toBe(1);
    pending[0].flush([renda]);
    expect(first).toHaveBeenCalledWith([renda]);
    expect(second).toHaveBeenCalledWith([renda]);

    service.carregar(true).subscribe();
    http.expectOne(url).flush([reserva]);
  });
});
