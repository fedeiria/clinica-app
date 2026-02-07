import { Component, inject, OnInit } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';

import { ModalService } from '../../../../../core/services/modals/modal-service';
import { ClinicalParamsService } from '../../../../../core/services/clinical-params/clinical-params-service';

@Component({
  selector: 'app-operating-params',
  standalone: false,
  templateUrl: './operating-params.html',
  styleUrl: './operating-params.scss',
})
export class OperatingParams implements OnInit {
  
  // Spinner
  public isLoading: boolean = false;

  // Última actualización
  public lastUpdate: string | null = null;

  // Servicios
  private formBuilder = inject(NonNullableFormBuilder);

  // Días de la semana
  public weekDays = [
    { label: 'Lun', value: 1 },
    { label: 'Mar', value: 2 },
    { label: 'Mié', value: 3 },
    { label: 'Jue', value: 4 },
    { label: 'Vie', value: 5 },
    { label: 'Sáb', value: 6 },
    { label: 'Dom', value: 0 }
  ];

  public configForm = this.formBuilder.group({
    opening_time: ['08:00', [Validators.required]],
    closing_time: ['20:00', [Validators.required]],
    appointment_duration_minutes: [30, [Validators.required, Validators.min(15), Validators.max(60)]],
    business_days: [[1, 2, 3, 4, 5, 6]], // Valor inicial de Lunes a Sábado
    max_appointment_days: [60, [Validators.required, Validators.min(1), Validators.max(180)]]
  });

  constructor(private clinicalParamsService: ClinicalParamsService, private modalService: ModalService) { }

  ngOnInit(): void {
    this.loadClinicalConfig();
  }

  /**
   * Obtiene la configuración de los parámetros de la clínica
   * @returns Promise<void>
   */
  public async loadClinicalConfig(): Promise<void> {
    try {
      const config = await this.clinicalParamsService.getClinicConfig();

      if (config) {

        this.lastUpdate = config.updated_at ? new Date(config.updated_at).toLocaleString() : null;
        this.configForm.patchValue({
          opening_time: config.opening_time,
          closing_time: config.closing_time,
          appointment_duration_minutes: config.appointment_duration_minutes,
          business_days: config.business_days,
          max_appointment_days: config.max_appointment_days
        });
      }
    }
    catch (error) {
      console.error('[getClinicConfig] Error fetching clinic config: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudieron cargar los parámetros. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
  }

  /**
   * Alterna la selección de un día de la semana
   * @param day Día de la semana (0-6)
   */
  public toggleDay(day: number): void {
    const currentDays = [...this.selectedDays];
    let newDays: number[];

    if (this.isDaySelected(day)) {
      newDays = currentDays.filter(d => d !== day);
    }
    else {
      newDays = [...currentDays, day];
    }

    // Actualizo el valor dentro del formulario directamente
    this.configForm.controls.business_days.setValue(newDays);
  }

  /**
   * Verifica si un día está seleccionado
   * @param day Día de la semana (0-6)
   * @returns boolean
   */
  public isDaySelected(day: number): boolean {
    return this.selectedDays.includes(day);
  }

  /**
   * Getter para acceder fácilmente a los días desde el TS y el HTML
   */
  get selectedDays(): number[] {
    return this.configForm.controls.business_days.value;
  }

  /**
   * Guarda la configuración de los parámetros de la clínica
   * @returns Promise<void>
   */
  public async saveConfig(): Promise<void> {
    if (this.configForm.invalid) return;
    
    this.isLoading = true;
    
    try {
      await this.clinicalParamsService.updateClinicConfig(this.configForm.getRawValue());
      
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Parámetros actualizados correctamente.',
        showConfirmButton: true
      });
    }
    catch (error) {
      console.error('[saveConfig] Error updating clinic config: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudieron guardar los parámetros. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }
}
