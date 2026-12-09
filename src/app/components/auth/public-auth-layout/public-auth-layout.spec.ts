import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicAuthLayoutComponent } from './public-auth-layout';

@Component({
  standalone: true,
  imports: [PublicAuthLayoutComponent],
  template: '<app-public-auth-layout brandTitle="Acesse sua conta"><h1>Entrar</h1></app-public-auth-layout>',
})
class AuthLayoutHostComponent {}

describe('PublicAuthLayoutComponent', () => {
  let fixture: ComponentFixture<AuthLayoutHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthLayoutHostComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AuthLayoutHostComponent);
    fixture.detectChanges();
  });

  it('renders the YourMoney brand panel and projected form content', () => {
    expect(fixture.nativeElement.textContent).toContain('YourMoney');
    expect(fixture.nativeElement.textContent).toContain('Acesse sua conta');
    expect(fixture.nativeElement.querySelector('.auth-form-content h1')?.textContent).toContain('Entrar');
  });

  it('keeps public links available and labels the brand panel', () => {
    expect(fixture.nativeElement.querySelector('[aria-label="Marca YourMoney"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Acessibilidade');
  });
});
