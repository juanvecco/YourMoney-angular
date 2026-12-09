import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { HomeComponent } from './home';
import { FunnelTelemetryService } from '../../services/funnel-telemetry.service';

describe('HomeComponent', () => {
  it('renders one page heading inside the shared shell content', async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        { provide: AuthService, useValue: { isLoggedIn: () => false } },
        { provide: FunnelTelemetryService, useValue: { variant: 'control', track: jasmine.createSpy('track') } },
        provideRouter([]),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('h1')).toHaveSize(1);
    expect(fixture.nativeElement.textContent).toContain('Registre ganhos e gastos');
    expect(fixture.nativeElement.querySelector('a[href="/cadastro"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#como-funciona h2')?.textContent).toContain('Comece em três passos');
    expect(fixture.nativeElement.querySelector('#seguranca h2')?.textContent).toContain('Você escolhe como começar');
  });

  it('changes only headline and supporting text in the manual message variant', async () => {
    const funnel = { variant: 'manual_message', track: jasmine.createSpy('track') };
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        { provide: AuthService, useValue: { isLoggedIn: () => false } },
        { provide: FunnelTelemetryService, useValue: funnel },
        provideRouter([]),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Acompanhe o que entrou e saiu no seu mês.');
    expect(page.textContent).toContain('Registre receitas e despesas manualmente');
    expect(page.querySelectorAll('a[href="/cadastro"]')).toHaveSize(2);
    (page.querySelector('a[href="/cadastro"]') as HTMLElement).click();
    expect(funnel.track).toHaveBeenCalledWith('home_view');
    expect(funnel.track).toHaveBeenCalledWith('signup_cta_click');
  });
});
