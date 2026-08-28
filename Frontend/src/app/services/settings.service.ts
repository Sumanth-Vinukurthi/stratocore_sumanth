import {
  Injectable,
  inject,
  signal
} from '@angular/core';

import { AuthService } from './auth';


export interface UserSettings {

  darkMode: boolean;

  notifications: boolean;

}


@Injectable({
  providedIn: 'root'
})
export class SettingsService {

  private auth = inject(AuthService);


  // ==========================================================
  // DEFAULT SETTINGS
  // ==========================================================

  private readonly defaults: UserSettings = {

    darkMode: false,

    notifications: true

  };


  // ==========================================================
  // CURRENT SETTINGS
  // ==========================================================

  readonly settings =
    signal<UserSettings>({
      ...this.defaults
    });


  // ==========================================================
  // STORAGE KEY
  // ==========================================================

  private getStorageKey(): string | null {

    const user =
      this.auth.getUser();

    if (!user) {

      return null;

    }

    return `stratocore_settings_${user.id}`;

  }


  // ==========================================================
  // LOAD SETTINGS
  // ==========================================================

  load(): void {

    const key =
      this.getStorageKey();


    if (!key) {

      this.settings.set({
        ...this.defaults
      });

      this.applyTheme();

      return;

    }


    const stored =
      localStorage.getItem(key);


    if (!stored) {

      this.settings.set({
        ...this.defaults
      });

      this.save();

      return;

    }


    try {

      const parsed =
        JSON.parse(stored) as Partial<UserSettings>;


      this.settings.set({

        darkMode:
          parsed.darkMode ??
          this.defaults.darkMode,

        notifications:
          parsed.notifications ??
          this.defaults.notifications

      });


    } catch {

      this.settings.set({
        ...this.defaults
      });

      this.save();

    }


    this.applyTheme();

  }


  // ==========================================================
  // DARK MODE
  // ==========================================================

  setDarkMode(enabled: boolean): void {

    this.settings.update(current => ({

      ...current,

      darkMode: enabled

    }));


    this.save();

    this.applyTheme();

  }


  // ==========================================================
  // NOTIFICATIONS
  // ==========================================================

  setNotifications(enabled: boolean): void {

    this.settings.update(current => ({

      ...current,

      notifications: enabled

    }));


    this.save();

  }


  // ==========================================================
  // RESET DEFAULTS
  // ==========================================================

  resetDefaults(): void {

    this.settings.set({
      ...this.defaults
    });


    this.save();

    this.applyTheme();

  }


  // ==========================================================
  // SAVE
  // ==========================================================

  private save(): void {

    const key =
      this.getStorageKey();


    if (!key) {

      return;

    }


    localStorage.setItem(

      key,

      JSON.stringify(
        this.settings()
      )

    );

  }


  // ==========================================================
  // APPLY THEME
  // ==========================================================

  applyTheme(): void {

    const dark =
      this.settings().darkMode;


    document.body.classList.toggle(
      'dark-theme',
      dark
    );


    document.body.classList.toggle(
      'light-theme',
      !dark
    );

  }

}