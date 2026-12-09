import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ExternalMethods, ReferralSource } from '../../../models/auth.model';
import { environment } from '../../../../environments/environment';
import { FunnelTelemetryService } from '../../../services/funnel-telemetry.service';
import { PublicAuthLayoutComponent } from '../../auth/public-auth-layout/public-auth-layout';

type Step = 'email' | 'invite';

@Component({
  selector: 'app-cadastro-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, PublicAuthLayoutComponent],
  templateUrl: './cadastro-page.html',
  styleUrls: ['./cadastro-page.css']
})
export class CadastroPageComponent implements OnInit {
  readonly privacyUrl = environment.privacyUrl;
  readonly termsUrl = environment.termsUrl;
  readonly sources: { value: ReferralSource; label: string; icon: string }[] = [
    { value: 'instagram', label: 'Instagram', icon: 'bi-instagram' },
    { value: 'google-play', label: 'Google Play', icon: 'bi-google-play' },
    { value: 'amigo-familiar', label: 'Amigo ou familiar', icon: 'bi-people-fill' },
    { value: 'tiktok', label: 'TikTok', icon: 'bi-tiktok' },
    { value: 'google', label: 'Google', icon: 'bi-google' },
    { value: 'facebook', label: 'Facebook', icon: 'bi-facebook' },
    { value: 'youtube', label: 'YouTube', icon: 'bi-youtube' },
    { value: 'linkedin', label: 'LinkedIn', icon: 'bi-linkedin' },
    { value: 'outro', label: 'Outro lugar', icon: 'bi-chat-dots' },
    { value: 'prefiro-nao-responder', label: 'Prefiro não responder', icon: 'bi-dash-circle' }
  ];

  form: FormGroup;
  step: Step = 'email';
  methods: ExternalMethods = { google: false, apple: false };
  origemConhecimento: ReferralSource | '' = '';
  codigoConvite = '';
  conviteDigitado = '';
  conviteValidando = false;
  conviteErro = '';
  loading = false;
  error: string | null = null;
  validationSummary: string[] = [];
  accountAlreadyExists = false;
  showPassword = false;
  showPasswordConfirmation = false;
  termsAccepted = false;
  termsTouched = false;
  private accountCreated = false;
  private externalHandoff = false;

  constructor(
    private readonly fb: FormBuilder,
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly funnel: FunnelTelemetryService
  ) {
    this.form = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email]],
      senha: ['', [Validators.required, Validators.minLength(6)]],
      senhaConfirmacao: ['', Validators.required]
    }, { validators: this.passwordsMatch });
  }

  ngOnInit(): void {
    const external = this.route.snapshot.queryParamMap.get('externo');
    if (external !== 'concluido') {
      if (!external) {
        this.funnel.beginSignup();
        this.funnel.track('signup_started');
        this.funnel.track('signup_step_view', { step: 'credentials' });
      }
    }
    this.authService.getExternalMethods().subscribe({
      next: methods => this.methods = methods,
      error: () => this.methods = { google: false, apple: false }
    });
    const code = this.route.snapshot.queryParamMap.get('convite');
    if (code) {
      this.conviteDigitado = code;
      this.validateInvite(code);
    }
    if (external === 'concluido') {
      this.step = 'email';
      this.loading = true;
      this.authService.completeExternalLogin().subscribe({
        next: () => { this.accountCreated = true; this.markSignupSession(); this.router.navigate(['/dashboard']); },
        error: () => {
          this.loading = false;
          this.error = 'Não foi possível concluir o acesso. Tente novamente.';
        }
      });
    } else if (external === 'erro') {
      this.step = 'email';
      this.error = 'Não foi possível entrar com essa conta. Escolha outro método ou tente novamente.';
    } else if (external === 'conta-existente') {
      this.step = 'email';
      this.accountAlreadyExists = true;
      this.error = 'Este e-mail já tem uma conta. Entre nela com e-mail e senha; depois, conecte o Google em Configurações > Segurança e acesso.';
    }
  }

  chooseInvite(): void { this.moveTo('invite'); }
  moveToMethod(): void { this.moveTo('email'); }

  @HostListener('window:pagehide')
  onPageHide(): void {
    if (!this.accountCreated && !this.externalHandoff) this.funnel.abandon('credentials');
  }

  startExternal(provider: 'google' | 'apple'): void {
    if (!this.methods[provider] || this.loading) return;
    if (!this.termsAccepted) {
      this.termsTouched = true;
      this.validationSummary = ['Leia e aceite os Termos de Uso e a Política de Privacidade.'];
      this.funnel.track('signup_validation_error', { step: 'credentials', method: provider });
      return;
    }
    const name = this.form.controls['nome'];
    name.setValue(String(name.value || '').trim());
    if (name.invalid) { name.markAsTouched(); this.validationSummary = ['Informe seu nome antes de continuar.']; this.funnel.track('signup_validation_error', { step: 'credentials', method: provider }); return; }
    this.funnel.track('signup_step_completed', { step: 'credentials', method: provider });
    this.externalHandoff = true;
    this.authService.startExternalLogin(provider, {
      nome: String(this.form.controls['nome'].value).trim(),
      origemConhecimento: this.origemConhecimento || undefined,
      codigoConvite: this.codigoConvite || undefined,
      visitorId: this.funnel.enabled ? this.funnel.visitorId : undefined,
      flowId: this.funnel.enabled ? this.funnel.flowId : undefined
    });
  }

  applyInvite(): void {
    const entered = this.conviteDigitado.trim();
    let code = entered;
    if (/^https?:\/\//i.test(entered)) {
      try { code = new URL(entered).searchParams.get('convite') || ''; }
      catch { code = ''; }
    }
    this.validateInvite(code);
  }

  private validateInvite(code: string): void {
    this.conviteErro = '';
    if (!code) { this.conviteErro = 'Informe o código do convite.'; return; }
    this.conviteValidando = true;
    this.authService.validateInvite(code).subscribe({
      next: result => {
        this.conviteValidando = false;
        if (result.valido) {
          this.codigoConvite = code;
          this.moveTo('email');
        }
        else { this.codigoConvite = ''; this.conviteErro = result.motivo || 'Este convite não está disponível.'; }
      },
      error: () => { this.conviteValidando = false; this.conviteErro = 'Não foi possível validar o convite agora.'; }
    });
  }

  onSubmit(): void {
    if (this.loading) return;
    this.error = null;
    this.accountAlreadyExists = false;
    this.form.controls['nome'].setValue(String(this.form.controls['nome'].value || '').trim());
    if (this.form.invalid || !this.termsAccepted) {
      if (!this.termsAccepted) this.termsTouched = true;
      this.form.markAllAsTouched();
      this.validationSummary = this.collectValidationSummary();
      if (!this.termsAccepted) this.validationSummary.push('Leia e aceite os Termos de Uso e a Política de Privacidade.');
      this.funnel.track('signup_validation_error', { step: 'credentials', method: 'email' });
      return;
    }
    this.funnel.track('signup_step_completed', { step: 'credentials', method: 'email' });
    this.loading = true;
    this.validationSummary = [];
    const payload = {
      nome: String(this.form.controls['nome'].value).trim(),
      email: String(this.form.controls['email'].value).trim(),
      senha: this.form.controls['senha'].value as string,
      senhaConfirmacao: this.form.controls['senhaConfirmacao'].value as string,
      origemConhecimento: this.origemConhecimento || undefined,
      codigoConvite: this.codigoConvite || undefined,
      visitorId: this.funnel.enabled ? this.funnel.visitorId : undefined,
      flowId: this.funnel.enabled ? this.funnel.flowId : undefined
    };
    this.authService.register(payload).subscribe({
      next: () => { this.loading = false; this.accountCreated = true; this.markSignupSession(); this.router.navigate(['/dashboard']); },
      error: err => {
        this.error = this.extractErrorMessages(err).join(' ');
        this.accountAlreadyExists = this.error.toLocaleLowerCase('pt-BR').includes('já tem uma conta');
        this.loading = false;
      }
    });
  }

  togglePasswordVisibility(): void { this.showPassword = !this.showPassword; }
  togglePasswordConfirmationVisibility(): void { this.showPasswordConfirmation = !this.showPasswordConfirmation; }
  setTermsAccepted(accepted: boolean): void {
    this.termsAccepted = accepted;
    this.termsTouched = true;
    if (this.termsAccepted) this.validationSummary = this.validationSummary.filter(message => !message.startsWith('Leia e aceite'));
  }
  isInvalid(name: string): boolean { const control = this.form.get(name); return !!control && control.touched && control.invalid; }
  onFormInput(): void { this.error = null; this.validationSummary = []; this.accountAlreadyExists = false; }

  private moveTo(step: Step): void { this.step = step; this.error = null; this.validationSummary = []; setTimeout(() => document.querySelector<HTMLElement>('[data-step-heading]')?.focus()); }

  private markSignupSession(): void {
    try { sessionStorage.setItem('ym_signup_current_session', '1'); } catch { /* Armazenamento indisponível não bloqueia o acesso. */ }
  }

  private collectValidationSummary(): string[] {
    const messages: string[] = [];
    if (this.form.controls['nome'].invalid) messages.push('Informe um nome de 2 a 100 caracteres.');
    if (this.form.controls['email'].invalid) messages.push('Informe um e-mail válido.');
    if (this.form.controls['senha'].invalid) messages.push('A senha precisa ter pelo menos 6 caracteres.');
    if (this.form.controls['senhaConfirmacao'].invalid || this.form.hasError('passwordsMismatch')) messages.push('As senhas não conferem.');
    return messages;
  }

  private passwordsMatch(control: AbstractControl): { passwordsMismatch: true } | null {
    const password = control.get('senha')?.value;
    const confirmation = control.get('senhaConfirmacao')?.value;
    return password && confirmation && password !== confirmation ? { passwordsMismatch: true } : null;
  }

  private extractErrorMessages(err: any): string[] {
    const errors = err?.error?.errors;
    if (Array.isArray(errors?.Mensagens) && errors.Mensagens.length) return errors.Mensagens;
    if (errors && typeof errors === 'object') {
      const messages = Object.values(errors).flatMap(value => Array.isArray(value) ? value : [value]);
      const usable = messages.filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
      if (usable.length) return usable;
    }
    const message = err?.error?.mensagem || err?.error?.message || err?.message;
    return [typeof message === 'string' && message.trim() ? message : 'Tente novamente em instantes.'];
  }
}
