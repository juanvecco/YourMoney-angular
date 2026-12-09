import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CadastroPageComponent } from './cadastro-page';
import { AuthService } from '../../../services/auth.service';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';

describe('CadastroPageComponent', () => {
  let fixture: ComponentFixture<CadastroPageComponent>;
  let component: CadastroPageComponent;
  let auth: jasmine.SpyObj<AuthService>;
  let navigate: jasmine.Spy;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'register', 'getExternalMethods', 'validateInvite', 'completeExternalLogin', 'startExternalLogin'
    ]);
    auth.getExternalMethods.and.returnValue(of({ google: false, apple: false }));
    await TestBed.configureTestingModule({
      imports: [CadastroPageComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: FunnelTelemetryService, useValue: { enabled: true, visitorId: 'visitor-id', flowId: 'flow-id', beginSignup: jasmine.createSpy('beginSignup'), track: jasmine.createSpy('track'), abandon: jasmine.createSpy('abandon') } },
        provideRouter([])
      ]
    }).compileComponents();
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(CadastroPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function fillRequired(): void {
    component.form.patchValue({
      nome: 'Maria Silva', email: 'maria@example.com', senha: 'Senha123', senhaConfirmacao: 'Senha123'
    });
    component.termsAccepted = true;
  }

  it('shows one short path without requiring goal or referral source', () => {
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Crie sua conta');
    expect(TestBed.inject(FunnelTelemetryService).beginSignup).toHaveBeenCalled();
    expect(page.querySelector('#cadastroNomeCompleto')).toBeTruthy();
    expect(page.querySelector('#cadastroEmail')).toBeTruthy();
    expect(page.textContent).not.toContain('Passo 1 de 5');
    expect(component.form.get('objetivoInicial')).toBeNull();
    expect(page.querySelector<HTMLSelectElement>('#cadastroOrigem')?.value).toBe('');
    expect(page.querySelector('a[href=""]')).toBeNull();
  });

  it('requires explicit terms and privacy acceptance before creating an account', () => {
    fillRequired();
    component.termsAccepted = false;
    component.onSubmit();
    fixture.detectChanges();
    expect(auth.register).not.toHaveBeenCalled();
    expect(component.termsTouched).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Aceite os termos e a política para continuar.');
  });

  it('creates email account with skipped questions and opens dashboard', () => {
    fillRequired();
    auth.register.and.returnValue(of({
      accessToken: 'token', expiresIn: 900,
      usuarioToken: { id: 'user-id', nome: 'Maria Silva', email: 'maria@example.com', claims: [] }
    }));
    component.onSubmit();
    expect(auth.register).toHaveBeenCalledWith(jasmine.objectContaining({
      nome: 'Maria Silva', email: 'maria@example.com', origemConhecimento: undefined,
      visitorId: 'visitor-id', flowId: 'flow-id'
    }));
    const payload = auth.register.calls.mostRecent().args[0];
    expect(payload.objetivoInicial).toBeUndefined();
    expect(payload.objetivosIniciais).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(payload, 'termsAccepted')).toBeFalse();
    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('preserves explicit refusal as distinct from an unanswered source', () => {
    fillRequired();
    component.origemConhecimento = 'prefiro-nao-responder';
    auth.register.and.returnValue(throwError(() => ({ error: { mensagem: 'Falha temporária.' } })));
    component.onSubmit();
    expect(auth.register.calls.mostRecent().args[0].origemConhecimento).toBe('prefiro-nao-responder');
    expect(component.error).toContain('Falha temporária');
    expect(component.form.controls['email'].value).toBe('maria@example.com');
  });

  it('omits visitor identifiers when collection is disabled', () => {
    (TestBed.inject(FunnelTelemetryService) as any).enabled = false;
    fillRequired();
    auth.register.and.returnValue(throwError(() => ({ error: { mensagem: 'Falha temporária.' } })));
    component.onSubmit();
    const payload = auth.register.calls.mostRecent().args[0];
    expect(payload.visitorId).toBeUndefined();
    expect(payload.flowId).toBeUndefined();
  });

  it('validates invite and returns focus to the registration heading', fakeAsync(() => {
    component.chooseInvite();
    fixture.detectChanges();
    tick();
    expect(document.activeElement?.textContent).toContain('Você recebeu um convite?');
    component.conviteDigitado = 'INVITE';
    auth.validateInvite.and.returnValue(of({ valido: true }));
    component.applyInvite();
    expect(component.codigoConvite).toBe('INVITE');
    expect(component.step).toBe('email');
    auth.validateInvite.and.returnValue(of({ valido: false, motivo: 'Convite expirado.' }));
    component.conviteDigitado = 'EXPIRED';
    component.applyInvite();
    expect(component.codigoConvite).toBe('');
    expect(component.conviteErro).toContain('expirado');
  }));

  it('shows only available external methods and requires a name', () => {
    component.methods = { google: true, apple: false };
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Criar com Google');
    expect(page.textContent).not.toContain('Criar com Apple');
    component.startExternal('google');
    expect(auth.startExternalLogin).not.toHaveBeenCalled();
    component.form.controls['nome'].setValue('Maria');
    component.termsAccepted = true;
    component.startExternal('google');
    expect(auth.startExternalLogin).toHaveBeenCalledWith('google', jasmine.objectContaining({ nome: 'Maria' }));
  });

  it('requires terms acceptance before creating an external account', () => {
    component.methods = { google: true, apple: false };
    component.form.controls['nome'].setValue('Maria');
    component.startExternal('google');
    expect(auth.startExternalLogin).not.toHaveBeenCalled();
    expect(component.termsTouched).toBeTrue();
    expect(component.validationSummary[0]).toContain('Termos de Uso');
  });

  it('offers login and recovery when the email is already registered', () => {
    fillRequired();
    auth.register.and.returnValue(throwError(() => ({ error: { errors: { Mensagens: [
      'Este e-mail já tem uma conta. Entre com e-mail e senha; se esqueceu sua senha, recupere o acesso.'
    ] } } })));
    component.onSubmit();
    fixture.detectChanges();
    expect(component.accountAlreadyExists).toBeTrue();
    expect(fixture.nativeElement.querySelector('a[routerlink="/login"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[routerlink="/recuperar-senha"]')).toBeTruthy();
  });
});
