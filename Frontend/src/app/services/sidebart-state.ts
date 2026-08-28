import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SidebarStateService {

  private readonly openState =
    signal(true);

  readonly isOpen =
    this.openState.asReadonly();


  toggle(): void {

    this.openState.update(
      open => !open
    );

  }


  open(): void {

    this.openState.set(true);

  }


  close(): void {

    this.openState.set(false);

  }

}