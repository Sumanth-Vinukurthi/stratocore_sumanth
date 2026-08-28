import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class SessionService {

    private sessionIdSource = new BehaviorSubject<string>('');

    sessionId$ = this.sessionIdSource.asObservable();

    // ==========================================================
    // SESSION UPDATED EVENT
    // ==========================================================

    private sessionUpdatedSource = new Subject<void>();

    sessionUpdated$ = this.sessionUpdatedSource.asObservable();

    notifySessionUpdated(): void {

        this.sessionUpdatedSource.next();

    }

    currentSessionId = '';


    // ==========================================================
    // SET CURRENT SESSION
    // ==========================================================

    setSession(sessionId: string): void {

        this.currentSessionId = sessionId;

        this.sessionIdSource.next(sessionId);

    }


    // ==========================================================
    // CLEAR CURRENT SESSION
    // ==========================================================

    clearSession(): void {

        this.currentSessionId = '';

        this.sessionIdSource.next('');

    }

}