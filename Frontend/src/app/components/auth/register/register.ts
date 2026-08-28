import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject
} from '@angular/core';

import {
  FormsModule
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
  selector: 'app-register',
  imports: [
    FormsModule,
    RouterLink
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register implements OnDestroy {

  private authService = inject(AuthService);

  private router = inject(Router);

  private cdr = inject(ChangeDetectorRef);


  // ==========================================================
  // CAMERA
  // ==========================================================

  @ViewChild('videoElement')
  videoElement!: ElementRef<HTMLVideoElement>;

  @ViewChild('nameInput')
  nameInput!: ElementRef<HTMLInputElement>;

  @ViewChild('emailInput')
  emailInput!: ElementRef<HTMLInputElement>;

  @ViewChild('passwordInput')
  passwordInput!: ElementRef<HTMLInputElement>;

  @ViewChild('confirmPasswordInput')
  confirmPasswordInput!: ElementRef<HTMLInputElement>;

  @ViewChild('cameraContainer')
  cameraContainer!: ElementRef<HTMLElement>;

  private mediaStream: MediaStream | null = null;

  cameraActive = false;

  cameraLoading = false;

  faceCaptured = false;

  cameraReady = false;

  private capturedFace: Blob | null = null;

  // ==========================================================
  // FORM
  // ==========================================================

  name = '';

  email = '';

  password = '';

  confirmPassword = '';

  showPassword = false;

  showConfirmPassword = false;


  // ==========================================================
  // STATE
  // ==========================================================

  loading = false;

  // ==========================================================
  // FIELD VALIDATION ERRORS
  // ==========================================================

  nameError = '';

  emailError = '';

  passwordError = '';

  confirmPasswordError = '';

  faceErrorMessage = '';

  formErrorMessage = '';


  async register(): Promise<void> {

    // ----------------------------------------------------------
    // CLEAR PREVIOUS VALIDATION
    // ----------------------------------------------------------

    this.nameError = '';
    this.emailError = '';
    this.passwordError = '';
    this.confirmPasswordError = '';
    this.faceErrorMessage = '';
    this.formErrorMessage = '';


    const name =
      this.name.trim();

    const email =
      this.email.trim();

    const password =
      this.password;

    const confirmPassword =
      this.confirmPassword;


    // ----------------------------------------------------------
    // NAME
    // ----------------------------------------------------------

    if (!name) {

      this.nameError =
        'Please enter your name.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.nameInput
      );

      return;
    }

    if (name.length < 2) {

      this.nameError =
        'Name must contain at least 2 characters.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.nameInput
      );

      return;
    }


    // ----------------------------------------------------------
    // EMAIL
    // ----------------------------------------------------------

    if (!email) {

      this.emailError =
        'Please enter your email address.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.emailInput
      );

      return;
    }


    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {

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
        'Please enter a password.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.passwordInput
      );

      return;
    }

    if (password.length < 8) {

      this.passwordError =
        'Password must contain at least 8 characters.';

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
    // CONFIRM PASSWORD
    // ----------------------------------------------------------

    if (!confirmPassword) {

      this.confirmPasswordError =
        'Please confirm your password.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.confirmPasswordInput
      );

      return;
    }


    if (password !== confirmPassword) {

      this.confirmPasswordError =
        'Passwords do not match.';

      this.cdr.detectChanges();

      this.focusAndScrollTo(
        this.confirmPasswordInput
      );

      return;
    }


    // ----------------------------------------------------------
    // FACE REQUIRED
    // ----------------------------------------------------------

    if (!this.faceCaptured || !this.capturedFace) {

      this.faceErrorMessage =
        'Please capture and verify your face before creating your account.';

      this.cdr.detectChanges();

      this.scrollTo(
        this.cameraContainer
      );

      return;
    }


    // ----------------------------------------------------------
    // REGISTER
    // ----------------------------------------------------------

    this.loading = true;


    this.authService
      .register(
        name,
        email,
        password,
        this.capturedFace
      )
      .pipe(

        finalize(() => {

          this.loading = false;

          this.cdr.detectChanges();

        })

      )
      .subscribe({

        // ------------------------------------------------------
        // SUCCESS
        // ------------------------------------------------------

        next: () => {

          this.stopCamera();

          this.router.navigate([
            '/login'
          ]);

        },


        // ------------------------------------------------------
        // ERROR
        // ------------------------------------------------------

        error: (error) => {

          console.error(
            'Registration failed:',
            error
          );


          const message =
            this.getRegisterErrorMessage(error);


          // ----------------------------------------------------
          // DUPLICATE FACE
          // ----------------------------------------------------

          if (
            message
              .toLowerCase()
              .includes('face')
          ) {

            this.faceErrorMessage =
              message;

            this.faceCaptured = false;

            this.capturedFace = null;

            this.cdr.detectChanges();

            this.scrollTo(
              this.cameraContainer
            );

            return;
          }


          // ----------------------------------------------------
          // DUPLICATE EMAIL
          // ----------------------------------------------------

          if (error?.status === 409) {

            this.emailError = message;

            this.cdr.detectChanges();

            this.focusAndScrollTo( this.emailInput );

            return;
          }


          // ----------------------------------------------------
          // BACKEND VALIDATION
          // ----------------------------------------------------

          if (
            error?.status === 400 ||
            error?.status === 422
          ) {

            this.formErrorMessage =
              message;

            return;
          }


          // ----------------------------------------------------
          // GENERAL ERROR
          // ----------------------------------------------------

          this.formErrorMessage =
            message;

        }

      });

  }


  // ==========================================================
  // FOCUS + SCROLL TO FIELD
  // ==========================================================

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


  // ==========================================================
  // SCROLL TO ELEMENT
  // ==========================================================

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
  // START CAMERA
  // ==========================================================

  async startCamera(): Promise<void> {

    this.formErrorMessage = '';
    this.faceErrorMessage = '';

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


      setTimeout(async () => {

        if (
          this.videoElement?.nativeElement &&
          this.mediaStream
        ) {

          const video =
            this.videoElement.nativeElement;

          video.srcObject =
            this.mediaStream;

          try {

            await video.play();

            this.cameraReady = true;

            this.cdr.detectChanges();

          } catch (error) {

            console.error(
              'Unable to start video:',
              error
            );

            this.faceErrorMessage = 'Unable to start the camera preview.';

            this.cdr.detectChanges();

            this.scrollTo(
              this.cameraContainer
            );
          }

        }

      });


    } catch (error) {

      console.error(
        'Camera access failed:',
        error
      );

      this.faceErrorMessage = this.getCameraErrorMessage(error);

    } finally {

      this.cameraLoading = false;

      this.cdr.detectChanges();

    }

  }


  // ==========================================================
  // CAPTURE FACE
  // ==========================================================

  async captureFace(): Promise<Blob | null> {

    if (!this.cameraActive) {

      return null;

    }


    const video = this.videoElement.nativeElement;


    if (
      !video.videoWidth ||
      !video.videoHeight
    ) {

      return null;

    }


    const canvas =
      document.createElement('canvas');


    canvas.width =
      video.videoWidth;

    canvas.height =
      video.videoHeight;


    const context =
      canvas.getContext('2d');


    if (!context) {

      return null;

    }


    // ----------------------------------------------------------
    // Capture current frame
    // ----------------------------------------------------------

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );


    // ----------------------------------------------------------
    // Convert to JPEG
    // ----------------------------------------------------------

    return await new Promise<Blob | null>(
      resolve => {

        canvas.toBlob(
          resolve,
          'image/jpeg',
          0.92
        );

      }
    );

  }


  // ==========================================================
  // CONFIRM FACE
  // ==========================================================

  async confirmFace(): Promise<void> {

    this.formErrorMessage = '';
    this.faceErrorMessage = '';

    if (!this.cameraReady) {

      this.faceErrorMessage =
        'Please wait for the camera to become ready.';
      
      this.cdr.detectChanges();

      this.scrollTo(
        this.cameraContainer
      );

      return;

    }

    if (this.cameraLoading) {

      return;

    }

    this.cameraLoading = true;

    this.faceCaptured = false;

    this.capturedFace = null;

    try {

      // --------------------------------------------------------
      // Capture current camera frame
      // --------------------------------------------------------

      const face =
        await this.captureFace();

      if (!face) {

        throw new Error(
          'Unable to capture your face. Please try again.'
        );

      }

      // --------------------------------------------------------
      // Validate face + anti-spoofing
      // --------------------------------------------------------

      this.authService
        .validateFace(face)
        .pipe(

          finalize(() => {

            this.cameraLoading = false;

            this.cdr.detectChanges();

          })

        )
        .subscribe({

          next: (response) => {

            console.log(
              'Face validation response:',
              response
            );

            if (!response.valid) {

              this.faceCaptured = false;

              this.capturedFace = null;

              this.faceErrorMessage =
                response.message ||
                'Face verification failed. Please try again.';

              this.cdr.detectChanges();

              this.scrollTo(
                this.cameraContainer
              );

              return;
            }

            // --------------------------------------------------
            // FACE + ANTI-SPOOFING PASSED
            // --------------------------------------------------

            this.capturedFace = face;

            this.faceCaptured = true;

            this.faceErrorMessage = '';

            this.cdr.detectChanges();

          },

          error: (error) => {

            console.error(
              'Face validation failed:',
              error
            );

            this.faceCaptured = false;

            this.capturedFace = null;

            this.faceErrorMessage =
              error?.error?.detail ||
              'Unable to verify your face. Please try again.';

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

      this.cameraLoading = false;

      this.faceCaptured = false;

      this.capturedFace = null;

      this.faceErrorMessage =
        error instanceof Error
          ? error.message
          : 'Unable to capture your face. Please try again.';

      this.cdr.detectChanges();

    }

  }

  // ==========================================================
  // RETAKE FACE
  // ==========================================================

  retakeFace(): void {

    this.faceCaptured = false;

    this.capturedFace = null;

    this.cameraLoading = false;

    this.faceErrorMessage = '';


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
  // REGISTER ERROR
  // ==========================================================

  private getRegisterErrorMessage(
    error: any
  ): string {

    if (error?.status === 409) {

      return (
        error?.error?.detail ||
        'An account with this email already exists.'
      );

    }


    if (
      error?.status === 400 ||
      error?.status === 422
    ) {

      return (
        error?.error?.detail ||
        'Unable to process the face image.'
      );

    }


    return (
      error?.error?.detail ||
      'Unable to create your account. Please try again.'
    );

  }


  // ==========================================================
  // CLEAR FIELD ERRORS
  // ==========================================================

  clearNameError(): void {

    this.nameError = '';

  }


  clearEmailError(): void {

    this.emailError = '';

  }


  clearPasswordError(): void {

    this.passwordError = '';
    this.confirmPasswordError = '';

  }


  clearConfirmPasswordError(): void {

    this.confirmPasswordError = '';
    this.passwordError = '';

  }


  // ==========================================================
  // PASSWORD VISIBILITY
  // ==========================================================

  togglePassword(): void {

    this.showPassword =
      !this.showPassword;

  }


  toggleConfirmPassword(): void {

    this.showConfirmPassword =
      !this.showConfirmPassword;

  }


  // ==========================================================
  // CLEANUP
  // ==========================================================

  ngOnDestroy(): void {

    this.stopCamera();

  }

}