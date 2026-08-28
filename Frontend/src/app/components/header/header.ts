import {
  Component,
  inject,
  OnInit,
  ChangeDetectorRef,
  HostListener
} from '@angular/core';

import {
  ApiService
} from '../../services/api';

import {
  AuthService
} from '../../services/auth';

import {
  Router
} from '@angular/router';

import { SettingsService } from '../../services/settings.service';


@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  styleUrls: ['./header.css']
})
export class Header implements OnInit {

  private api = inject(ApiService);

  private authService = inject(AuthService);

  private cdr = inject(ChangeDetectorRef);

  private router = inject(Router);

  private settingsService = inject(SettingsService);


  // ==========================================================
  // THEME
  // ==========================================================

  get theme(): 'light' | 'dark' {

    return this.settingsService
        .settings()
        .darkMode
          ? 'dark'
          : 'light';

  }

  // ==========================================================
  // HEALTH STATUS
  // ==========================================================

  connected = false;

  checkingHealth = true;


  // ==========================================================
  // PROFILE MENU
  // ==========================================================

  profileMenuOpen = false;


  // ==========================================================
  // CURRENT USER
  // ==========================================================

  currentUser =
    this.authService.currentUser;


  // ==========================================================
  // INITIALIZATION
  // ==========================================================

  ngOnInit(): void {

    this.settingsService.load();

    this.checkHealth();

  }

  // ==========================================================
  // HEALTH CHECK
  // ==========================================================

  checkHealth(): void {

    this.api.health().subscribe({

      next: (response) => {

        this.connected =
          response.status;

        this.checkingHealth =
          false;

        this.cdr.detectChanges();

      },

      error: () => {

        this.connected = false;

        this.checkingHealth =
          false;

        this.cdr.detectChanges();

      }

    });

  }


  // ==========================================================
  // NAVIGATION
  // ==========================================================

  goToDashboard(): void {

    this.closeProfileMenu();

    this.router.navigate([
      '/dashboard'
    ]);

  }


  goToChat(): void {

    this.closeProfileMenu();

    this.router.navigate([
      '/chat'
    ]);

  }


  goToAnalytics(): void {

    this.closeProfileMenu();

    this.router.navigate([
      '/analytics'
    ]);

  }


  goToSettings(): void {

    this.closeProfileMenu();

    this.router.navigate([
      '/settings'
    ]);

  }


  goToProfile(): void {

    this.closeProfileMenu();

    this.router.navigate([
      '/profile'
    ]);

  }


  // ==========================================================
  // THEME
  // ==========================================================

  themeChange(): void {

    this.settingsService.setDarkMode(
      !this.settingsService
        .settings()
        .darkMode
    );

  }


  // ==========================================================
  // PROFILE MENU
  // ==========================================================

  toggleProfileMenu(
    event: MouseEvent
  ): void {

    event.stopPropagation();

    this.profileMenuOpen =
      !this.profileMenuOpen;

  }


  closeProfileMenu(): void {

    this.profileMenuOpen = false;

  }


  // ==========================================================
  // CLOSE MENU WHEN CLICKING OUTSIDE
  // ==========================================================

  @HostListener(
    'document:click',
    ['$event']
  )
  onDocumentClick(
    event: MouseEvent
  ): void {

    const target =
      event.target as HTMLElement;

    const profileContainer =
      target.closest(
        '.profile-container'
      );

    if (!profileContainer) {

      this.profileMenuOpen =
        false;

    }

  }


  // ==========================================================
  // LOGOUT
  // ==========================================================

  logout(): void {

    this.profileMenuOpen = false;

    this.authService.logout();

    this.router.navigate([
      '/login'
    ]);

  }


  // ==========================================================
  // USER INITIALS
  // ==========================================================

  getUserInitials(): string {

    const user =
      this.currentUser();

    if (!user?.name) {
      return 'U';
    }


    const parts =
      user.name
        .trim()
        .split(/\s+/);


    if (parts.length === 1) {

      return parts[0]
        .substring(0, 2)
        .toUpperCase();

    }


    return (
      parts[0][0] +
      parts[parts.length - 1][0]
    ).toUpperCase();

  }

}