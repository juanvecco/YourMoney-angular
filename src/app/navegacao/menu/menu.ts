import { secoesInvestimento } from '../../components/investimento/secoes';
import { Component, DestroyRef, ElementRef, HostListener, Optional, ViewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ThemeToggleComponent } from '../../components/shared/theme-toggle/theme-toggle';
import { FinancialVisibilityService } from '../../services/financial-visibility.service';
import { RegraNegocioService } from '../../services/regra-negocio.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, ThemeToggleComponent],
  templateUrl: './menu.html',
  styleUrls: ['./menu.scss']
})
export class MenuComponent {
  @ViewChild('menuTrigger') private menuTrigger?: ElementRef<HTMLButtonElement>;
  readonly secoes = secoesInvestimento.filter(secao => secao.habilitada);
  investimentosAbertos = false;
  menuOpen = false;
  private wasLoggedIn = false;
  private readonly desktopViewport = typeof matchMedia === 'function' ? matchMedia('(min-width: 981px)') : undefined;

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
    readonly financialVisibility: FinancialVisibilityService,
    destroyRef: DestroyRef,
    @Optional() private readonly regras: RegraNegocioService | null = null,
  ) {
    this.wasLoggedIn = this.isLoggedIn();
    if (this.wasLoggedIn) this.regras?.carregar().subscribe({ error: () => {} });
    this.menuOpen = this.wasLoggedIn && !!this.desktopViewport?.matches;
    const onViewportChange = (event: MediaQueryListEvent) => {
      this.menuOpen = this.isLoggedIn() && event.matches;
    };
    this.desktopViewport?.addEventListener('change', onViewportChange);
    destroyRef.onDestroy(() => this.desktopViewport?.removeEventListener('change', onViewportChange));
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd), takeUntilDestroyed(destroyRef),
    ).subscribe(event => {
      this.investimentosAbertos = /^\/investimento(?:[/?#]|$)/.test(event.urlAfterRedirects);
      const loggedIn = this.isLoggedIn();
      if (loggedIn !== this.wasLoggedIn) {
        this.menuOpen = loggedIn && !!this.desktopViewport?.matches;
        this.wasLoggedIn = loggedIn;
        if (loggedIn) this.regras?.carregar().subscribe({ error: () => {} });
      }
    });
  }

  isLoggedIn(): boolean { return this.authService.isLoggedIn(); }
  isAdmin(): boolean { return this.authService.isAdmin(); }
  regraAtiva(codigo: string): boolean { return this.regras?.estaAtiva(codigo) ?? true; }
  secaoDisponivel(regras: string[] = []): boolean { return regras.every(codigo => this.regraAtiva(codigo)); }
  closeMenu(restoreFocus = false): void {
    const focusTarget = restoreFocus ? this.menuTrigger?.nativeElement : undefined;
    this.menuOpen = false;
    focusTarget?.focus();
  }
  toggleMenu(): void { this.menuOpen = !this.menuOpen; }
  onNavigate(): void {
    if (!this.isLoggedIn() || !this.desktopViewport?.matches) this.closeMenu();
  }
  toggleFinancialValues(): void { this.financialVisibility.toggle(); }

  @HostListener('document:keydown.escape', ['$event'])
  onMenuKeydown(event: Event): void {
    if (!this.menuOpen) return;
    event.preventDefault();
    this.closeMenu(true);
  }

  async logout(): Promise<void> {
    this.closeMenu();
    this.authService.logout();
    await this.router.navigate(['/login']);
  }
}
