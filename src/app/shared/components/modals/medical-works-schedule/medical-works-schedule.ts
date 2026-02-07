import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';

import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { IDaySchedule, IMedicalSchedule } from '../../../models/interfaces/medical-schedule/imedical-schedule';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { MedicalScheduleService } from '../../../../core/services/medical-schedule/medical-schedule-service';
import { IClinicalParams } from '../../../models/interfaces/clinical-params/iclinical-params';
import { ClinicalParamsService } from '../../../../core/services/clinical-params/clinical-params-service';

@Component({
  selector: 'app-medical-works-schedule',
  standalone: false,
  templateUrl: './medical-works-schedule.html',
  styleUrl: './medical-works-schedule.scss',
})
export class MedicalWorksSchedule {

  // Indica si el modal está en estado de carga
  public isLoading: boolean = false;

  // Parametros de la clínica (días hábiles, horarios, etc.)
  public clinicalParams: IClinicalParams | null = null;

  // Recibe el especialista cuyo horario se va a editar
  @Input({ required: true }) public specialistUser!: IUserProfile;

  // Recibe los horarios actuales del especialista
  @Input() public schedules: IDaySchedule[] = [];

  // Evento para cerrar el modal
  @Output() public close = new EventEmitter<void>();

  // Evento para guardar los horarios
  @Output() public save = new EventEmitter<IDaySchedule[]>();

  // Formulario reactivo
  public scheduleForm!: FormGroup;

  // indica si se muestra la tabla resumen o el formulario de edición
  public showScheduleTable: boolean = false;

  // Horarios formateados para la tabla resumen
  public formattedSchedulesForTable: { dayName: string; slots: string; }[] = [];

  // Mapeo local de dayOfWeek a dayName para evitar dependencia de constantes externas
  private readonly DAY_LABELS: { [key: number]: string } = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes', 6: 'Sábado', 0: 'Domingo' };

  constructor(private clinicalParamsService: ClinicalParamsService, private customValidatorService: CustomValidatorService, private formBuilder: FormBuilder, public medicalScheduleService: MedicalScheduleService, private modalService: ModalService) { }

  async ngOnInit(): Promise<void> {
    try {
      this.isLoading = true;

      // 1. Obtengo los business_days para saber qué días dibujar en el formulario
      this.clinicalParams = await this.clinicalParamsService.getClinicConfig();

      if (this.clinicalParams) {
        // 2. Inicializo el formulario
        this.setupFormStructure();

        // 3. Cargo los datos existentes del especialista
        await this.loadExistingSchedules();
      }
    }
    catch (error) {
      console.error('Error al inicializar el componente: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo cargar la configuración. Por favor, recargue la página.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Alterna entre la vista de formulario y la vista de tabla.
   */
  public toggleView(): void {
    this.showScheduleTable = !this.showScheduleTable;

    if (this.showScheduleTable) {
      this.generateTableData();
    }
  }

  /**
   * Genera los datos a mostrar en la tabla a partir del FormArray 'days'
   */
  public generateTableData(): void {
    const tableData: any[] = [];

    this.days.controls.forEach((dayControl) => {
      const dayGroup = dayControl as FormGroup;
      const slotsArray = dayGroup.get('slots') as FormArray;

      // Solo agrego a la tabla si el día tiene slots configurados
      if (slotsArray.length > 0) {
        // Uso getRawValue para obtener start y end de los controles
        const slotsStrings = slotsArray.getRawValue().map(slot =>
          `${slot.start} - ${slot.end} (${slot.duration} min)`
        );

        tableData.push({
          dayName: dayGroup.get('dayName')?.value,
          slots: slotsStrings.join(' | ')
        });
      }
    });

    this.formattedSchedulesForTable = tableData;
  }

  // GETTERS
  get days(): FormArray {
    return this.scheduleForm.get('days') as FormArray;
  }

  /**
   *  Propiedad calculada para el estado del boton Guardar
   */
  get isFormValid(): boolean {

    // Verifico si el formulario es valido
    const isFormValid = this.scheduleForm.valid;

    // Verifico si hay errores de solapamiento
    const hasOverlapError = this.scheduleForm.hasError('overlapError');

    // Verifico si hay al menos un dia activo con slots
    const daysArray = this.scheduleForm.get('days') as FormArray;

    const hasActiveSchedules = daysArray.controls.some(dayControl => {
      const isActive = dayControl.get('isActive')?.value;
      const slotsArray = dayControl.get('slots') as FormArray;

      return isActive && slotsArray.length > 0;
    });

    // Retorna true si el formulario es valido y no tiene errores de solapamiento
    return isFormValid && !hasOverlapError && hasActiveSchedules;
  }

  /**
   * Obtiene el FormArray de slots para un dia especifico
   */
  public getSlotsForDay(dayIndex: number): FormArray {
    return (this.days.at(dayIndex).get('slots') as FormArray);
  }

  /**
   * Crea un FormGroup para los dias
   * @param day Día a generar
   * @returns FormGroup del dia
   */
  private createDayGroup(day: IDaySchedule): FormGroup {
    return this.formBuilder.group({
      id: [day.scheduleId],
      dayOfWeek: [day.dayOfWeek],
      dayName: [day.dayName],
      isActive: [day.isActive],
      slots: this.formBuilder.array(day.slots.map(slot => this.createSlotGroup(slot, day.dayOfWeek)))
    });
  }

  /**
   * Crea un FormGroup para un slot horario
   * @param slot Objeto ITimeSlot con los datos del slot
   * @param dayOfWeek El día de la semana (1 = lunes, 6 = sabado)
   * @returns FormGroup del slot
   */
  private createSlotGroup(slot: { start: string; end: string; duration: number }, dayOfWeek: number): FormGroup {
    return this.formBuilder.group({
      start: [slot.start, [
        Validators.required,
        Validators.pattern(this.customValidatorService.TIME_REGEX)
      ]],
      end: [slot.end, [
        Validators.required,
        Validators.pattern(this.customValidatorService.TIME_REGEX)
      ]],
      duration: [
        {
          value: slot.duration || this.clinicalParams?.appointment_duration_minutes || 30,
          disabled: true
        },
        [Validators.required]
      ]
    },
      {
        validators: [this.customValidatorService.timeRangeValidator(this.clinicalParams, dayOfWeek)]
      });
  }

  /**
   * Mapea un array de IMedicalSchedule a IDaySchedule utilizando nombres dinámicos
   * @param schedules Array de horarios crudos del servicio
   * @returns Array de horarios con la estructura IDaySchedule completa
   */
  private mapSchedulesToDaySchedules(schedules: IMedicalSchedule[] | null): IDaySchedule[] {
    if (!schedules || schedules.length === 0) return [];

    return schedules.map((schedule: IMedicalSchedule) => ({
      scheduleId: schedule.id,
      dayOfWeek: schedule.dayOfWeek,
      dayName: this.DAY_LABELS[schedule.dayOfWeek] || 'Día Desconocido',
      isActive: true,
      slots: schedule.slots || [],
    }));
  }

  /**
   * Inicializa la estructura del formulario basada en los días permitidos por la clínica
   */
  private setupFormStructure(): void {
    // 1. Verifico que tenga la configuración cargada
    if (!this.clinicalParams || !this.clinicalParams.business_days) {
      console.warn('Configuración de clínica no disponible para inicializar formulario.');
      return;
    }

    // 2. Mapeo solo los días configurados en business_days (ej: [1,2,3,4,5,6])
    const daysFormGroups = this.clinicalParams.business_days.map(dayNum => {
      const dayData: IDaySchedule = {
        scheduleId: null,
        dayOfWeek: dayNum,
        dayName: this.DAY_LABELS[dayNum], // Obtengo el nombre (Lunes, etc.)
        isActive: false,
        slots: [],
      };

      return this.createDayGroup(dayData);
    });

    // 3. Creo el FormArray con los días filtrados
    this.scheduleForm = this.formBuilder.group({
      days: this.formBuilder.array(daysFormGroups, [this.checkOverlapValidator])
    });
  }

  /**
   * Verifica si el dia del slot es sabado (Día 6)
   */
  public isSaturday(dayIndex: number): boolean {
    if (!this.schedules || this.schedules.length <= dayIndex) {
      return false;
    }

    return this.schedules[dayIndex].dayOfWeek === 6;
  }

  /**
   * Carga los horarios existentes del especialista y los aplica al formulario
   */
  private async loadExistingSchedules(): Promise<void> {
    let existingSchedules: IDaySchedule[] = [];
    let rawSchedules: IMedicalSchedule[] | null = [];

    try {
      rawSchedules = await this.medicalScheduleService.getMedicalSchedule(this.specialistUser.id);
      existingSchedules = this.mapSchedulesToDaySchedules(rawSchedules);
    }
    catch (error) {
      console.error('Error al cargar horarios del especialista: ', error);
      existingSchedules = this.schedules;
    }

    // Verifico que el formulario esté listo antes de intentar parchearlo
    if (existingSchedules.length > 0 && this.scheduleForm) {
      const daysFormArray = this.scheduleForm.get('days') as FormArray;

      if (daysFormArray) {
        daysFormArray.controls.forEach(dayControl => {
          const dayOfWeek = dayControl.get('dayOfWeek')?.value;
          const existing = existingSchedules.find(s => s.dayOfWeek === dayOfWeek);

          if (existing) {
            dayControl.patchValue({
              id: existing.scheduleId,
              isActive: true,
            });

            const currentSlotsArray = dayControl.get('slots') as FormArray;
            while (currentSlotsArray.length) {
              currentSlotsArray.removeAt(0);
            }

            existing.slots.forEach(slot =>
              currentSlotsArray.push(this.createSlotGroup(slot, existing.dayOfWeek))
            );
          }
        });

        this.scheduleForm.updateValueAndValidity();
        this.generateTableData();
      }
    }
  }

  /**
  * Añade un nuevo slot horario
  */
  public addSlot(dayIndex: number): void {
    const slotsArray = this.getSlotsForDay(dayIndex);

    // Obtengo el FormGroup del día actual dentro del FormArray 'days'
    const dayGroup = this.days.at(dayIndex) as FormGroup;
    const dayOfWeek = dayGroup.get('dayOfWeek')?.value;

    if (slotsArray.length === 0) {
      slotsArray.push(this.createSlotGroup({ start: '08:00', end: '12:00', duration: this.clinicalParams?.appointment_duration_minutes || 30 }, dayOfWeek));
    }
    // Si ya existe un slot de mañana, añado uno de tarde
    else if (slotsArray.length > 0) {
      slotsArray.push(this.createSlotGroup({ start: '14:00', end: '18:00', duration: this.clinicalParams?.appointment_duration_minutes || 30 }, dayOfWeek));
    }
    // Si el slot es de tarde, añado uno de mañana
    else {
      slotsArray.push(this.createSlotGroup({ start: '08:00', end: '12:00', duration: this.clinicalParams?.appointment_duration_minutes || 30 }, dayOfWeek));
    }

    this.days.updateValueAndValidity();
  }

  /**
   * Elimina un slot horario
   */
  public removeSlot(dayIndex: number, slotIndex: number): void {
    const slotsArray = this.getSlotsForDay(dayIndex);

    slotsArray.removeAt(slotIndex);

    // Fuerzo la revalidacion del FormArray 'days' despues de eliminar
    this.days.updateValueAndValidity();
  }

  /**
   * Activa o desactiva un dia. Si se activa y no tiene slots, añade uno por defecto
   */
  public toggleDayActive(dayIndex: number, event: Event): void {
    const isActive = (event.target as HTMLInputElement).checked;

    // Si se activa, aseguro que tenga al menos 1 slot (opcional)
    if (isActive && this.getSlotsForDay(dayIndex).length === 0) {
      this.addSlot(dayIndex);
    }

    // Fuerzo la revalidacion del FormArray 'days'
    this.days.updateValueAndValidity();
  }

  /**
   * Guarda todos los horarios en Supabase (actualiza, crea o elimina segun el estado)
   */
  public async saveSchedules() {
    if (!this.isFormValid) {
      console.error("El formulario no es válido o contiene solapamientos. No se puede guardar.");

      if (this.scheduleForm.hasError('overlapError')) {
        const modalBody = document.querySelector('.modal-body');

        if (modalBody) {
          modalBody.scrollTop = 0;
        }
      }

      return;
    }

    try {
      this.isLoading = true;

      // Obtengo el valor crudo del formulario
      const rawValue = this.scheduleForm.get('days')?.value as IDaySchedule[];
      console.log('Guardando horarios: ', rawValue);

      // Llamo al servicio para guardar los turnos
      await this.medicalScheduleService.saveMedicalSchedule(this.specialistUser.id, rawValue);

      // Actualizo la tabla resumen para que se muestren los cambios guardados
      this.generateTableData();

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Horarios guardados correctamente.',
        showConfirmButton: true
      });
    }
    catch (error) {
      console.error('Error al guardar los horarios: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al guardar los horarios. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Convierte una hora en formato "HH:MM" a minutos totales
   * @param time Parametro time en formato "HH:MM"
   * @returns Numero de minutos totales
   */
  private timeToMinutes(time: string): number {
    if (!time || typeof time !== 'string') return 0;

    const [hours, minutes] = time.split(':').map(Number);

    return hours * 60 + minutes;
  }

  /**
   * Validador personalizado para el FormArray de dias. Verifica si hay rangos (slots) superpuestos o duplicados dentro de cada dia
   */
  private checkOverlapValidator = (control: AbstractControl): ValidationErrors | null => {
    const daysArray = control as FormArray;
    let hasOverlapOrDuplication = false;

    for (let i = 0; i < daysArray.length; i++) {
      const dayGroup = daysArray.at(i) as FormGroup;
      const isActive = dayGroup.get('isActive')?.value;
      const slotsArray = dayGroup.get('slots') as FormArray;

      // Solo valido dias activos
      if (isActive && slotsArray) {
        const slots = slotsArray.controls.map(slotControl => {
          const start = slotControl.get('start')?.value;
          const end = slotControl.get('end')?.value;
          const duration = slotControl.get('duration')?.value;

          if (!start || !end || slotControl.invalid) return null;

          const startMinutes = this.timeToMinutes(start);
          const endMinutes = this.timeToMinutes(end);

          return { startMinutes, endMinutes, duration, control: slotControl };
        }).filter(slot => slot !== null) as { startMinutes: number; endMinutes: number; duration: number, control: AbstractControl }[];

        // Resetear errores de solapamiento en los slots
        slotsArray.controls.forEach(c => {
          const errors = c.errors;

          if (errors && (errors['overlap'] || errors['duplicate'])) {
            delete errors['overlap'];
            delete errors['duplicate'];

            if (Object.keys(errors).length === 0) {
              c.setErrors(null);
            }
            else {
              c.setErrors(errors);
            }
          }
        });

        // COMPRUEBO DUPLICACION EXACTA
        for (let j = 0; j < slots.length; j++) {
          for (let k = j + 1; k < slots.length; k++) {
            const slot1 = slots[j];
            const slot2 = slots[k];

            // Duplicacion: Mismo horario de inicio y mismo horario de fin
            const isDuplicate = (
              slot1.startMinutes === slot2.startMinutes &&
              slot1.endMinutes === slot2.endMinutes
            );

            if (isDuplicate) {
              hasOverlapOrDuplication = true;

              // Marco los controles de los slots individuales con un error de duplicacion
              slot1.control.setErrors({ ...slot1.control.errors, duplicate: true });
              slot2.control.setErrors({ ...slot2.control.errors, duplicate: true });
            }
          }
        }

        // COMPRUEBO SOLAPAMIENTO (Existente)
        for (let j = 0; j < slots.length; j++) {
          if (slots[j].control.errors?.['duplicate']) continue;

          for (let k = j + 1; k < slots.length; k++) {
            if (slots[k].control.errors?.['duplicate']) continue;

            const slot1 = slots[j];
            const slot2 = slots[k];

            // Solapamiento: (A inicio < B fin) y (A fin > B inicio)
            if (slot1.startMinutes < slot2.endMinutes && slot1.endMinutes > slot2.startMinutes) {
              hasOverlapOrDuplication = true;

              // Marco los controles de los slots individuales con un error de solapamiento
              slot1.control.setErrors({ ...slot1.control.errors, overlap: true });
              slot2.control.setErrors({ ...slot2.control.errors, overlap: true });
            }
          }
        }
      }
    }

    // Retorno el error a nivel de FormArray si hay solapamiento en cualquier día
    return hasOverlapOrDuplication ? { overlapError: true } : null;
  };
}
