import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { MenuComponent } from './menu';
import { RegraNegocioService } from '../../services/regra-negocio.service';
import { of } from 'rxjs';

@Component({ template: '' })
class MenuTestPage {}

describe('MenuComponent', () => {
  let fixture: ComponentFixture<MenuComponent>;
  const auth = jasmine.createSpyObj<AuthService>('AuthService', ['isLoggedIn', 'isAdmin', 'logout']);
  let viewport: { matches: boolean; addEventListener: jasmine.Spy; removeEventListener: jasmine.Spy };

  beforeEach(async () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(false);
    viewport = { matches: false, addEventListener: jasmine.createSpy(), removeEventListener: jasmine.createSpy() };
    spyOn(window, 'matchMedia').and.returnValue(viewport as unknown as MediaQueryList);
    await TestBed.configureTestingModule({
      imports: [MenuComponent],
      providers: [provideRouter([
        { path: 'login', component: MenuTestPage }, { path: 'dashboard', component: MenuTestPage },
      ]), { provide: AuthService, useValue: auth },
      { provide: RegraNegocioService, useValue: { carregar: () => of([]), estaAtiva: () => true } }],
    }).compileComponents();
    fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
  });

  it('starts expanded on desktop for an authenticated session', () => {
    fixture.destroy();
    viewport.matches = true;
    fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#main-menu').getAttribute('aria-hidden')).toBe('false');
    expect(fixture.nativeElement.querySelector('.ym-menu-trigger').getAttribute('aria-expanded')).toBe('true');
  });

  it('opens the desktop sidebar after login when the menu was created as a guest', async () => {
    fixture.destroy();
    viewport.matches = true;
    auth.isLoggedIn.and.returnValue(false);
    fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    auth.isLoggedIn.and.returnValue(true);
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#main-menu').getAttribute('aria-hidden')).toBe('false');
  });

  it('shows exactly the six primary destinations in the vertical drawer', () => {
    const links = Array.from(fixture.nativeElement.querySelectorAll('#main-menu .ym-app-drawer__nav a')) as HTMLAnchorElement[];
    const hrefs = links.map(link => link.getAttribute('href'));
    expect(hrefs).toEqual(['/dashboard', '/receitas', '/despesas', '/investimento', '/metas', '/openfinance']);
  });

  it('shows public landing anchors alongside sign-in and account creation', () => {
    fixture.destroy();
    auth.isLoggedIn.and.returnValue(false);
    fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    const guestMenu = fixture.nativeElement.querySelector('#guest-menu') as HTMLElement;
    const links = Array.from(guestMenu.querySelectorAll('a')).map((link: unknown) => (link as HTMLAnchorElement).getAttribute('href'));
    expect(links).toEqual(['#como-funciona', '#seguranca', '/login', '/cadastro']);
  });

  it('opens the responsive guest menu and closes it after choosing an anchor', () => {
    fixture.destroy();
    auth.isLoggedIn.and.returnValue(false);
    fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.ym-menu-trigger') as HTMLButtonElement;
    const menu = fixture.nativeElement.querySelector('#guest-menu') as HTMLElement;
    expect(menu.classList.contains('ym-menu--open')).toBeFalse();
    trigger.click();
    fixture.detectChanges();
    expect(menu.classList.contains('ym-menu--open')).toBeTrue();
    (menu.querySelector('a[href="#como-funciona"]') as HTMLAnchorElement).click();
    fixture.detectChanges();
    expect(menu.classList.contains('ym-menu--open')).toBeFalse();
  });

  it('shows the user list only to an administrator', () => {
    expect(fixture.nativeElement.querySelector('a[href="/admin/usuarios"]')).toBeNull();
    auth.isAdmin.and.returnValue(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#main-menu .ym-app-drawer__nav a[href="/admin/usuarios"]')?.textContent).toContain('Usuários');
  });

  it('has one explicit logout action', () => {
    expect(fixture.nativeElement.querySelectorAll('[data-testid="logout"]')).toHaveSize(1);
    expect(fixture.nativeElement.querySelectorAll('[data-testid="mobile-logout"]')).toHaveSize(1);
  });

  it('keeps global actions in the top bar and out of the destination drawer', () => {
    const actions = fixture.nativeElement.querySelector('.ym-topbar__actions') as HTMLElement;
    const drawer = fixture.nativeElement.querySelector('#main-menu') as HTMLElement;
    expect(actions.querySelector('.ym-topbar__icon-action')?.getAttribute('aria-label')).toMatch(/valores/i);
    expect(actions.querySelector('.ym-theme-toggle--icon-only')).not.toBeNull();
    expect(actions.querySelector('a[href="/configuracao"]')?.textContent).toContain('Configurações');
    expect(actions.querySelector('[data-testid="logout"]')?.textContent).toContain('Sair');
    expect(drawer.querySelector('a[href="/configuracao"]')).not.toBeNull();
    expect(drawer.querySelector('[data-testid="mobile-logout"]')).not.toBeNull();
  });

  it('exposes the primary mobile destinations', () => {
    const mobileNav = fixture.nativeElement.querySelector('.ym-mobile-nav') as HTMLElement;
    const hrefs = Array.from(mobileNav.querySelectorAll('a')).map((link: unknown) => (link as HTMLAnchorElement).getAttribute('href'));
    expect(hrefs).toEqual(['/dashboard', '/receitas', '/despesas', '/investimento', '/metas']);
    spyOn(TestBed.inject(RegraNegocioService), 'estaAtiva').and.returnValue(false);
    fixture.detectChanges();
    expect(mobileNav.querySelector('a[href="/metas"]')).toBeNull();
    expect(mobileNav.querySelectorAll('a')).toHaveSize(4);
  });

  it('closes with Escape and restores focus to the mobile trigger', fakeAsync(() => {
    const trigger = fixture.nativeElement.querySelector('.ym-menu-trigger') as HTMLButtonElement;
    const menu = fixture.nativeElement.querySelector('#main-menu') as HTMLElement;
    const focusSpy = spyOn(trigger, 'focus');
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    flushMicrotasks();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(focusSpy).toHaveBeenCalled();
  }));

  it('opens a focusable mobile drawer and closes it from the backdrop', () => {
    const trigger = fixture.nativeElement.querySelector('.ym-menu-trigger') as HTMLButtonElement;
    const menu = fixture.nativeElement.querySelector('#main-menu') as HTMLElement;
    expect(menu.hasAttribute('inert')).toBeTrue();
    trigger.click();
    fixture.detectChanges();
    expect(menu.hasAttribute('inert')).toBeFalse();
    expect(menu.getAttribute('aria-hidden')).toBe('false');
    (fixture.nativeElement.querySelector('.ym-app-drawer-backdrop') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(menu.getAttribute('aria-hidden')).toBe('true');
  });
});
