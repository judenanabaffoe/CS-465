import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authGuard } from './auth.guard';
import { fakeAuth } from '../testing';

describe('authGuard', () => {
  const run = (loggedIn: boolean) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: fakeAuth(loggedIn) }] });
    return TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
  };

  it('lets a signed-in user through', () => {
    expect(run(true)).toBe(true);
  });

  it('sends a signed-out visitor to /login', () => {
    const result = run(false);
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
  });
});
