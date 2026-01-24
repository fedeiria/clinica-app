import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';

import { IAppointmentData } from '../../../models/interfaces/appointment/iappointment-data';
import { IClinicalHistoryData } from '../../../models/interfaces/clinical-history/iclinical-history-data';

@Component({
  selector: 'app-new-clinical-history',
  standalone: false,
  templateUrl: './new-clinical-history.html',
  styleUrl: './new-clinical-history.scss',
})
export class NewClinicalHistory {

  // Recibe el turno para mostrar el historial clinico
  @Input({ required: true }) public appointment!: IAppointmentData;

  // Emite el historial clinico seleccionado al componente padre (appointments.ts)
  @Output() public result = new EventEmitter<IClinicalHistoryData>();

  // Spinner de carga
  public isLoading: boolean = false;

  // Formulario reactivo para el historial clinico
  public historyForm!: FormGroup;

  // Propiedades para validaciones
  public MAX_COMMENTS_CHARS: number = 500;

  constructor(private formBuider: NonNullableFormBuilder) { }

  ngOnInit(): void {
    this.historyForm = this.formBuider.group({
      // Asumo centimetros para la altura
      height: this.formBuider.control(null, {
        validators: [Validators.required, Validators.min(30), Validators.max(250)],
        updateOn: 'blur'
      }),
      // Asumo kilogramos para el peso
      weight: this.formBuider.control(null, {
        validators: [Validators.required, Validators.min(0.1), Validators.max(500)],
        updateOn: 'blur'
      }),
      // Asumo grados celsius para la temperatura
      temperature: this.formBuider.control(null, {
        validators: [Validators.required, Validators.min(30), Validators.max(45)],
        updateOn: 'blur',
      }),
      // Formato: "120/80"
      bloodPressure: this.formBuider.control(null, {
        validators: [Validators.required, Validators.pattern('^\\d{2,3}/\\d{2,3}$')],
        updateOn: 'blur',
      }),
      comments: this.formBuider.control('', {
        validators: [Validators.maxLength(this.MAX_COMMENTS_CHARS)],
        updateOn: 'change',
      }),
    });
  }

  /**
   * Cierra el modal sin enviar datos
   */
  public closeModal(): void {
    // Emito isConfirmed: false para que el padre sepa que no debe guardar nada
    this.result.emit({ isConfirmed: false } as IClinicalHistoryData);
  }

  /**
   * Envia el formulario si es valido
   * @returns 
   */
  public submitForm(): void {

    // Valida el formulario y el captcha
    if (this.historyForm.invalid) {
      this.historyForm.markAllAsTouched();
      return;
    }

    if (!this.appointment || !this.appointment.id || !this.appointment.patientId || !this.appointment.specialistId) {
      console.error('[ClinicalHistoryModal] error al obtener los datos IAppointmentData.');
      return;
    }
    
    this.isLoading = true;

    const appointmentId = this.appointment.id;

    const clinicalHistory: IClinicalHistoryData = {
      appointmentId: appointmentId!,
      specialistId: this.appointment.specialistId,
      patientId: this.appointment.patientId,
      height: this.historyForm.value.height,
      weight: this.historyForm.value.weight,
      temperature: this.historyForm.value.temperature,
      bloodPressure: this.historyForm.value.bloodPressure,
      observations: this.historyForm.value.comments,
      isConfirmed: true,
    };

    this.result.emit(clinicalHistory);
  }
}
