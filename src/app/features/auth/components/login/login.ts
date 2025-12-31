import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormControl, FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';

import { Role } from '../../../../shared/models/enums/role/role';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { ModalService } from '../../../../core/services/modals/modal-service';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {

  // Manejo de roles
  public Role = Role;

  // Spinner
  public isLoading: boolean = false;

  public loginForm!: FormGroup<{
    email: FormControl<string>;
    password: FormControl<string>;
  }>;

  constructor(private authService: AuthService, private customValidatorService: CustomValidatorService, private formBuilder: NonNullableFormBuilder, private modalService: ModalService, private router: Router) { }

  ngOnInit(): void {
    this.loginForm = this.formBuilder.group(
      {
        email: this.formBuilder.control('', {
          validators: [Validators.required, Validators.pattern(this.customValidatorService.EMAIL_REGEX)],
          updateOn: 'blur'
        }),
        password: this.formBuilder.control('', {
          validators: [Validators.required],
          updateOn: 'change'
        })
      }
    );
  }

  // GETTERS
  get email(): FormControl<string> {
    return this.loginForm.controls.email;
  }

  get password(): FormControl<string> {
    return this.loginForm.controls.password;
  }

  /**
   * Loguea el usuario en el sitio
   * @returns Promise <void>
   */
  public async onSubmit(): Promise<void> {
    this.isLoading = true;

    try {
      // Llamo a authService para obtener el usuario autenticado
      const user: IUserProfile = await this.authService.signIn(this.email.value, this.password.value);
      console.log(user);
      
      this.router.navigate(['/dashboard']);
    }
    catch (error: any) {
      const errorCode = error.message;
      const messageToUser = this.showLoginErrorMessage(errorCode);

      this.modalService.showConfirmationModalMessage({
        title: 'Clinica App',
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
}
