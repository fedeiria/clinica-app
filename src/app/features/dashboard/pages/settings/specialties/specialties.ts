import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

import { ISpecialty } from '../../../../../shared/models/interfaces/specialty/ispecialty';
import { SpecialtyService } from '../../../../../core/services/specialty/specialty-service';
import { ModalService } from '../../../../../core/services/modals/modal-service';

@Component({
  selector: 'app-specialties',
  standalone: false,
  templateUrl: './specialties.html',
  styleUrl: './specialties.scss'
})
export class Specialties implements OnInit {

  // Spinner
  public isLoading: boolean = false;

  // Formulario reactivo para la especialidad
  public specialtyForm: FormGroup;

  // Lista de especialidades
  public specialties: ISpecialty[] = [];

  // Estado de edición
  public isEditing: boolean = false;

  // ID de la especialidad actual (para edición)
  private currentId: string | null = null;

  constructor(private formBuilder: FormBuilder, private modalService: ModalService, private specialtyService: SpecialtyService) {
    this.specialtyForm = this.formBuilder.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: ['']
    });
  }

  ngOnInit(): void {
    this.loadSpecialties();
  }

  /**
   * Carga las especialidades desde el servicio y maneja errores
   */
  public async loadSpecialties(): Promise<void> {
    this.isLoading = true;

    try {
      this.specialties = await this.specialtyService.getSpecialties();
    }
    catch (error) {
      console.error('Error al cargar especialidades: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudieron cargar las especialidades. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true,
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Maneja el envío del formulario para crear o actualizar una especialidad
   */
  public async onSubmit(): Promise<void> {
    if (this.specialtyForm.valid) {
      const data: ISpecialty = {
        id: this.currentId || undefined,
        ...this.specialtyForm.value,
        active: this.isEditing ? this.specialties.find(s => s.id === this.currentId)?.active : true
      };

      try {
        await this.specialtyService.saveSpecialty(data);
        await this.loadSpecialties(); // Recarga la lista

        this.resetForm();
      }
      catch (error) {
        console.error('Error al guardar: ', error);

        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No se pudo guardar la especialidad. Por favor, recargue la página e inténtelo nuevamente.',
          showConfirmButton: true,
        });
      }
    }
  }

  /**
   * Edita una especialidad existente
   * @param item Especialidad a editar
   */
  public onEdit(item: ISpecialty): void {
    this.isEditing = true;
    this.currentId = item.id!;

    this.specialtyForm.patchValue({
      name: item.name,
      description: item.description
    });
  }

  /**
   * Cambia el estado activo de una especialidad
   * @param item Especialidad a modificar
   */
  public async toggleActive(item: ISpecialty): Promise<void> {
    try {
      const newStatus = !item.active;
      await this.specialtyService.updateStatus(item.id!, newStatus);
      item.active = newStatus;
    }
    catch (error) {
      console.error('Error al cambiar estado: ', error);
    }
  }

  /**
   * Cancela la edición y resetea el formulario
   */
  public cancelEdit(): void {
    this.resetForm();
  }

  /**
   * Resetea el formulario y el estado de edición
   */
  private resetForm(): void {
    this.isEditing = false;
    this.currentId = null;
    this.specialtyForm.reset();
  }
}