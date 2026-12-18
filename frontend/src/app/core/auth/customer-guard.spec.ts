import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { customerGuard } from './auth.guards';

describe('customerGuard', () => {
  function run(auth: { signedIn: () => boolean; isAdmin: () => boolean }) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    return TestBed.runInInjectionContext(() =>
      customerGuard({} as ActivatedRouteSnapshot, { url: '/checkout' } as RouterStateSnapshot),
    );
  }

  it('lets a signed-in customer in', () => {
    expect(run({ signedIn: () => true, isAdmin: () => false })).toBe(true);
  });

  it('sends a visitor to sign in and brings them back', () => {
    const result = run({ signedIn: () => false, isAdmin: () => false }) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/sign-in?returnUrl=%2Fcheckout');
  });

  it('does not let an administrator buy', () => {
    const result = run({ signedIn: () => true, isAdmin: () => true }) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/unauthorized');
  });
});
