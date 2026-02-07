import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { ReCaptchaV3Service } from 'ng-recaptcha';
import { ChangeDetectorRef, Component } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

import { Role } from '../../../../shared/models/enums/role/role';
import { IPatientRegisterData } from '../../../../shared/models/interfaces/register/ipatient-register-data';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { OTHER_COVERAGE_KEY } from '../../../../shared/models/constants/special-keys';
import { IDropdownSelectOption } from '../../../../shared/models/interfaces/dropdown-select/idropdown-select-option';
import { MEDICAL_COVERAGES_OPTIONS } from '../../../../shared/models/constants/formatted-options-keys';
import { RecaptchaService } from '../../../../core/services/recaptcha/recaptcha-service';
import { ClinicalParamsService } from '../../../../core/services/clinical-params/clinical-params-service';

@Component({
  selector: 'app-register',
  standalone: false,
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {

  // Spinner
  public isLoading: boolean = false;

  // Recaptcha
  public isRecaptchaEnabled: boolean = true;

  // Roles
  public Role = Role;

  // Edades permitidas (usadas para la validación de la fecha de nacimiento)
  private readonly MAX_AGE = 115
  private readonly MIN_AGE_PATIENT = 18;

  // Opcion 'Otra' en los dropdown/select 'medicalCoverage'
  public readonly OTHER_COVERAGE_KEY = OTHER_COVERAGE_KEY;

  // Listas de Coberturas medicas
  public readonly medicalCoverageList: IDropdownSelectOption[] = MEDICAL_COVERAGES_OPTIONS;

  // Propiedad para previsualizar la imagen seleccionada
  public profileImagePreview: string | null = null;

  // Propiedad para trackear validaciones
  public registerForm!: FormGroup;

  constructor(private authService: AuthService, private clinicalParamsService: ClinicalParamsService, private customValidatorService: CustomValidatorService, private cdr: ChangeDetectorRef, private formBuilder: NonNullableFormBuilder, private modalService: ModalService, private recaptchaService: RecaptchaService, private recaptchaV3Service: ReCaptchaV3Service, private router: Router) { }

  ngOnInit(): void {
    this.initForm();

    setTimeout(() => {
      this.resetConditionalControls();
      this.setupMedicalCoverageSubscription();
    });
    
    this.initializeRecaptchaConfig();
  }

  // Define la estructura base del formulario
  private initForm(): void {
    this.registerForm = this.formBuilder.group({
      
      // Datos comunes
      name: this.formBuilder.control('', {
        validators: [Validators.required, Validators.pattern(/^[A-Za-zÀ-ÿ\u00f1\u00d1 ]+$/)],
        updateOn: 'blur'
      }),
      surname: this.formBuilder.control('', {
        validators: [Validators.required, Validators.pattern(/^[A-Za-zÀ-ÿ\u00f1\u00d1 ]+$/)],
        updateOn: 'blur'
      }),
      dateOfBirth: this.formBuilder.control<string | null>(null, {
        validators: [Validators.required, this.validateMinMaxAge(this.MIN_AGE_PATIENT, this.MAX_AGE)],
        updateOn: 'change'
      }),
      dni: this.formBuilder.control<string | null>(null, {
        validators: [Validators.required, Validators.minLength(7), Validators.maxLength(8)],
        updateOn: 'change'
      }),
      genre: this.formBuilder.control<string>('', {
        validators: [Validators.required],
        updateOn: 'change'
      }),
      email: this.formBuilder.control('', {
        validators: [Validators.required, Validators.pattern(this.customValidatorService.EMAIL_REGEX)],
        updateOn: 'blur'
      }),
      password: this.formBuilder.control('', {
        validators: [Validators.required, Validators.minLength(8), Validators.maxLength(25)],
        updateOn: 'change'
      }),
      repeatPassword: this.formBuilder.control('', {
        validators: [Validators.required],
        updateOn: 'change'
      }),

      // Imagen de perfil
      profileImage: this.formBuilder.control<string | null>(null, [Validators.required]),

      // Datos de Paciente
      medicalCoverage: this.formBuilder.control('', {
        validators: [Validators.required],
        updateOn: 'change'
      }),
      otherMedicalCoverage: this.formBuilder.control({ value: '', disabled: true }, {
        validators: [Validators.required, Validators.minLength(2), Validators.maxLength(25)],
        updateOn: 'change'
      })
    },
      {
        validators: this.customValidatorService.confirmPassword()
      }
    );
  }

  // ----------------------------------------------------------------------
  // LÓGICA DE FECHAS Y EDAD
  // ----------------------------------------------------------------------

  /**
   * Calcula la edad a partir de una fecha de nacimiento
   * @param dateOfBirthString Fecha de nacimiento en formato YYYY-MM-DD
   * @returns La edad en años
   */
  private calculateAge(dateOfBirthString: string): number {
      const birthDate = new Date(dateOfBirthString);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDifference = today.getMonth() - birthDate.getMonth();
      
      if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age;
  }

  /**
   * Validador personalizado para asegurar que la edad calculada a partir de la fecha
   * de nacimiento esté dentro de un rango [minAge, maxAge].
   * @param minAge Edad mínima permitida.
   * @param maxAge Edad máxima permitida.
   */
  private validateMinMaxAge(minAge: number, maxAge: number): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const dateOfBirthValue = control.value;

      if (!dateOfBirthValue) {
        return null; // El validador Validators.required se encarga de esto.
      }

      const age = this.calculateAge(dateOfBirthValue);

      if (age < minAge) {
        return { minAge: { requiredMinAge: minAge, actualAge: age } };
      }
      
      if (age > maxAge) {
        return { maxAge: { requiredMaxAge: maxAge, actualAge: age } };
      }

      return null;
    };
  }

  /**
   * Obtiene la fecha máxima permitida para el input type="date" (hoy)
   */
  public getMaxDateForInput(): string {
    return new Date().toISOString().split('T')[0];
  }

  /**
   * Bloquea cualquier tecla que no sea un número (0-9)
   * @param event 
   */
  public onlyNumbers(event: KeyboardEvent): void {
    const pattern = /[0-9]/;
    const inputChar = String.fromCharCode(event.charCode);

    if (!pattern.test(inputChar)) {
      event.preventDefault();
    }
  }

  /**
   * Limpia el campo si el usuario pega texto con letras o caracteres especiales
   * @param event 
   */
  public onDniInput(event: any): void {
    const input = event.target as HTMLInputElement;
    const cleanedValue = input.value.replace(/[^0-9]/g, '');
    
    // Actualizo el valor del control de forma manual para evitar desincronización
    this.dni.setValue(cleanedValue, { emitEvent: false });
  }

  // ----------------------------------------------------------------------
  // LÓGICA DE ROLES Y VALIDACIÓN CONDICIONAL
  // ----------------------------------------------------------------------

  /**
   * Maneja el menu de seleccion de cobertura medica del paciente
   * @returns void
   */
  private setupMedicalCoverageSubscription(): void {
    const medicalCoverageControl = this.registerForm.get('medicalCoverage');
    const otherMedicalCoverageControl = this.registerForm.get('otherMedicalCoverage');

    if (!medicalCoverageControl || !otherMedicalCoverageControl) return;

    medicalCoverageControl.valueChanges.subscribe((value: string | null) => {
      
      this.capitalizeFirstLetter(medicalCoverageControl.value);

      // Habilito / Valido si se selecciona la opción 'Otra'
      if (value === this.OTHER_COVERAGE_KEY) {
        otherMedicalCoverageControl.setValidators([Validators.required, Validators.minLength(2), Validators.maxLength(25)]);
        otherMedicalCoverageControl.enable();
        this.capitalizeFirstLetter(otherMedicalCoverageControl.value);
      }
      else {
        // Limpio si no se selecciona 'Otra'
        otherMedicalCoverageControl.clearValidators();
        otherMedicalCoverageControl.disable();
        otherMedicalCoverageControl.reset('');
      }

      otherMedicalCoverageControl.updateValueAndValidity();
    });
  }

  /**
   * Resetea controles y ajusta validadores de edad y campos específicos.
   */
  private resetConditionalControls(): void {
    const dateOfBirthControl = this.registerForm.get('dateOfBirth');
    const medicalCoverageControl = this.registerForm.get('medicalCoverage');

    // Reseteo y limpio validadores de campos específicos
    medicalCoverageControl?.clearValidators();
    medicalCoverageControl?.reset('');

    // Ajusto el validador de Fecha de Nacimiento
    const minAge = this.MIN_AGE_PATIENT

    dateOfBirthControl?.setValidators([
      Validators.required, 
      this.validateMinMaxAge(minAge, this.MAX_AGE)
    ]);

    dateOfBirthControl?.updateValueAndValidity();

    // Validador para Cobertura Medica
    medicalCoverageControl?.setValidators([Validators.required]);
    
    // Reseteo los controles condicionales
    medicalCoverageControl?.updateValueAndValidity();
  }

  /**
   * Manejo de la imagen de perfil
   * @param event Evento que se dispara al ejecutar la acción
   */
  public onImageChange(event: any): void {
    const file = event.target.files[0];

    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.profileImagePreview = reader.result as string;
        this.registerForm.patchValue({ profileImage: this.profileImagePreview });
      };
      
      reader.readAsDataURL(file);
    }
  }

  // ----------------------------------------------------------------------
  // SUBMIT
  // ----------------------------------------------------------------------

  /**
   * Envia la información para la registración
   * @returns Promise<void>
   */
  async onSubmit(): Promise<void> {
    this.registerForm.markAllAsTouched();

    if (this.registerForm.invalid) return;

    this.isLoading = true;

    try {
      await firstValueFrom(this.recaptchaV3Service.execute('register'));

      // Preparación de los datos. Desestructuro profileImage del spread
      const { profileImage, ...formValue } = this.registerForm.getRawValue();

      const registerData: IPatientRegisterData = {
        ...formValue,
        roleName: Role.PACIENTE,
        profileImageFile: profileImage,
        medicalCoverage: formValue.medicalCoverage === this.OTHER_COVERAGE_KEY ? formValue.otherMedicalCoverage : formValue.medicalCoverage
      };

      // Registro en AuthService
      await this.authService.register(registerData);
      
      this.modalService.showConfirmationModalMessage({
        title: 'Clinica App',
        content: 'Registro exitoso. Por favor, confirme su dirección de correo electrónico para finalizar el proceso.',
        showConfirmButton: true
      });

      this.router.navigate(['/login']);
    }
    catch (error) {
      this.handleRegistrationError(error);
    }
    finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  // ----------------------------------------------------------------------
  // MANEJO DE ERRORES DE LÓGICA DE REGISTRO Y CAPTCHA
  // ----------------------------------------------------------------------

  /**
   * Maneja y muestra el mensaje de error especifico o generico
   * @param error El objeto de error lanzado desde AuthService
   */
  private handleRegistrationError(error: any): void {
    console.error('[register.ts]: ', error);

    let title = 'Clinica App';
    let errorMessage = '';

    if (error && error.message === 'auth/email-already-in-use') {
      errorMessage = 'Ya existe un usuario registrado con el correo: ' + this.email.value + '. Por favor, utilice otra cuenta de correo electrónico para iniciar sesion.';
    }
    else if (error && error.message === 'auth/registration-failed') {
      errorMessage = 'Se produjo un error al registrar el usuario en el sistema. Por favor, recargue la página y reintente nuevamente.';
    }
    else if (error && error.message === 'auth/profile-creation-failed') {
      errorMessage = 'Se produjo un error al crear el perfil del usuario en el sistema. Por favor, recargue la página y reintente nuevamente.';
    }
    else if (error && error.message === 'recaptcha/invalid-token') {
      errorMessage = 'La verificación de seguridad (reCAPTCHA) falló. Por favor, recargue la página y reintente nuevamente.';
    }
    else {
      errorMessage = 'Ocurrió un error inesperado durante el registro.';
    }

    this.modalService.showConfirmationModalMessage({
      title: title,
      content: errorMessage,
      showConfirmButton: true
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
      console.error('[Register] Error al cargar configuración de reCAPTCHA: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo cargar la configuración de seguridad. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });

      // Fallback de seguridad: habilitado por defecto si falla la red
      this.isRecaptchaEnabled = true;
    }
    finally {
      await this.recaptchaService.updateRecaptchaVisibility(this.isRecaptchaEnabled);
      this.cdr.detectChanges();
    }
  }

  /**
   * Maneja los errores emitidos por el componente ng-recaptcha
   */
  public handleRecaptchaError(error: any): void {
    console.error("Error de reCAPTCHA:", error);

    this.modalService.showConfirmationModalMessage({
      title: 'Clinica App',
      content: 'Se produjo un error de seguridad (reCAPTCHA). Por favor, intente recargar la página.',
      showConfirmButton: true
    });
  }

  /**
   * Pone en mayuscula la primera letra de un string
   * @param str El string a capitalizar
   * @returns El string capitalizado
   */
  private capitalizeFirstLetter(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  // GETTERS
  get name(): FormControl<string> {
    return (this.registerForm?.get('name') as FormControl) ?? new FormControl('');
  }

  get surname(): FormControl<string> {
    return (this.registerForm?.get('surname') as FormControl<string>) ?? new FormControl('');
  }

  get dateOfBirth(): FormControl<string | null> {
    return (this.registerForm?.get('dateOfBirth') as FormControl<string | null>) ?? new FormControl(null);
  }

  get dni(): FormControl<string | null> {
    return (this.registerForm?.get('dni') as FormControl<string | null>) ?? new FormControl(null);
  }

  get genre(): FormControl<string> {
    return (this.registerForm?.get('genre') as FormControl<string>) ?? new FormControl('');
  }

  get email(): FormControl<string> {
    return (this.registerForm?.get('email') as FormControl) ?? new FormControl('');
  }

  get password(): FormControl<string> {
    return (this.registerForm?.get('password') as FormControl<string>) ?? new FormControl('');
  }

  get repeatPassword(): FormControl<string> {
    return (this.registerForm?.get('repeatPassword') as FormControl<string>) ?? new FormControl('');
  }

  get medicalCoverage(): FormControl<string> {
    return (this.registerForm?.get('medicalCoverage') as FormControl<string>) ?? new FormControl('');
  }

  get otherMedicalCoverage(): FormControl<string> {
    return (this.registerForm?.get('otherMedicalCoverage') as FormControl<string>) ?? new FormControl('');
  }

  get profileImage(): FormControl {
    return (this.registerForm?.get('profileImage') as FormControl) ?? new FormControl(null);
  }
}
