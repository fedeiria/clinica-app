import { Component, output, OutputEmitterRef, OnInit } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, Validators, ValidatorFn, AbstractControl, ValidationErrors, FormControl } from '@angular/forms';

import { Role } from '../../../models/enums/role/role';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { MEDICAL_COVERAGES_OPTIONS, MEDICAL_SPECIALTIES_OPTIONS } from '../../../models/constants/formatted-options-keys';
import { OTHER_COVERAGE_KEY, OTHER_SPECIALTY_KEY } from '../../../models/constants/special-keys';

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

  // Listado de coberturas medicas y especialidades medicas
  public readonly medicalCoverageList = MEDICAL_COVERAGES_OPTIONS;
  public readonly specialtiesList = MEDICAL_SPECIALTIES_OPTIONS;

  // Manejo de opciones 'otra' para 'Paciente' y 'Especialista'
  public readonly OTHER_COVERAGE_KEY = OTHER_COVERAGE_KEY;
  public readonly OTHER_SPECIALTY_KEY = OTHER_SPECIALTY_KEY;

  // Array para guardar 'Otras' especialidades
  public otherSpecialtiesArray: string[] = [];

  public newUserForm!: FormGroup;
  public profileImagePreview: string | null = null;

  constructor(private formBuilder: NonNullableFormBuilder, private authService: AuthService, private customValidatorService: CustomValidatorService, private modalService: ModalService) { }

  ngOnInit(): void {
    this.initForm();
    this.subscribeToMedicalCoverageAndMedicalSpecialties();
  }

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
      profileImage: [null, [Validators.required]],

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
        validators: [Validators.required, this.validateOtherSpecialtyRequired()],
        updateOn: 'change'
      }),
      otherSpecialty: this.formBuilder.control<string>({ value: '', disabled: true }, {
        validators: [Validators.required, Validators.minLength(2), Validators.maxLength(25)],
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
  private subscribeToMedicalCoverageAndMedicalSpecialties(): void {

    // Lógica para Cobertura Medica
    this.newUserForm.get('medicalCoverage')?.valueChanges.subscribe(value => {
      const otherControl = this.newUserForm.get('otherMedicalCoverage');

      if (value === OTHER_COVERAGE_KEY) {
        otherControl?.enable();
        otherControl?.setValidators([Validators.required, Validators.minLength(2)]);
      }
      else {
        otherControl?.disable();
        otherControl?.setValue('');
      }

      otherControl?.updateValueAndValidity();
    });

    // Lógica para Especialidades
    this.newUserForm.get('specialties')?.valueChanges.subscribe((values: string[]) => {
      const otherControl = this.newUserForm.get('otherSpecialty');

      if (values?.includes(OTHER_SPECIALTY_KEY)) {
        otherControl?.enable();
        otherControl?.setValidators([Validators.required, Validators.minLength(2)]);
      }
      else {
        otherControl?.disable();
        otherControl?.setValue('');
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
    const otherSpecialtyControl = this.newUserForm.get('otherSpecialty');

    // Reset total
    [medicalCoverageControl, specialtiesControl, otherMedicalControl, otherSpecialtyControl].forEach(control => {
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

    medicalCoverageControl?.updateValueAndValidity();
    specialtiesControl?.updateValueAndValidity();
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
   * Validador que comprueba que si se selecciona 'Otra' especialidad (que el array de especialidades personalizadas -otherSpecialtiesArray- no este vacio)
   * @returns La función validadora
   */
  private validateOtherSpecialtyRequired(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const selectedSpecialties: string[] = control.value;

      // Verifico si la clave 'Otra' esta seleccionada en el FormControl
      const otherSelected = selectedSpecialties?.includes(this.OTHER_SPECIALTY_KEY);

      // Si 'Otra' esta seleccionada y el array personalizado esta vacio, la validacion falla
      if (otherSelected && this.otherSpecialtiesArray.length === 0) {
        return { otherSpecialtyRequired: true };
      }

      // Validacion pasa (o 'Otra' no está seleccionada, o si lo esta y hay especialidades)
      return null;
    };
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

      let finalData: any = {
        ...formValue,
        roleName: this.selectedRole,
        profileImageFile: this.profileImagePreview
      };

      // --- LÓGICA PARA ESPECIALISTA ---
      if (this.selectedRole === Role.ESPECIALISTA) {
        let specialtiesArray = [...formValue.specialties];

        if (specialtiesArray.includes(this.OTHER_SPECIALTY_KEY)) {
          specialtiesArray = specialtiesArray.filter(s => s !== this.OTHER_SPECIALTY_KEY);
          specialtiesArray.push(formValue.otherSpecialty);
        }

        finalData.medicalSpecialty = specialtiesArray;
        finalData.specialtyApprovedByAdmin = false;
      }

      // --- LÓGICA PARA PACIENTE ---
      if (this.selectedRole === Role.PACIENTE) {
        if (formValue.medicalCoverage === this.OTHER_COVERAGE_KEY) {
          finalData.medicalCoverage = formValue.otherMedicalCoverage;
        }
      }

      // Limpieza: elimino campos que solo sirven para el formulario pero no para la DB
      delete finalData.otherSpecialty;
      delete finalData.otherMedicalCoverage;
      delete finalData.repeatPassword;
      delete finalData.profileImagePreview;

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
    return this.newUserForm.get('name') as FormControl<string>;
  }

  get surname(): FormControl<string> {
    return this.newUserForm.get('surname') as FormControl<string>;
  }

  get dateOfBirth(): FormControl<string | null> {
    return this.newUserForm.get('dateOfBirth') as FormControl<string | null>;
  }

  get dni(): FormControl<string | null> {
    return this.newUserForm.get('dni') as FormControl<string | null>;
  }

  get genre(): FormControl<string> {
    return this.newUserForm.get('genre') as FormControl<string>;
  }

  get email(): FormControl<string> {
    return this.newUserForm.get('email') as FormControl<string>;
  }

  get password(): FormControl<string> {
    return this.newUserForm.get('password') as FormControl<string>;
  }

  get repeatPassword(): FormControl<string> {
    return this.newUserForm.get('repeatPassword') as FormControl<string>;
  }

  get medicalCoverage(): FormControl<string> {
    return this.newUserForm.get('medicalCoverage') as FormControl<string>;
  }

  get otherMedicalCoverage(): FormControl<string> {
    return this.newUserForm.get('otherMedicalCoverage') as FormControl<string>;
  }

  get specialties(): FormControl<string[]> {
    return this.newUserForm.get('specialties') as FormControl<string[]>;
  }

  get otherSpecialty(): FormControl<string> {
    return this.newUserForm.get('specialties') as FormControl<string>;
  }

  get profileImage(): FormControl {
    return this.newUserForm.get('profileImage') as FormControl;
  }
}