import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';

import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { MEDICAL_COVERAGES_OPTIONS } from '../../../models/constants/formatted-options-keys';
import { OTHER_COVERAGE_KEY } from '../../../models/constants/special-keys';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { UserService } from '../../../../core/services/user/user-service';

@Component({
  selector: 'app-edit-profile',
  standalone: false,
  templateUrl: './edit-profile.html',
  styleUrl: './edit-profile.scss',
})
export class EditProfile implements OnInit {

  // Recibo el perfil del usuario como input para mostrar los datos actuales en el formulario
  @Input() user!: IUserProfile;

  // Emito un evento con el perfil actualizado para que el componente padre pueda refrescar los datos después de la actualización
  @Output() profileUpdated = new EventEmitter<IUserProfile>();

  // Emito un evento para cerrar el modal después de guardar los cambios o cancelar la edición
  @Output() close = new EventEmitter<void>();

  // Spinner
  public isLoading: boolean = false;

  // Formulario reactivo para editar el perfil del usuario
  public editForm!: FormGroup;

  // Opciones de cobertura médica para el select, incluyendo la opción "Otra"
  public readonly medicalCoverageList = MEDICAL_COVERAGES_OPTIONS;
  public readonly OTHER_COVERAGE_KEY = OTHER_COVERAGE_KEY;

  constructor(private formBuilder: NonNullableFormBuilder, private modalService: ModalService, private userService: UserService) { }

  ngOnInit(): void {
    this.initForm();
  }

  /**
   * Inicializa el formulario con los datos del usuario.
   * Si la cobertura médica del usuario no está en la lista predefinida, se selecciona "Otra" y se habilita el campo para ingresar la cobertura personalizada.
   */
  private initForm(): void {
    // Verifico si la cobertura actual es una de las opciones predefinidas
    const isOther = !this.medicalCoverageList.some(option => option.label === this.user.medicalCoverage);
    
    this.editForm = this.formBuilder.group({
      medicalCoverage: [isOther ? OTHER_COVERAGE_KEY : this.user.medicalCoverage, [Validators.required]],
      otherMedicalCoverage: [isOther ? this.user.medicalCoverage : '', [Validators.minLength(2)]]
    });

    // Lógica para habilitar/deshabilitar el campo "Otra"
    this.toggleOtherControl(this.editForm.get('medicalCoverage')?.value);
    
    this.editForm.get('medicalCoverage')?.valueChanges.subscribe(value => {
      this.toggleOtherControl(value);
    });
  }

  /**
   * Habilita o deshabilita el campo "Otra cobertura médica" según el valor seleccionado en el campo principal.
   * @param value Valor seleccionado en el campo de cobertura médica. Si es "Otra", se habilita el campo para ingresar la cobertura personalizada; de lo contrario, se deshabilita y se limpian las validaciones.
   */
  private toggleOtherControl(value: string): void {
    const otherControl = this.editForm.get('otherMedicalCoverage');

    if (value === OTHER_COVERAGE_KEY) {
      otherControl?.enable();
      otherControl?.setValidators([Validators.required]);
    }
    else {
      otherControl?.disable();
      otherControl?.clearValidators();
    }
    otherControl?.updateValueAndValidity();
  }

  /**
   * Guarda los cambios realizados en el perfil del usuario.
   * Si el formulario es inválido, no se realiza ninguna acción.
   * @returns Promise<void>
   */
  public async onSave(): Promise<void> {
    if (this.editForm.invalid) return;

    this.isLoading = true;
    try {
      const { medicalCoverage, otherMedicalCoverage } = this.editForm.getRawValue();
      
      const finalCoverage = (medicalCoverage === OTHER_COVERAGE_KEY) 
        ? otherMedicalCoverage 
        : medicalCoverage;

      await this.userService.updateUserProfile(this.user.id, {
        medicalCoverage: finalCoverage
      });

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Perfil actualizado correctamente.',
        showConfirmButton: true
      });

      this.profileUpdated.emit();
      this.close.emit();
    }
    catch (error) {
      console.error('Error al actualizar cobertura: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Hubo un error al actualizar tu perfil. Por favor, recarga la página e intenta nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }
}
