import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api.config';
import { fakeJwt } from '../testing';
import { AuthService, tokenExpiry } from './auth.service';

const future = () => Math.floor(Date.now() / 1000) + 3600;

describe('AuthService', () => {
  let http: HttpTestingController;
  const make = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }]
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  };

  beforeEach(() => localStorage.clear());

  it('starts logged out', () => {
    expect(make().isLoggedIn()).toBe(false);
  });

  it('login posts the credentials, then stores the token', () => {
    const auth = make();
    const token = fakeJwt(future());
    auth.login('a@example.com', 'secret pass').subscribe();
    const req = http.expectOne('/api/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@example.com', password: 'secret pass' });
    req.flush({ token });
    expect(auth.isLoggedIn()).toBe(true);
    expect(localStorage.getItem('travlr-token')).toBe(token);
  });

  it('a failed login stores nothing', () => {
    const auth = make();
    auth.login('a@example.com', 'wrong').subscribe({ error: () => {} });
    http.expectOne('/api/login').flush({ message: 'Incorrect email or password' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('travlr-token')).toBeNull();
  });

  it('logout clears the token', () => {
    localStorage.setItem('travlr-token', fakeJwt(future()));
    const auth = make();
    expect(auth.isLoggedIn()).toBe(true);
    auth.logout();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('travlr-token')).toBeNull();
  });

  it('a saved token survives a reload, but an expired or garbage one does not count', () => {
    localStorage.setItem('travlr-token', fakeJwt(Math.floor(Date.now() / 1000) - 10));
    expect(make().isLoggedIn()).toBe(false);
    TestBed.resetTestingModule();
    localStorage.setItem('travlr-token', 'garbage');
    expect(make().isLoggedIn()).toBe(false);
  });

  it('reads the expiry from a token and copes with junk', () => {
    expect(tokenExpiry(fakeJwt(1234))).toBe(1234000);
    expect(tokenExpiry('nope')).toBeNull();
  });
});
