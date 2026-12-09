import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { of, Subject } from 'rxjs';
import { throwError } from 'rxjs';
import { LoginPageComponent } from './login-page';

describe('LoginPageComponent', () => {
  it('associates accessible labels with login controls', async () => {
    const externalLogin = jasmine.createSpy('startExistingExternalLogin');
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: {
        login: jasmine.createSpy('login'), getExternalMethods: () => of({ google: false, apple: false }),
        startExistingExternalLogin: externalLogin
      } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('label[for="loginEmail"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('label[for="loginSenha"]')).toBeTruthy();
    fixture.componentInstance.methods = { google: true, apple: false };
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.external-login-button').click();
    expect(externalLogin).toHaveBeenCalledOnceWith('google');
  });

  it('guides an unlinked Google login to the existing account and password recovery', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ externo: 'google-nao-vinculado' }) } } },
        { provide: AuthService, useValue: {
          login: jasmine.createSpy('login'), getExternalMethods: () => of({ google: true, apple: false }),
          startExistingExternalLogin: jasmine.createSpy('startExistingExternalLogin')
        } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('entre por eles primeiro');
    expect(fixture.nativeElement.textContent).toContain('conectar o Google');
    expect(fixture.nativeElement.querySelector('a[routerlink="/recuperar-senha"]')).toBeTruthy();
  });

  it('marks required fields and toggles password visibility', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: {
        login: jasmine.createSpy('login'), getExternalMethods: () => of({ google: false, apple: false }),
        startExistingExternalLogin: jasmine.createSpy('startExistingExternalLogin')
      } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();
    expect(fixture.componentInstance.form.controls['email'].touched).toBeTrue();
    expect(fixture.componentInstance.validationSummary).toContain('Preencha o campo Senha.');
    expect(fixture.nativeElement.querySelector('.alert-error[role="alert"]')).not.toBeNull();
    fixture.componentInstance.togglePasswordVisibility();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#loginSenha') as HTMLInputElement).type).toBe('text');
  });

  it('shows a pending state and disables submit until authentication completes', async () => {
    const response = new Subject<{ accessToken: string }>();
    const auth = {
      login: jasmine.createSpy('login').and.returnValue(response),
      getExternalMethods: () => of({ google: false, apple: false }),
      startExistingExternalLogin: jasmine.createSpy('startExistingExternalLogin'),
    };
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.componentInstance.form.setValue({ email: 'maria@example.com', senha: 'Senha123' });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();
    expect(fixture.componentInstance.loading).toBeTrue();
    expect((fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBeTrue();
    response.next({ accessToken: 'token' });
    response.complete();
    fixture.detectChanges();
    expect(fixture.componentInstance.loading).toBeFalse();
    expect(navigate).toHaveBeenCalled();
  });

  it('keeps the form values on access error and returns to a safe requested page', async () => {
    const auth = {
      login: jasmine.createSpy('login').and.returnValues(
        throwError(() => ({ error: { message: 'Acesso negado.' } })),
        of({ accessToken: 'token' }),
      ),
      getExternalMethods: () => of({ google: false, apple: false }),
      startExistingExternalLogin: jasmine.createSpy('startExistingExternalLogin'),
    };
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ returnUrl: '/investimento' }) } } },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.form.setValue({ email: 'maria@example.com', senha: 'senha' });
    component.onSubmit();
    expect(component.error).toContain('Acesso negado');
    expect(component.form.controls['email'].value).toBe('maria@example.com');
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    component.onSubmit();
    expect(navigate).toHaveBeenCalledWith('/investimento');
  });

  it('falls back to the dashboard for an external return URL', async () => {
    const auth = {
      login: jasmine.createSpy('login').and.returnValue(of({ accessToken: 'token' })),
      getExternalMethods: () => of({ google: false, apple: false }),
      startExistingExternalLogin: jasmine.createSpy('startExistingExternalLogin'),
    };
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ returnUrl: '//example.com' }) } } },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.componentInstance.form.setValue({ email: 'maria@example.com', senha: 'senha' });
    fixture.componentInstance.onSubmit();
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });
});
