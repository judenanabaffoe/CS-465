import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../api.config';
import { AuthService } from './auth.service';

// Adds the token to requests that go to our API, and signs the user out if the server says
// the token is no good (expired, tampered with). Login itself is exempt from the sign-out
// so a wrong password just shows its error on the form.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const base = inject(API_BASE_URL);
  const router = inject(Router);
  const token = auth.token();

  const ours = req.url.startsWith(base);
  const authed = ours && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authed).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && ours && !req.url.endsWith('/login') && token) {
        auth.logout();
        router.navigate(['/login'], { state: { notice: 'Your session ended. Please sign in again.' } });
      }
      return throwError(() => err);
    })
  );
};
