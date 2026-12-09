import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { RedefinirSenhaPageComponent } from './redefinir-senha-page';

describe('RedefinirSenhaPageComponent', () => {
  it('loads the encoded-link fields and validates matching passwords', async () => {
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['resetPassword']);
    auth.resetPassword.and.returnValue(of({ mensagem: 'Senha redefinida.' }));
    const query = new Map([['email', 'maria@example.com'], ['token', 'token-temporario']]);
    await TestBed.configureTestingModule({
      imports: [RedefinirSenhaPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query.get(key) ?? null } } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RedefinirSenhaPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.ngOnInit();
    component.form.patchValue({ senha: 'NovaSenha123', senhaConfirmacao: 'diferente' });
    expect(component.form.hasError('passwordsMismatch')).toBeTrue();
    component.form.patchValue({ senhaConfirmacao: 'NovaSenha123' });
    component.redefinir();
    expect(auth.resetPassword).toHaveBeenCalled();
    expect(component.concluido).toBeTrue();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.public-auth-layout')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Senha redefinida com sucesso');
  });

  it('shows the invalid-link recovery path when the token is missing', async () => {
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['resetPassword']);
    const query = new Map<string, string>();
    await TestBed.configureTestingModule({
      imports: [RedefinirSenhaPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query.get(key) ?? null } } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RedefinirSenhaPageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Este link não possui um token válido');
    expect(fixture.nativeElement.querySelector('a[routerlink="/recuperar-senha"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('button[type="submit"]')?.disabled).toBeTrue();
  });

  it('offers a new recovery link when the reset token is expired or rejected', async () => {
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['resetPassword']);
    auth.resetPassword.and.returnValue(throwError(() => new Error('token inválido')));
    const query = new Map([['email', 'maria@example.com'], ['token', 'token-expirado']]);
    await TestBed.configureTestingModule({
      imports: [RedefinirSenhaPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query.get(key) ?? null } } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RedefinirSenhaPageComponent);
    fixture.detectChanges();
    fixture.componentInstance.form.patchValue({ senha: 'Senha123', senhaConfirmacao: 'Senha123' });
    fixture.componentInstance.redefinir();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('expirou');
    expect(fixture.nativeElement.querySelector('a[routerlink="/recuperar-senha"]')).not.toBeNull();
  });
});
