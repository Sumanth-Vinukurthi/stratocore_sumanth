import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Header } from './components/header/header';
import { ToastComponent } from './components/toast/toast';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';

import { SidebarStateService } from './services/sidebart-state';

// Angular Material + Forms
import { MatSliderModule } from '@angular/material/slider';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-root',
  imports: [
        FormsModule, 
        Header, 
        ToastComponent,
        RouterModule,

        MatSliderModule,
        MatSelectModule,
        MatFormFieldModule,
        MatButtonModule
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App {
  private router = inject(Router);
  private sidebarState = inject(SidebarStateService);

  isAuthPage = false;

  constructor() {
    this.updateAuthPage(
      this.router.url
    );

    this.router.events
      .pipe(
        filter(
          event =>
            event instanceof NavigationEnd
        )
      )
      .subscribe(event => {

        this.updateAuthPage(
          (event as NavigationEnd).urlAfterRedirects
        );

      });
  }

  private updateAuthPage(
      url: string
    ): void {

      this.isAuthPage =
        url === '/login' ||
        url === '/register';

    }
}