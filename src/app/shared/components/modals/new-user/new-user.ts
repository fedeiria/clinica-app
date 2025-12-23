import { Component, output, OutputEmitterRef, OnInit } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, Validators, ValidatorFn, AbstractControl, ValidationErrors } from '@angular/forms';
import { Role } from '../../../models/enums/role';
import { AuthService } from '../../../../core/services/auth/auth-service';
import { CustomValidators } from '../../../../core/services/validators/custom-validators';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { MEDICAL_COVERAGES_OPTIONS, MEDICAL_SPECIALTIES_OPTIONS } from '../../../models/constants/formatted-options-keys';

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

  public readonly medicalCoverageList = MEDICAL_COVERAGES_OPTIONS;
  public readonly specialtiesList = MEDICAL_SPECIALTIES_OPTIONS;

  public newUserForm!: FormGroup;
  public profileImagePreview: string | null = null;

  constructor(private formBuilder: NonNullableFormBuilder, private authService: AuthService, private customValidatorsService: CustomValidators, private modalService: ModalService) { }

  ngOnInit(): void {
    this.initForm();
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
        validators: [Validators.required, Validators.pattern(this.customValidatorsService.EMAIL_REGEX)],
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
      specialties: [[] as string[]],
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
   * Setea el rol del usuario
   * @param role Valor del rol a setear
   */
  public setRole(role: Role): void {
    this.selectedRole = role;
    this.updateValidators();
  }

  private updateValidators(): void {
    const coverage = this.newUserForm.get('medicalCoverage');
    const specialties = this.newUserForm.get('specialties');

    // Reset de validadores
    coverage?.clearValidators();
    specialties?.clearValidators();

    if (this.selectedRole === Role.PACIENTE) {
      coverage?.setValidators([Validators.required]);
    } else if (this.selectedRole === Role.ESPECIALISTA) {
      specialties?.setValidators([Validators.required, Validators.minLength(1)]);
    }

    coverage?.updateValueAndValidity();
    specialties?.updateValueAndValidity();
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

    this.isLoading = true;
    try {
      const data = {
        ...this.newUserForm.getRawValue(),
        roleName: this.selectedRole,
        // Si es Admin, el especialista queda aprobado por defecto o viceversa según tu lógica
        approved: this.selectedRole === Role.ESPECIALISTA ? true : null
      };

      await this.authService.register(data);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: `Usuario ${this.selectedRole} creado correctamente.`,
        showConfirmButton: true
      });

      this.close.emit();
    }
    catch (error) {
      console.error(error);
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Getters para el HTML
   */
  get f() {
    return this.newUserForm.controls;
  }
}