import { isAuthRoute } from './app';

describe('isAuthRoute', () => {
  it('recognizes every public account-access route', () => {
    expect(isAuthRoute('/login')).toBeTrue();
    expect(isAuthRoute('/cadastro')).toBeTrue();
    expect(isAuthRoute('/recuperar-senha')).toBeTrue();
    expect(isAuthRoute('/redefinir-senha?token=test')).toBeTrue();
  });

  it('does not treat the landing page or financial routes as access pages', () => {
    expect(isAuthRoute('/')).toBeFalse();
    expect(isAuthRoute('/dashboard')).toBeFalse();
  });
});
