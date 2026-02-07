import { Component, output, OutputEmitterRef, OnInit } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, Validators, ValidatorFn, AbstractControl, ValidationErrors, FormControl } from '@angular/forms';

import { Role } from '../../../models/enums/role/role';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { MEDICAL_COVERAGES_OPTIONS } from '../../../models/constants/formatted-options-keys';
import { OTHER_COVERAGE_KEY } from '../../../models/constants/special-keys';
import { SpecialtyService } from '../../../../core/services/specialty/specialty-service';
import { ISpecialty } from '../../../models/interfaces/specialty/ispecialty';

@Component({
  selector: 'app-new-user',
  standalone: false,
  templateUrl: './new-user.html',
  styleUrl: './new-user.scss',
})
export class NewUser implements OnInit {

  // Spinner
  public isLoading: boolean = false;

  // Emitter para el cierre del formulario
  public close: OutputEmitterRef<void> = output<void>();

  // Manejo de roles
  public Role = Role;
  public selectedRole: Role = Role.PACIENTE;

  // Edades permitidas (usadas para la validación de la fecha de nacimiento)
  private readonly MAX_AGE = 115
  private readonly MIN_AGE_PATIENT = 18;

  // Listado de coberturas medicas
  public readonly medicalCoverageList = MEDICAL_COVERAGES_OPTIONS;
  public readonly OTHER_COVERAGE_KEY = OTHER_COVERAGE_KEY;

  // Array para las especialidades de la DB
  public specialtiesFromDb: ISpecialty[] = [];

  public newUserForm!: FormGroup;
  public profileImagePreview: string | null = null;

  constructor(private formBuilder: NonNullableFormBuilder, private authService: AuthService, private customValidatorService: CustomValidatorService, private modalService: ModalService, private specialtyService: SpecialtyService) { }

  ngOnInit(): void {
    this.initForm();

    setTimeout(() => {
      this.subscribeToMedicalCoverage();
      this.loadSpecialties();
    });
  }

  /**
   * Carga las especialidades desde el servicio y maneja errores
   */
  private async loadSpecialties(): Promise<void> {
    try {
      const allSpecialties = await this.specialtyService.getSpecialties();
      // Filtro solo las activas para que el médico no se registre en una "deshabilitada"
      this.specialtiesFromDb = allSpecialties.filter(s => s.active);
    }
    catch (error) {
      console.error('Error al cargar especialidades: ', error);
      
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudieron cargar las especialidades. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true,
      });
    }
  }

  /**
   * Inicializa el formulario de nuevo usuario con sus validadores
   */
  private initForm(): void {
    this.newUserForm = this.formBuilder.group({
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
      }),

      // Especialidades Medicas
      specialties: this.formBuilder.control<string[]>([], {
        validators: [Validators.required],
        updateOn: 'change'
      }),
    }, {
      validators: this.customValidatorService.confirmPassword()
    });

    this.updateValidators();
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
   * de nacimiento esté dentro de un rango [minAge, maxAge]
   * @param minAge Edad mínima permitida
   * @param maxAge Edad máxima permitida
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
   * @param event Accion a ejecutar
   */
  public onDniInput(event: any): void {
    const input = event.target as HTMLInputElement;
    const cleanedValue = input.value.replace(/[^0-9]/g, '');

    // Actualizo el valor del control de forma manual para evitar desincronización
    this.dni.setValue(cleanedValue, { emitEvent: false });
  }

  /**
   * Setea el rol del usuario
   * @param role Valor del rol a setear
   */
  public setRole(role: Role): void {
    this.selectedRole = role;
    this.updateValidators();
  }

  /**
   * Suscripcion a los cambios de seleccion de 'Cobertura Medica' y 'Especialidades Medicas'
   */
  private subscribeToMedicalCoverage(): void {
    // Lógica para Cobertura Medica
    this.newUserForm.get('medicalCoverage')?.valueChanges.subscribe(value => {
      const otherControl = this.newUserForm.get('otherMedicalCoverage');

      if (value === OTHER_COVERAGE_KEY) {
        otherControl?.enable();
        otherControl?.setValidators([Validators.required, Validators.minLength(2)]);
      }
      else {
        otherControl?.disable();
        otherControl?.patchValue('');
      }

      otherControl?.updateValueAndValidity();
    });
  }

  /**
   * Actualiza los validadores para los campos 'medicalCoverage' y 'specialties'
   */
  private updateValidators(): void {
    const medicalCoverageControl = this.newUserForm.get('medicalCoverage');
    const specialtiesControl = this.newUserForm.get('specialties');
    const otherMedicalControl = this.newUserForm.get('otherMedicalCoverage');

    // Reset total
    [medicalCoverageControl, specialtiesControl, otherMedicalControl].forEach(control => {
      control?.clearValidators();
      control?.disable(); // Deshabilito todo
    });

    if (this.selectedRole === Role.PACIENTE) {
      medicalCoverageControl?.enable();
      medicalCoverageControl?.setValidators([Validators.required]);
    }
    else if (this.selectedRole === Role.ESPECIALISTA) {
      specialtiesControl?.enable();
      specialtiesControl?.setValidators([Validators.required]);
    }

    this.newUserForm.updateValueAndValidity();
  }

  /**
   * Previsualiza la imagen del formulario
   * @param event Accion del usuario
   */
  public onImageChange(event: any): void {
    const file = event.target.files[0];

    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.profileImagePreview = reader.result as string;
        this.newUserForm.patchValue({ profileImage: this.profileImagePreview });
      };

      reader.readAsDataURL(file);
    }
  }

  /**
   * Envia la informacion del formulario y crea un nuevo usuario
   * @returns Promise<void>
   */
  async onSubmit(): Promise<void> {
    if (this.newUserForm.invalid) return;

    // Aseguro que haya una imagen seleccionada
    if (!this.profileImagePreview) {
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Debe seleccionar una foto de perfil.',
        showConfirmButton: true
      });

      return;
    }

    this.isLoading = true;

    try {
      const formValue = this.newUserForm.getRawValue();
      const { otherMedicalCoverage, repeatPassword, specialties, ...baseData } = formValue;

      let finalData: any = {
        ...baseData, // Nombre, apellido, email, password, etc.
        roleName: this.selectedRole,
        profileImageFile: this.profileImagePreview
      };

      // --- LÓGICA PARA ESPECIALISTA ---
      if (this.selectedRole === Role.ESPECIALISTA) {
        finalData.medicalSpecialty = formValue.specialties;
        finalData.specialtyApprovedByAdmin = false;
      }

      // --- LÓGICA PARA PACIENTE ---
      if (this.selectedRole === Role.PACIENTE && formValue.medicalCoverage === this.OTHER_COVERAGE_KEY) {
        finalData.medicalCoverage = formValue.otherMedicalCoverage;
      }

      // Llamada al servicio
      await this.authService.register(finalData);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: `El usuario ${this.selectedRole.toLowerCase()} ha sido creado correctamente.`,
        showConfirmButton: true
      });

      this.close.emit();
    }
    catch (error: any) {
      console.error('Error al crear usuario: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo crear el usuario: ' + (error.message || 'Error desconocido'),
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Getters para el HTML
   */
  // GETTERS
  get name(): FormControl<string> {
    return (this.newUserForm?.get('name') as FormControl) ?? new FormControl('');
  }

  get surname(): FormControl<string> {
    return (this.newUserForm?.get('surname') as FormControl<string>) ?? new FormControl('');
  }

  get dateOfBirth(): FormControl<string | null> {
    return (this.newUserForm?.get('dateOfBirth') as FormControl<string | null>) ?? new FormControl(null);
  }

  get dni(): FormControl<string | null> {
    return (this.newUserForm?.get('dni') as FormControl<string | null>) ?? new FormControl(null);
  }

  get genre(): FormControl<string> {
    return (this.newUserForm?.get('genre') as FormControl<string>) ?? new FormControl('');
  }

  get email(): FormControl<string> {
    return (this.newUserForm?.get('email') as FormControl) ?? new FormControl('');
  }

  get password(): FormControl<string> {
    return (this.newUserForm?.get('password') as FormControl<string>) ?? new FormControl('');
  }

  get repeatPassword(): FormControl<string> {
    return (this.newUserForm?.get('repeatPassword') as FormControl<string>) ?? new FormControl('');
  }

  get medicalCoverage(): FormControl<string> {
    return (this.newUserForm?.get('medicalCoverage') as FormControl<string>) ?? new FormControl('');
  }

  get otherMedicalCoverage(): FormControl<string> {
    return (this.newUserForm?.get('otherMedicalCoverage') as FormControl<string>) ?? new FormControl('');
  }

  get profileImage(): FormControl {
    return (this.newUserForm?.get('profileImage') as FormControl) ?? new FormControl(null);
  }

  get specialties(): FormControl<string[]> {
    return this.newUserForm?.get('specialties') as FormControl<string[]> ?? new FormControl([]);
  }
}
