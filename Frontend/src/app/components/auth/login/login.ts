import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject
} from '@angular/core';

import {
  FormsModule,
  NgForm
} from '@angular/forms';

import {
  Router,
  RouterLink
} from '@angular/router';

import {
  finalize
} from 'rxjs';

import {
  AuthService
} from '../../../services/auth';


@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    RouterLink
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnDestroy {

  private authService = inject(AuthService);

  private router = inject(Router);

  private cdr = inject(ChangeDetectorRef);


  // ==========================================================
  // CAMERA
  // ==========================================================

  @ViewChild('videoElement')
  videoElement!: ElementRef<HTMLVideoElement>;

  @ViewChild('emailInput')
  emailInput!: ElementRef<HTMLInputElement>;

  @ViewChild('passwordInput')
  passwordInput!: ElementRef<HTMLInputElement>;

  @ViewChild('faceEmailInput')
  faceEmailInput!: ElementRef<HTMLInputElement>;

  @ViewChild('cameraContainer')
  cameraContainer!: ElementRef<HTMLElement>;

  private mediaStream: MediaStream | null = null;

  cameraActive = false;

  cameraLoading = false;

  faceLoading = false;


  // ==========================================================
  // LOGIN STATE
  // ==========================================================

  email = '';

  password = '';

  showPassword = false;

  loading = false;

  emailError = '';

  passwordError = '';

  faceErrorMessage = '';

  formErrorMessage = '';

  loginMode: 'password' | 'face' = 'password';


  // ==========================================================
  // PASSWORD LOGIN
  // ==========================================================
  login(form: NgForm): void {

    this.emailError = '';
    this.passwordError = '';
    this.formErrorMessage = '';

    const email =
      form.value.email?.trim() || '';

    const password =
      form.value.password || '';


    // ----------------------------------------------------------
    // EMAIL
    // ----------------------------------------------------------

    if (!email) {

      this.emailError =
        'Please enter your email address.';

      return;
    }


    if (!this.isValidEmail(email)) {

      this.emailError =
        'Please enter a valid email address.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.emailInput
      );

      return;
    }


    // ----------------------------------------------------------
    // PASSWORD
    // ----------------------------------------------------------

    if (!password) {

      this.passwordError =
        'Please enter your password.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.passwordInput
      );

      return;
    }


    if (password.length > 128) {

      this.passwordError =
        'Password cannot exceed 128 characters.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.passwordInput
      );

      return;
    }


    // ----------------------------------------------------------
    // LOGIN
    // ----------------------------------------------------------

    this.loading = true;


    this.authService
      .login({
        email,
        password
      })
      .pipe(

        finalize(() => {

          this.loading = false;

          this.cdr.detectChanges();

        })

      )
      .subscribe({

        next: () => {

          this.router.navigate([
            '/chat'
          ]);

        },

        error: (error) => {

          console.error(
            'Login failed:',
            error
          );


          // Invalid credentials belong to password
          if (error?.status === 401) {

            this.passwordError =
              this.getLoginErrorMessage(error);

            this.cdr.detectChanges();

            this.focusAndScrollTo(
              this.passwordInput
            );

            return;
          }


          this.formErrorMessage =
            this.getLoginErrorMessage(error);

        }

      });

  }


  private focusAndScrollTo(
    element: ElementRef<HTMLElement> | undefined
  ): void {

    setTimeout(() => {

      const target =
        element?.nativeElement;

      if (!target) {
        return;
      }

      target.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

      setTimeout(() => {

        target.focus();

      }, 400);

    }, 50);

  }


  private scrollTo(
    element: ElementRef<HTMLElement> | undefined
  ): void {

    setTimeout(() => {

      const target =
        element?.nativeElement;

      if (!target) {
        return;
      }

      target.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

    }, 50);

  }

  // ==========================================================
  // CLEAR LOGIN FIELD ERRORS
  // ==========================================================

  clearEmailError(): void {

    this.emailError = '';

  }


  clearPasswordError(): void {

    this.passwordError = '';

  }


  // ==========================================================
  // EMAIL VALIDATION
  // ==========================================================

  private isValidEmail(
    email: string
  ): boolean {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      .test(email);

  }


  // ==========================================================
  // SWITCH LOGIN MODE
  // ==========================================================

  switchToFaceLogin(): void {

    this.faceErrorMessage = '';
    this.formErrorMessage = '';
    this.emailError = '';
    this.passwordError = '';

    this.loginMode = 'face';

  }


  switchToPasswordLogin(): void {

    this.stopCamera();

    this.faceErrorMessage = '';
    this.formErrorMessage = '';
    this.emailError = '';
    this.passwordError = '';

    this.loginMode = 'password';

  }


  // ==========================================================
  // START CAMERA
  // ==========================================================

  async startCamera(): Promise<void> {

    this.faceErrorMessage = '';

    const email =
      this.email.trim();


    if (!email) {

      this.emailError =
        'Please enter your email address.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.emailInput
      );

      return;
    }


    if (!this.isValidEmail(email)) {

      this.emailError =
        'Please enter a valid email address.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.emailInput
      );

      return;
    }


    this.cameraLoading = true;


    try {

      this.mediaStream =
        await navigator.mediaDevices.getUserMedia({

          video: {
            facingMode: 'user',
            width: {
              ideal: 640
            },
            height: {
              ideal: 480
            }
          },

          audio: false

        });


      this.cameraActive = true;

      this.cdr.detectChanges();


      // ------------------------------------------------------
      // Wait for Angular to render the video element
      // ------------------------------------------------------

      setTimeout(() => {

        if (
          this.videoElement?.nativeElement &&
          this.mediaStream
        ) {

          this.videoElement.nativeElement.srcObject =
            this.mediaStream;

          this.videoElement.nativeElement.play()
            .catch((error: unknown) => {

              console.error(
                'Unable to start video:',
                error
              );

            });

        }

      });


    } catch (error) {

        console.error(
          'Camera access failed:',
          error
        );

        this.faceErrorMessage =
          this.getCameraErrorMessage(error);

        this.cdr.detectChanges();

        this.scrollTo(
          this.cameraContainer
        );

    } finally {

      this.cameraLoading = false;

      this.cdr.detectChanges();

    }

  }


  // ==========================================================
  // CAPTURE FACE
  // ==========================================================

  async captureFace(): Promise<void> {


    this.faceErrorMessage = '';

    const email = this.email.trim();


    if (!email) {

      this.emailError =
        'Please enter your email address.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.faceEmailInput
      );

      return;
    }


    if (!this.cameraActive) {

        this.faceErrorMessage =
          'Please start the camera first.';

        this.cdr.detectChanges();

        this.scrollTo(
          this.cameraContainer
        );

        return;
      }


    const video =
      this.videoElement.nativeElement;


    if (
      !video.videoWidth ||
      !video.videoHeight
    ) {

      this.faceErrorMessage =
        'Camera is not ready yet. Please try again.';

      return;

    }


    this.faceLoading = true;


    try {

      // ------------------------------------------------------
      // Create canvas
      // ------------------------------------------------------

      const canvas =
        document.createElement('canvas');


      canvas.width =
        video.videoWidth;

      canvas.height =
        video.videoHeight;


      const context =
        canvas.getContext('2d');


      if (!context) {

        throw new Error(
          'Unable to access canvas.'
        );

      }


      // ------------------------------------------------------
      // Capture current camera frame
      // ------------------------------------------------------

      context.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
      );


      // ------------------------------------------------------
      // Convert canvas to JPEG Blob
      // ------------------------------------------------------

      const blob =
        await new Promise<Blob | null>(
          resolve => {

            canvas.toBlob(
              resolve,
              'image/jpeg',
              0.92
            );

          }
        );


      if (!blob) {

        throw new Error(
          'Unable to capture face image.'
        );

      }


      // ------------------------------------------------------
      // Send face to backend
      // ------------------------------------------------------

      this.authService
        .loginWithFace(
          email,
          blob
        )
        .pipe(

          finalize(() => {

            this.faceLoading = false;

            this.cdr.detectChanges();

          })

        )
        .subscribe({

          next: () => {

            this.stopCamera();

            this.router.navigate([
              '/chat'
            ]);

          },

          error: (error) => {

            console.error(
              'Face login failed:',
              error
            );

            this.faceErrorMessage =
              this.getFaceLoginErrorMessage(
                error
              );

            this.cdr.detectChanges();

            this.scrollTo(
              this.cameraContainer
            );

          }

        });


    } catch (error) {

        console.error(
          'Face capture failed:',
          error
        );

        this.faceLoading = false;

        this.faceErrorMessage =
          'Unable to capture your face. Please try again.';

        this.cdr.detectChanges();

      }

  }


  // ==========================================================
  // STOP CAMERA
  // ==========================================================

  stopCamera(): void {

    if (this.mediaStream) {

      this.mediaStream
        .getTracks()
        .forEach(track => {
          track.stop();
        });

      this.mediaStream = null;

    }


    if (this.videoElement?.nativeElement) {

      this.videoElement.nativeElement.srcObject =
        null;

    }


    this.cameraActive = false;

  }


  // ==========================================================
  // CAMERA ERROR
  // ==========================================================

  private getCameraErrorMessage(
    error: any
  ): string {

    if (
      error?.name ===
      'NotAllowedError'
    ) {

      return (
        'Camera permission was denied. ' +
        'Please allow camera access and try again.'
      );

    }


    if (
      error?.name ===
      'NotFoundError'
    ) {

      return (
        'No camera was detected on this device.'
      );

    }


    if (
      error?.name ===
      'NotReadableError'
    ) {

      return (
        'The camera is already being used ' +
        'by another application.'
      );

    }


    return (
      'Unable to access the camera. ' +
      'Please check your camera settings.'
    );

  }


  // ==========================================================
  // FACE LOGIN ERROR
  // ==========================================================

  private getFaceLoginErrorMessage(
    error: any
  ): string {

    if (error?.status === 401) {

      return (
        error?.error?.detail ||
        'Face does not match this account.'
      );

    }


    if (error?.status === 400) {

      return (
        error?.error?.detail ||
        'Unable to process the face image.'
      );

    }


    if (error?.status === 422) {

      return (
        'Please enter a valid email address.'
      );

    }


    return (
      error?.error?.detail ||
      'Unable to verify your face. Please try again.'
    );

  }


  // ==========================================================
  // PASSWORD VISIBILITY
  // ==========================================================

  togglePassword(): void {

    this.showPassword =
      !this.showPassword;

  }


  // ==========================================================
  // EXISTING PASSWORD ERROR HANDLING
  // ==========================================================

  private getLoginErrorMessage(
    error: any
  ): string {

    if (error?.status === 422) {

      const details =
        error?.error?.detail;

      if (Array.isArray(details)) {

        const messages =
          details

            .map(
              (item: any) =>
                item?.msg
            )

            .filter(Boolean);

        if (messages.length > 0) {

          return messages.join('. ');

        }

      }

      return (
        'Please enter a valid email address ' +
        'and password.'
      );

    }


    if (error?.status === 401) {

      return (
        error?.error?.detail ||
        'Invalid email or password.'
      );

    }


    return (
      error?.error?.detail ||
      'Unable to sign in. Please try again.'
    );

  }


  // ==========================================================
  // COMPONENT CLEANUP
  // ==========================================================

  ngOnDestroy(): void {

    this.stopCamera();

  }

}