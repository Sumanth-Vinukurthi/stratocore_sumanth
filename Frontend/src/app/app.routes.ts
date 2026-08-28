import { Routes } from '@angular/router';

import { Workspace } from './components/workspace/workspace';
import { Dashboard } from './components/dashboard/dashboard';
import { Analytics } from './components/analytics/analytics';
import { Settings } from './components/settings/settings';
import { Profile } from './components/profile/profile';

import { Login } from './components/auth/login/login';
import { Register } from './components/auth/register/register';

import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest-guard';


export const routes: Routes = [

  // ==========================================================
  // PUBLIC / GUEST ROUTES
  // ==========================================================

  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard]
  },

  {
    path: 'register',
    component: Register,
    canActivate: [guestGuard]
  },


  // ==========================================================
  // PROTECTED APPLICATION
  // ==========================================================

  {
    path: '',

    canActivateChild: [authGuard],

    children: [

      {
        path: 'dashboard',
        component: Dashboard
      },

      {
        path: 'chat',
        component: Workspace
      },

      {
        path: 'analytics',
        component: Analytics
      },

      {
        path: 'settings',
        component: Settings
      },

      {
        path: 'profile',
        component: Profile
      }

    ]
  },


  // ==========================================================
  // DEFAULT
  // ==========================================================

  {
    path: '',
    redirectTo: 'chat',
    pathMatch: 'full'
  },


  // ==========================================================
  // UNKNOWN ROUTES
  // ==========================================================

  {
    path: '**',
    redirectTo: 'chat'
  }

];