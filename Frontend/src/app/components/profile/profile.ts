import {
  Component,
  inject,
  OnInit
} from '@angular/core';

import {
  Router
} from '@angular/router';

import {
  AuthService
} from '../../services/auth';

import {
  ApiService,
  TokenUsage
} from '../../services/api';

import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-profile',
  imports: [DatePipe],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css']
})
export class Profile implements OnInit {

  private authService = inject(AuthService);
  
  private api = inject(ApiService);

  tokenUsage: TokenUsage[] = [];

  tokenUsageOpen = false;

  tokenUsageLoading = false;

  tokenUsageError = false;

  private router = inject(Router);


  currentUser = this.authService.currentUser;


  ngOnInit(): void {
    this.loadTokenUsage();
  }

  // ==========================================================
  // TOKEN USAGE
  // ==========================================================

  loadTokenUsage(): void {

    this.tokenUsageLoading = true;
    this.tokenUsageError = false;

    this.api.getTokenUsage().subscribe({

      next: (response) => {

        this.tokenUsage =
          response.token_usage ?? [];

        this.tokenUsageLoading = false;

      },

      error: (error) => {

        console.error(
          'Unable to load token usage:',
          error
        );

        this.tokenUsageLoading = false;
        this.tokenUsageError = true;

      }

    });

  }


  openTokenUsage(): void {

    this.tokenUsageOpen = true;

    if (!this.tokenUsage.length) {

      this.loadTokenUsage();

    }

  }


  closeTokenUsage(): void {

    this.tokenUsageOpen = false;

  }


  getTotalInputTokens(): number {

    return this.tokenUsage.reduce(
      (total, item) =>
        total + item.input_tokens,
      0
    );

  }


  getTotalOutputTokens(): number {

    return this.tokenUsage.reduce(
      (total, item) =>
        total + item.output_tokens,
      0
    );

  }


  getTotalTokens(): number {

    return this.tokenUsage.reduce(
      (total, item) =>
        total + item.total_tokens,
      0
    );

  }


  getTotalCost(): number {

    return this.tokenUsage.reduce(
      (total, item) =>
        total + item.cost,
      0
    );

  }

    getMaxDailyTokens(): number {
      return Math.max(
        ...this.tokenUsage.map(item => item.total_tokens),
        1
      );
    }

    getUsagePercentage(totalTokens: number): number {
      return Math.max(
        4,
        (totalTokens / this.getMaxDailyTokens()) * 100
      );
    }

    getInputPercentage(usage: TokenUsage): number {
      if (!usage.total_tokens) {
        return 0;
      }

      return (usage.input_tokens / usage.total_tokens) * 100;
    }

    getOutputPercentage(usage: TokenUsage): number {
      if (!usage.total_tokens) {
        return 0;
      }

      return (usage.output_tokens / usage.total_tokens) * 100;
    }

    getUsageTrend(): string {

      if (this.tokenUsage.length < 2) {
        return 'Not enough historical data to determine a usage trend.';
      }

      const current =
        this.tokenUsage[this.tokenUsage.length - 1].total_tokens;

      const previous =
        this.tokenUsage[this.tokenUsage.length - 2].total_tokens;

      if (previous === 0) {
        return 'Token consumption has started for this account.';
      }

      const change =
        ((current - previous) / previous) * 100;

      if (Math.abs(change) < 1) {
        return 'Token consumption is stable compared with the previous day.';
      }

      if (change > 0) {
        return `Token consumption increased ${change.toFixed(1)}% compared with the previous day.`;
      }

      return `Token consumption decreased ${Math.abs(change).toFixed(1)}% compared with the previous day.`;
    }

    getLatestUsage(): TokenUsage | null {

      if (!this.tokenUsage.length) {
        return null;
      }

      return this.tokenUsage[this.tokenUsage.length - 1];
    }

    // ==========================================================
    // TOKEN USAGE CHART
    // ==========================================================

    getChartMaxTokens(): number {
      return Math.max(
        ...this.tokenUsage.map(item => item.total_tokens),
        1
      );
    }

    getChartX(index: number): number {
      if (this.tokenUsage.length <= 1) {
        return 50;
      }

      return 40 + (
        index / (this.tokenUsage.length - 1)
      ) * 920;
    }

    getChartY(totalTokens: number): number {
      const max = this.getChartMaxTokens();

      return 205 - (
        totalTokens / max
      ) * 165;
    }

    getChartPoints(): string {
      return this.tokenUsage
        .map((usage, index) =>
          `${this.getChartX(index)},${this.getChartY(usage.total_tokens)}`
        )
        .join(' ');
    }

    getChartAreaPoints(): string {
      if (!this.tokenUsage.length) {
        return '';
      }

      const firstX = this.getChartX(0);
      const lastX = this.getChartX(this.tokenUsage.length - 1);

      return `${firstX},205 ${this.getChartPoints()} ${lastX},205`;
    }

    getChartLabelIndexes(): number[] {
      if (this.tokenUsage.length <= 5) {
        return this.tokenUsage.map((_, index) => index);
      }

      return [
        0,
        Math.floor((this.tokenUsage.length - 1) / 2),
        this.tokenUsage.length - 1
      ];
    }


  formatNumber(value: number): string {

    return value.toLocaleString();

  }


  formatCost(value: number): string {

    return value === 0
      ? '$0.00'
      : `$${value.toFixed(4)}`;

  }

  // ==========================================================
  // INITIALS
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


  // ==========================================================
  // BACK TO CHAT
  // ==========================================================

  goBack(): void {

    this.router.navigate([
      '/chat'
    ]);

  }


  // ==========================================================
  // SETTINGS
  // ==========================================================

  goToSettings(): void {

    this.router.navigate([
      '/settings'
    ]);

  }


  // ==========================================================
  // LOGOUT
  // ==========================================================

  logout(): void {

    this.authService.logout();

    this.router.navigate([
      '/login'
    ]);

  }

}