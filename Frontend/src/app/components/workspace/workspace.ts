import { Component, inject, Input } from '@angular/core';
import { Sidebar } from '../sidebar/sidebar';
import { Chat } from '../chat/chat';

import { SidebarStateService } from '../../services/sidebart-state';


@Component({
  selector: 'app-workspace',
  imports: [Sidebar, Chat],
  templateUrl: './workspace.html',
  styleUrl: './workspace.css',
})
export class Workspace {

  private sidebarState = inject(SidebarStateService);

  readonly isSidebarOpen = this.sidebarState.isOpen;

}
