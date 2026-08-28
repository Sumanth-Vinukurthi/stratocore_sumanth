import {
  Injectable,
  inject,
  signal
} from '@angular/core';

import {
  HttpClient
} from '@angular/common/http';

import {
  Observable,
  of,
  tap,
  catchError
} from 'rxjs';

import {
  RegisterRequest,
  LoginRequest,
  LoginResponse,
  User
} from '../models/auth';

import { SessionService } from './session';


@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private http = inject(HttpClient);

  private session = inject(SessionService);


  private readonly baseUrl =
    'http://localhost:8000';


  private readonly tokenKey =
    'stratocore_access_token';


  private readonly userKey =
    'stratocore_user';


  // ==========================================================
  // CURRENT USER
  // ==========================================================

  readonly currentUser =
    signal<User | null>(
      this.getStoredUser()
    );


  // ==========================================================
  // REGISTER WITH FACE
  // ==========================================================

  register(
    name: string,
    email: string,
    password: string,
    face: Blob
    ): Observable<User> {

        const formData = new FormData();

        formData.append(
            'name',
            name
        );

        formData.append(
            'email',
            email
        );

        formData.append(
            'password',
            password
        );

        formData.append(
            'face',
            face,
            'face.jpg'
        );

        return this.http.post<User>(
            `${this.baseUrl}/auth/register`,
            formData
        );

    }


  // ==========================================================
  // VALIDATE FACE
  // ==========================================================

  validateFace(
    face: Blob
  ): Observable<{
    valid: boolean;
    message: string;
    embedding_dimensions: number;
  }> {

    const formData = new FormData();

    formData.append(
      'face',
      face,
      'face.jpg'
    );

    return this.http.post<{
      valid: boolean;
      message: string;
      embedding_dimensions: number;
    }>(
      `${this.baseUrl}/auth/validate-face`,
      formData
    );

  }

  // ==========================================================
  // LOGIN
  // ==========================================================

  login(
    request: LoginRequest
  ): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.baseUrl}/auth/login`,
      request
    )
    .pipe(

      tap(response => {

        this.session.clearSession();

        // Store token
        localStorage.setItem(
          this.tokenKey,
          response.access_token
        );


        // Store user
        localStorage.setItem(
          this.userKey,
          JSON.stringify(response.user)
        );


        // Update application state
        this.currentUser.set(
          response.user
        );

      })

    );

  }


  // ==========================================================
  // FACE LOGIN
  // ==========================================================

  loginWithFace(
    email: string,
    face: Blob
    ): Observable<LoginResponse> {

    const formData = new FormData();

    formData.append(
        'email',
        email
    );

    formData.append(
        'face',
        face,
        'face.jpg'
    );

    return this.http.post<LoginResponse>(
        `${this.baseUrl}/auth/face-login`,
        formData
    )
    .pipe(

        tap(response => {

        this.session.clearSession();

        // Store token
        localStorage.setItem(
            this.tokenKey,
            response.access_token
        );

        // Store user
        localStorage.setItem(
            this.userKey,
            JSON.stringify(response.user)
        );

        // Update application state
        this.currentUser.set(
            response.user
        );

        })

    );
    }


  // ==========================================================
  // LOGOUT
  // ==========================================================

  logout(): void {

    this.session.clearSession();

    localStorage.removeItem(
      this.tokenKey
    );

    localStorage.removeItem(
      this.userKey
    );


    // Immediately update UI
    this.currentUser.set(null);

  }


  // ==========================================================
  // TOKEN
  // ==========================================================

  getToken(): string | null {

    return localStorage.getItem(
      this.tokenKey
    );

  }


  // ==========================================================
  // USER
  // ==========================================================

  getUser(): User | null {

    return this.currentUser();

  }


  // ==========================================================
  // AUTH STATE
  // ==========================================================

  isLoggedIn(): boolean {

    return !!this.getToken();

  }


  // ==========================================================
  // CURRENT USER FROM BACKEND
  // ==========================================================

  getMe(): Observable<User> {

    return this.http.get<User>(
      `${this.baseUrl}/auth/me`
    )
    .pipe(

      tap(user => {

        // Keep local storage synchronized
        localStorage.setItem(
          this.userKey,
          JSON.stringify(user)
        );


        // Update application state
        this.currentUser.set(user);

      })

    );

  }

  // ==========================================================
  // VALIDATE EXISTING SESSION
  // ==========================================================

    validateSession(): Observable<User | null> {

    const token = this.getToken();

    // No token means there is no session to validate.
    if (!token) {

        this.currentUser.set(null);

        return of(null);

    }


    return this.getMe()
        .pipe(

        catchError((error) => {

            // ----------------------------------------------------
            // JWT IS INVALID / EXPIRED
            // ----------------------------------------------------

            if (error?.status === 401) {

            this.logout();

            return of(null);

            }


            // ----------------------------------------------------
            // BACKEND TEMPORARILY UNAVAILABLE
            // ----------------------------------------------------
            //
            // Do NOT destroy a valid local session merely because
            // the backend is temporarily unavailable.
            //

            return of(
            this.currentUser()
            );

        })

        );

    }


  // ==========================================================
  // READ USER FROM LOCAL STORAGE
  // ==========================================================

  private getStoredUser(): User | null {

    const storedUser =
      localStorage.getItem(
        this.userKey
      );


    if (!storedUser) {
      return null;
    }


    try {

      return JSON.parse(
        storedUser
      ) as User;

    } catch {

      // Corrupted local storage
      localStorage.removeItem(
        this.userKey
      );

      return null;

    }

  }

}