import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// Keeps logged-out visitors off the add and edit screens. (This is convenience only: the API
// refuses unauthenticated writes by itself.)
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  auth.refreshClock();
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);
};
