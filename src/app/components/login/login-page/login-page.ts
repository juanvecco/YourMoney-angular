import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ExternalMethods } from '../../../models/auth.model';
import { PublicAuthLayoutComponent } from '../../auth/public-auth-layout/public-auth-layout';

@Component({
    selector: 'app-login-page',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterModule,
        PublicAuthLayoutComponent,
    ],
    templateUrl: './login-page.html',
    styleUrls: ['./login-page.css']
})
export class LoginPageComponent implements OnInit {
    form: FormGroup;
    loading = false;
    error: string | null = null;
    validationSummary: string[] = [];

    showPassword = false;
    methods: ExternalMethods = { google: false, apple: false };

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private router: Router,
        private route: ActivatedRoute
    ) {
        this.form = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            senha: ['', Validators.required]
        });
    }

    onSubmit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            this.validationSummary = this.collectValidationSummary();
            return;
        }

        this.loading = true;
        this.error = null;
        this.validationSummary = [];

        const payload = {
            email: this.form.value.email,
            senha: this.form.value.senha
        };

        this.authService.login(payload).subscribe({
            next: () => {
                this.loading = false;
                const requested = this.route.snapshot.queryParamMap.get('returnUrl');
                const returnUrl = requested && requested.startsWith('/') && !requested.startsWith('//')
                    ? requested
                    : '/dashboard';
                this.router.navigateByUrl(returnUrl);
            },
            error: (err) => {
                this.error = this.extractErrorMessage(err);
                this.loading = false;
            }
        });
    }

    private extractErrorMessage(err: any): string {
        return (
            err.error?.errors?.Mensagens?.join(', ') ||
            err.error?.message ||
            err.message ||
            'Erro ao fazer login'
        );
    }

    hasError(controlName: string, errorName: string): boolean {
        const control = this.form.get(controlName);
        return !!control && control.touched && control.hasError(errorName);
    }

    isInvalid(controlName: string): boolean {
        const control = this.form.get(controlName);
        return !!control && control.invalid && control.touched;
    }

    onFormInput(): void {
        this.error = null;
        if (this.validationSummary.length) {
            this.validationSummary = this.collectValidationSummary();
        }
    }

    private collectValidationSummary(): string[] {
        const messages: string[] = [];
        const email = this.form.get('email');
        const senha = this.form.get('senha');
        if (email?.hasError('required')) messages.push('Preencha o campo E-mail.');
        else if (email?.hasError('email')) messages.push('Informe um e-mail válido.');
        if (senha?.hasError('required')) messages.push('Preencha o campo Senha.');
        return messages;
    }

    ngOnInit(): void {
        this.authService.getExternalMethods().subscribe({
            next: methods => this.methods = methods,
            error: () => this.methods = { google: false, apple: false }
        });
        const external = this.route.snapshot.queryParamMap.get('externo');
        if (external === 'concluido') {
            this.loading = true;
            this.authService.completeExternalLogin().subscribe({
                next: () => this.router.navigate(['/dashboard']),
                error: () => { this.loading = false; this.error = 'Não foi possível concluir o acesso. Tente novamente.'; }
            });
        } else if (external === 'conta-inexistente') {
            this.error = 'Este método ainda não está ligado a uma conta. Entre com o método que você já usa no YourMoney.';
        } else if (external === 'google-nao-vinculado') {
            this.error = 'Se sua conta foi criada com e-mail e senha, entre por eles primeiro. Depois, acesse Configurações > Segurança e acesso para conectar o Google. Se esqueceu a senha, use a opção de recuperação abaixo.';
        } else if (external === 'erro') {
            this.error = 'Não foi possível entrar com essa conta. Tente novamente.';
        }
    }

    startExternal(provider: 'google' | 'apple'): void {
        if (!this.methods[provider] || this.loading) return;
        this.authService.startExistingExternalLogin(provider);
    }
    togglePasswordVisibility(): void {
        this.showPassword = !this.showPassword;
    }
}
