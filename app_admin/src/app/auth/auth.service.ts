import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_BASE_URL } from '../api.config';

const KEY = 'travlr-token';

// Reads the expiry out of the token so the UI can tell when it has lapsed. This is only for
// showing or hiding things; the server checks the signature on every request regardless.
export function tokenExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = JSON.parse(atob(part)).exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

// Holds the login token. The token lives in localStorage so a refresh keeps you signed in
// (trade-off: script on the page could read it, which is why the app has no innerHTML use).
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly _token = signal<string | null>(this.read());
  // bumped by now() so isLoggedIn re-checks expiry when asked
  private readonly clock = signal(Date.now());

  readonly token = this._token.asReadonly();
  readonly isLoggedIn = computed(() => {
    const t = this._token();
    const exp = t ? tokenExpiry(t) : null;
    return !!t && exp !== null && exp > this.clock();
  });

  private read(): string | null {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  login(email: string, password: string): Observable<{ token: string }> {
    return this.http.post<{ token: string }>(`${this.base}/login`, { email, password }).pipe(
      tap(({ token }) => this.store(token))
    );
  }

  /** Re-checks expiry; call before deciding to show admin controls on a long-open page. */
  refreshClock(): void { this.clock.set(Date.now()); }

  logout(): void {
    this._token.set(null);
    try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  }

  private store(token: string): void {
    this._token.set(token);
    this.clock.set(Date.now());
    try { localStorage.setItem(KEY, token); } catch { /* storage unavailable */ }
  }
}
