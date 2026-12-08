import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API_BASE_URL } from '../api.config';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctl: HttpTestingController;
  let auth: { token: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };

  function setup(token: string | null) {
    auth = { token: vi.fn(() => token), logout: vi.fn() };
    router = { navigate: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test/api' },
        { provide: AuthService, useValue: auth }, { provide: Router, useValue: router }
      ]
    });
    http = TestBed.inject(HttpClient);
    ctl = TestBed.inject(HttpTestingController);
  }

  it('adds the bearer token to API requests', () => {
    setup('abc.def.ghi');
    http.delete('http://api.test/api/trips/X').subscribe();
    expect(ctl.expectOne('http://api.test/api/trips/X').request.headers.get('Authorization')).toBe('Bearer abc.def.ghi');
  });

  it('sends no Authorization header when logged out', () => {
    setup(null);
    http.get('http://api.test/api/trips').subscribe();
    expect(ctl.expectOne('http://api.test/api/trips').request.headers.has('Authorization')).toBe(false);
  });

  it('never sends the token to another host', () => {
    setup('abc.def.ghi');
    http.get('http://elsewhere.test/x').subscribe();
    expect(ctl.expectOne('http://elsewhere.test/x').request.headers.has('Authorization')).toBe(false);
  });

  it('a 401 on a protected call signs the user out and goes to the login page', () => {
    setup('abc.def.ghi');
    http.delete('http://api.test/api/trips/X').subscribe({ error: () => {} });
    ctl.expectOne('http://api.test/api/trips/X').flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('a 401 from the login call itself does not sign out or redirect', () => {
    setup('abc.def.ghi');
    http.post('http://api.test/api/login', {}).subscribe({ error: () => {} });
    ctl.expectOne('http://api.test/api/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
