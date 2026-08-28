import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import { SettingsService } from '../../services/settings.service';


@Component({
  selector: 'app-settings',

  standalone: true,

  imports: [
    FormsModule
  ],

  templateUrl: './settings.html',

  styleUrls: ['./settings.css']
})
export class Settings implements OnInit {

  private settingsService =
    inject(SettingsService);


  title = 'Application Settings';


  // ==========================================================
  // CURRENT SETTINGS
  // ==========================================================

  get darkMode(): boolean {

    return this.settingsService
      .settings()
      .darkMode;

  }


  get notifications(): boolean {

    return this.settingsService
      .settings()
      .notifications;

  }


  // ==========================================================
  // INITIALIZE
  // ==========================================================

  ngOnInit(): void {

    this.settingsService.load();

  }


  // ==========================================================
  // DARK MODE
  // ==========================================================

  toggleDarkMode(enabled: boolean): void {

    this.settingsService.setDarkMode(
      enabled
    );

  }


  // ==========================================================
  // NOTIFICATIONS
  // ==========================================================

  toggleNotifications(enabled: boolean): void {

    this.settingsService.setNotifications(
      enabled
    );

  }


  // ==========================================================
  // RESET DEFAULTS
  // ==========================================================

  resetDefaults(): void {

    this.settingsService.resetDefaults();

  }


  // ==========================================================
  // CLEAR CACHE
  // ==========================================================

  clearCache(): void {

    sessionStorage.clear();

  }

}