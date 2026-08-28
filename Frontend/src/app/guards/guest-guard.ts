import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router
} from '@angular/router';

import {
  AuthService
} from '../services/auth';


export const guestGuard: CanActivateFn = () => {

  const authService =
    inject(AuthService);

  const router =
    inject(Router);


  // ==========================================================
  // ALREADY AUTHENTICATED
  // ==========================================================

  if (authService.isLoggedIn()) {

    return router.createUrlTree([
      '/chat'
    ]);

  }


  // ==========================================================
  // NOT AUTHENTICATED
  // ==========================================================

  return true;

};