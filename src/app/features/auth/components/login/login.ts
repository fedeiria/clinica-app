import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormControl, FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';
import { ReCaptchaV3Service } from 'ng-recaptcha';

import { Role } from '../../../../shared/models/enums/role/role';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { ClinicalParamsService } from '../../../../core/services/clinical-params/clinical-params-service';
import { RecaptchaService } from '../../../../core/services/recaptcha/recaptcha-service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnDestroy, OnInit {

  // Manejo de roles
  public Role = Role;

  // Spinner
  public isLoading: boolean = false;

  // Recaptcha
  public isRecaptchaEnabled: boolean = true;

  public loginForm!: FormGroup<{
    email: FormControl<string>;
    password: FormControl<string>;
  }>;

  constructor(private authService: AuthService, private clinicalParamsService: ClinicalParamsService, private customValidatorService: CustomValidatorService, private formBuilder: NonNullableFormBuilder, private modalService: ModalService, private recaptchaService: RecaptchaService, private recaptchaV3Service: ReCaptchaV3Service, private router: Router) { }

  ngOnInit(): void {
    this.initializeForm();
    this.initializeRecaptchaConfig();
  }

  // GETTERS
    get email(): FormControl<string> {
    return (this.loginForm?.get('email') as FormControl<string>) ?? new FormControl('');
  }

  get password(): FormControl<string> {
    return (this.loginForm?.get('password') as FormControl<string>) ?? new FormControl('');
  }

  /**
   * Loguea el usuario en el sitio
   * @returns Promise <void>
   */
  public async onSubmit(): Promise<void> {
    this.isLoading = true;

    try {
      let token: string | null = null;

      // Solo ejecuto si el switch está en TRUE
      if (this.isRecaptchaEnabled) {
          token = await firstValueFrom(this.recaptchaV3Service.execute('login'));

          if (!token) {
            console.warn('No se pudo obtener el token de reCAPTCHA');
            return;
          }
      }

      // Llamo a authService para obtener el usuario autenticado
      const user: IUserProfile = await this.authService.signIn(this.email.value, this.password.value);
      console.log(user);
      
      this.router.navigate(['/dashboard']);
    }
    catch (error: any) {
      const errorCode = error.message;
      const messageToUser = this.showLoginErrorMessage(errorCode);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: messageToUser,
        showConfirmButton: true
      });

      // Persisto el email ingresado por el usuario
      this.loginForm.controls.email.setValue(this.email.value);
      this.loginForm.controls.password.setValue('');
      this.loginForm.controls.password.markAsUntouched();
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Retorna mensajes de errores dependiendo el tipo de error
   * @param errorCode cadena con el error a evaluar
   * @returns mensaje de error personalizado
   */
  private showLoginErrorMessage(errorCode: string) {
    if (errorCode.includes('user/account-disabled')) {
      return 'Cuenta deshabilitada. Para mayor información contactese con soporte tecnico: soporte@clinica-app.com.ar.';
    }
    // Mapeo de validaciones / aprobaciones
    if (errorCode.includes('auth/email-not-confirmed')) {
      return 'Por favor, confirme su correo electrónico para poder iniciar sesión.';
    }

    if (errorCode.includes('auth/specialist-unapproved')) {
      return 'Acceso denegado. Su perfil de Especialista aún se encuentra pendiente de aprobación por un administrador.';
    }

    // Mapeo de errores de Autenticación de Supabase
    if (errorCode.includes('auth/invalid-credentials')) {
      return 'Usuario y/o contraseña incorrectos. Por favor, verifique sus credenciales y vuelva a intentar.';
    }

    // Mapeo de errores generales
    if (errorCode.includes('auth/missing-auth-user')) {
      return 'Error al obtener la sesión de usuario. Por favor, recargue la página y reintente nuevamente.';
    }

    if (errorCode.includes('auth/profile-missing')) {
      return 'Acceso denegado. El perfil de usuario no se pudo encontrar. Por favor, reintente mas tarde o contactese con nuestro soporte: soporte@clinica-app.com.ar.';
    }

    // Caso de error inesperado o no mapeado
    console.error('Error no mapeado:', errorCode);
    return 'Ocurrió un error inesperado al intentar iniciar sesión. Por favor, recargue la página y reintente nuevamente.';
  }

  /**
   * Configura la estructura y validaciones del formulario de acceso
   */
  private initializeForm(): void {
    this.loginForm = this.formBuilder.group({
      email: this.formBuilder.control('', {
        validators: [Validators.required, Validators.pattern(this.customValidatorService.EMAIL_REGEX)],
        updateOn: 'blur'
      }),
      password: this.formBuilder.control('', { validators: [Validators.required],
        updateOn: 'change'
      })
    });
  }

  /**
   * Consulta la configuración de la clínica y ajusta la visibilidad del reCAPTCHA
   */
  private async initializeRecaptchaConfig(): Promise<void> {
    try {
      const config = await this.clinicalParamsService.getClinicConfig();
      this.isRecaptchaEnabled = config?.recaptcha_enabled ?? true;

      // Sincronizo el badge visual con la configuración obtenida
      await this.recaptchaService.updateRecaptchaVisibility(this.isRecaptchaEnabled);
    }
    catch (error) {
      console.error('[Login] Error al cargar configuración de reCAPTCHA: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo cargar la configuración de seguridad. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });

      // Fallback de seguridad: habilitado por defecto si falla la red
      this.isRecaptchaEnabled = true;
    }
  }

  ngOnDestroy(): void {
    // Oculto el recaptcha al salir de la pantalla de login
    this.recaptchaService.updateRecaptchaVisibility(false);
  }
}
