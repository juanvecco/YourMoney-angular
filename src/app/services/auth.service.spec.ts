import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';
import { FinancialNavigationContextService } from './financial-navigation-context.service';
import { ThemeService } from './theme.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('removes only local authentication keys on logout', () => {
    localStorage.setItem('access_token', 'token');
    localStorage.setItem('expires_at', String(Date.now() + 10000));
    localStorage.setItem('user_email', 'user@example.com');
    localStorage.setItem('username', 'legacy-user');
    localStorage.setItem('user_roles', '["Admin"]');
    localStorage.setItem('financial_filter', '2026-05');
    localStorage.setItem('ym_theme_v1', 'dark');
    const context = TestBed.inject(FinancialNavigationContextService);
    context.setPeriod('2022-01');

    service.logout();

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('expires_at')).toBeNull();
    expect(localStorage.getItem('user_email')).toBeNull();
    expect(localStorage.getItem('username')).toBeNull();
    expect(localStorage.getItem('user_roles')).toBeNull();
    expect(localStorage.getItem('financial_filter')).toBe('2026-05');
    expect(localStorage.getItem('ym_theme_v1')).toBe('dark');
    expect(context.period().key).not.toBe('2022-01');
    expect(TestBed.inject(ThemeService)).toBeTruthy();
  });

  it('treats missing or partial local authentication state as logged out', () => {
    localStorage.setItem('access_token', 'token-without-expiration');

    expect(service.isLoggedIn()).toBeFalse();
  });

  it('requests and completes password recovery without storing reset secrets', () => {
    service.requestPasswordReset({ email: 'maria@example.com' }).subscribe();
    const request = httpMock.expectOne(`${environment.apiUrl}/identidade/esqueci-minha-senha`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'maria@example.com' });
    request.flush({ mensagem: 'Se a conta existir, enviaremos as instruções.' });

    service.resetPassword({
      email: 'maria@example.com', token: 'segredo-temporario',
      senha: 'NovaSenha123', senhaConfirmacao: 'NovaSenha123',
    }).subscribe();
    const reset = httpMock.expectOne(`${environment.apiUrl}/identidade/resetar-senha`);
    expect(reset.request.method).toBe('POST');
    reset.flush({ mensagem: 'Senha redefinida.' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('reset_token')).toBeNull();
  });

  it('uses credentialed account-link requests and posts only to the fixed continuation path', () => {
    service.prepareGoogleLink('Senha123!').subscribe();
    const prepare = httpMock.expectOne(`${environment.apiUrl}/identidade/vincular/google/preparar`);
    expect(prepare.request.body).toEqual({ senhaAtual: 'Senha123!' });
    expect(prepare.request.withCredentials).toBeTrue();
    prepare.flush({ success: true, data: { continuationPath: '/api/identidade/externo/vincular/google/iniciar' } });

    const submit = spyOn(HTMLFormElement.prototype, 'submit').and.stub();
    service.startGoogleLink('/api/identidade/externo/vincular/google/iniciar');
    const form = document.body.querySelector('form') as HTMLFormElement;
    expect(form.action).toBe(new URL('/api/identidade/externo/vincular/google/iniciar', new URL(environment.apiUrl, window.location.origin)).toString());
    expect(submit).toHaveBeenCalled();
    form.remove();
  });

  it('stores authentication data returned by registration', () => {
    service.register({
      nome: 'Maria Silva',
      objetivoInicial: 'gastos',
      email: 'maria@example.com',
      senha: 'Senha123',
      senhaConfirmacao: 'Senha123'
    }).subscribe(auth => {
      expect(auth.usuarioToken.email).toBe('maria@example.com');
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/identidade/nova-conta`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.nome).toBe('Maria Silva');
    request.flush({
      success: true,
      data: {
        accessToken: 'new-token',
        expiresIn: 900,
        usuarioToken: {
          id: 'user-id',
          nome: 'Maria Silva',
          email: 'maria@example.com',
          claims: []
        }
      }
    });

    expect(localStorage.getItem('access_token')).toBe('new-token');
    expect(localStorage.getItem('user_email')).toBe('maria@example.com');
    expect(localStorage.getItem('username')).toBe('Maria Silva');
  });

  it('reads and clears optional goals through authenticated identity endpoints', () => {
    let read: string[] = ['unexpected'];
    service.getOnboardingGoals().subscribe(response => read = response.objetivosIniciais);
    const get = httpMock.expectOne(`${environment.apiUrl}/identidade/objetivos`);
    expect(get.request.method).toBe('GET');
    get.flush({ success: true, data: { objetivosIniciais: [] } });
    expect(read).toEqual([]);

    let saved: string[] = ['unexpected'];
    service.updateOnboardingGoals([]).subscribe(response => saved = response.objetivosIniciais);
    const put = httpMock.expectOne(`${environment.apiUrl}/identidade/objetivos`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ objetivosIniciais: [] });
    put.flush({ success: true, data: { objetivosIniciais: [] } });
    expect(saved).toEqual([]);
  });

  it('stores login session values in the current browser origin storage', () => {
    service.login({
      email: 'local@example.com',
      senha: 'Senha123'
    }).subscribe(auth => {
      expect(auth.usuarioToken.email).toBe('local@example.com');
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/identidade/autenticar`);
    expect(request.request.method).toBe('POST');
    request.flush({
      success: true,
      data: {
        accessToken: 'origin-local-token',
        expiresIn: 900,
        usuarioToken: {
          id: 'local-user-id',
          nome: 'Local User',
          email: 'local@example.com',
          claims: []
        }
      }
    });

    expect(localStorage.getItem('access_token')).toBe('origin-local-token');
    expect(localStorage.getItem('expires_at')).not.toBeNull();
    expect(localStorage.getItem('user_email')).toBe('local@example.com');
    expect(localStorage.getItem('username')).toBe('Local User');
  });

  it('shows administrator access only when the current session carries the role', () => {
    service.login({ email: 'admin@example.com', senha: 'Senha123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/identidade/autenticar`).flush({
      success: true,
      data: {
        accessToken: 'admin-token', expiresIn: 900,
        usuarioToken: { id: 'admin-id', nome: 'Admin', email: 'admin@example.com', roles: ['Admin'], claims: [] }
      }
    });
    expect(service.isAdmin()).toBeTrue();
    service.logout();
    expect(service.isAdmin()).toBeFalse();
  });

  it('recognizes the administrator claim in a session created by an older client', () => {
    const payload = btoa(JSON.stringify({ sub: 'admin-id', role: 'Admin' }))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem('access_token', `header.${payload}.signature`);
    localStorage.setItem('expires_at', String(Date.now() + 10000));
    expect(service.isAdmin()).toBeTrue();
  });

  it('replaces stale authentication data returned by a previous user on login', () => {
    localStorage.setItem('access_token', 'old-token');
    localStorage.setItem('expires_at', String(Date.now() + 10000));
    localStorage.setItem('user_email', 'old@example.com');
    localStorage.setItem('username', 'Old User');

    service.login({
      email: 'juanvecco@gmail.com',
      senha: 'Senha123'
    }).subscribe(auth => {
      expect(auth.accessToken).toBe('fresh-token');
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/identidade/autenticar`);
    expect(request.request.method).toBe('POST');
    request.flush({
      success: true,
      data: {
        accessToken: 'fresh-token',
        expiresIn: 900,
        usuarioToken: {
          id: '3c3e04ec-651e-4de3-8e7a-5dc6f47c2a10',
          nome: 'Juan',
          email: 'juanvecco@gmail.com',
          claims: []
        }
      }
    });

    expect(localStorage.getItem('access_token')).toBe('fresh-token');
    expect(localStorage.getItem('user_email')).toBe('juanvecco@gmail.com');
    expect(localStorage.getItem('username')).toBe('Juan');
  });

  it('clears stale username when the latest login does not return one', () => {
    localStorage.setItem('username', 'Old User');

    service.login({
      email: 'user@example.com',
      senha: 'Senha123'
    }).subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/identidade/autenticar`);
    request.flush({
      success: true,
      data: {
        accessToken: 'token-without-name',
        expiresIn: 900,
        usuarioToken: {
          id: 'user-id',
          nome: '',
          email: 'user@example.com',
          claims: []
        }
      }
    });

    expect(localStorage.getItem('access_token')).toBe('token-without-name');
    expect(localStorage.getItem('user_email')).toBe('user@example.com');
    expect(localStorage.getItem('username')).toBe('');
  });
});
