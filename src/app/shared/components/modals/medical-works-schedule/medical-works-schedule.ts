import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';

import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { IDaySchedule, IMedicalSchedule } from '../../../models/interfaces/medical-schedule/imedical-schedule';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { MedicalScheduleService } from '../../../../core/services/medical-schedule/medical-schedule-service';
import { DAYS, TIME_SLOT_INTERVAL_MINUTES } from '../../../models/constants/clinic_operating_params';

@Component({
  selector: 'app-medical-works-schedule',
  standalone: false,
  templateUrl: './medical-works-schedule.html',
  styleUrl: './medical-works-schedule.scss',
})
export class MedicalWorksSchedule {

  // indica si el modal está en estado de carga
  public isLoading: boolean = false;

  // recibe el especialista cuyo horario se va a editar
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

  public DAYS = DAYS

  constructor(private customValidatorService: CustomValidatorService, private formBuilder: FormBuilder, public medicalScheduleService: MedicalScheduleService, private modalService: ModalService) { }

  ngOnInit(): void {
    this.setupFormStructure();
    this.loadExistingSchedules();
  }

  /**
   * Alterna entre la vista de formulario y la vista de tabla.
   */
  public toggleView(): void {
    // Si voy a mostrar la tabla entonces genero los datos antes de cambiar el estado
    if (!this.showScheduleTable) {
      this.generateTableData();
    }

    this.showScheduleTable = !this.showScheduleTable;
  }

  /**
   * Genera los datos a mostrar en la tabla a partir del FormArray 'days'
   */
  private generateTableData(): void {
    const tableData: { dayName: string; slots: string; }[] = [];

    // Obtengo el valor del formulario
    const days = this.days.value as any[];

    for (const day of days) {
      if (day.isActive && day.slots && day.slots.length > 0) {

        // Formateo los slots en una sola cadena (08:00-12:00 (30 min), 14:00-18:00 (30 min))
        const slotsString = day.slots
          .map((slot: { start: string; end: string; duration: number }) => {
            if (slot.start && slot.end && slot.duration) {
              return `${slot.start} - ${slot.end} | (${slot.duration} min)`;
            }

            // Ignoro slots incompletos
            return '';
          })
          .filter((s: string) => s.length > 0)
          .join(' | ');

        // Solo agrego el dia si realmente tiene slots válidos
        if (slotsString.length > 0) {
          tableData.push({
            dayName: day.dayName,
            slots: slotsString
          });
        }
      }
    }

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
      scheduleId: [day.scheduleId],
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
      start: [slot.start, [Validators.required, Validators.pattern(this.customValidatorService.TIME_REGEX)]],
      end: [slot.end, [Validators.required, Validators.pattern(this.customValidatorService.TIME_REGEX)]],
      duration: [{ value: slot.duration || TIME_SLOT_INTERVAL_MINUTES, disabled: true }, [Validators.required, Validators.min(TIME_SLOT_INTERVAL_MINUTES), Validators.max(TIME_SLOT_INTERVAL_MINUTES)]]
    },
      {
        validators: [this.customValidatorService.timeRangeValidator(dayOfWeek)]
      });
  }

  /**
   * Mapea un array de ISchedule (datos de servicio) a IDaySchedule (datos de formulario)
   * @param schedules Array de horarios crudos del servicio
   * @returns Array de horarios con la estructura IDaySchedule completa
   */
  private mapSchedulesToDaySchedules(schedules: IMedicalSchedule[] | null): IDaySchedule[] {
    if (!schedules || schedules.length === 0) {
      return [];
    }

    // Mapeo los dayOfWeek a sus nombres (dayOfWeek 1 = lunes, 6 = sabado)
    const dayNamesMap = new Map(this.DAYS.map(d => [d.dayOfWeek, d.dayName]));

    return schedules.map((schedule: IMedicalSchedule) => ({
      scheduleId: schedule.id,
      dayOfWeek: schedule.dayOfWeek,
      dayName: dayNamesMap.get(schedule.dayOfWeek) || 'Día Desconocido',
      isActive: true,
      slots: schedule.slots || [],
    }));
  }

  /**
   * Inicializa la estructura del formulario con los 6 días por defecto (inactivos)
   */
  private setupFormStructure(): void {
    const daysFormGroups = this.DAYS.map(dayInfo => {
      const dayData: IDaySchedule = {
        scheduleId: null,
        dayOfWeek: dayInfo.dayOfWeek,
        dayName: dayInfo.dayName,
        isActive: false,
        slots: [],
      };

      return this.createDayGroup(dayData);
    });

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
    this.isLoading = true;
    let existingSchedules: IDaySchedule[] = [];
    let rawSchedules: IMedicalSchedule[] | null = [];

    try {
      // Cargo los horarios desde el servicio
      rawSchedules = await this.medicalScheduleService.getMedicalSchedule(this.specialistUser.id);

      // Mapeo los horarios crudos a la estructura del formulario
      existingSchedules = this.mapSchedulesToDaySchedules(rawSchedules);
    }
    catch (error) {
      console.error('Error al cargar horarios del especialista: ', error);

      // Si el servicio falla, inicializo horarios que vienen del @Input()
      existingSchedules = this.schedules;

      if (existingSchedules.length === 0) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No se pudieron cargar los horarios. Se inicializarán horarios vacíos para que pueda configurarlos.',
          showConfirmButton: true
        });
      }
    }

    if (existingSchedules.length > 0) {
      const daysFormArray = this.scheduleForm.get('days') as FormArray;

      daysFormArray.controls.forEach(dayControl => {
        const dayOfWeek = dayControl.get('dayOfWeek')?.value;
        const existing = existingSchedules.find(s => s.dayOfWeek === dayOfWeek);

        // Actualizar las propiedades del día (ID, isActive)
        if (existing) {
          dayControl.patchValue({
            scheduleId: existing.scheduleId,
            isActive: true,
          });

          // Reemplazo el FormArray de 'slots' con los datos cargados
          const currentSlotsArray = dayControl.get('slots') as FormArray;

          // Borro todos los slots actuales
          while (currentSlotsArray.length) {
            currentSlotsArray.removeAt(0);
          }

          // Agrego los slots cargados desde la base de datos
          existing.slots.forEach(slot => currentSlotsArray.push(this.createSlotGroup(slot, existing.dayOfWeek)));
        }
      });

      // Disparo la re-validación despues de modificar los FormArrays
      this.scheduleForm.updateValueAndValidity();

      // Genero los datos iniciales para la tabla resumen
      this.generateTableData();
    }

    this.isLoading = false;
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
      slotsArray.push(this.createSlotGroup({ start: '08:00', end: '12:00', duration: TIME_SLOT_INTERVAL_MINUTES }, dayOfWeek));
    }
    // Si ya existe un slot de mañana, añado uno de tarde
    else if (slotsArray.length > 0) {
      slotsArray.push(this.createSlotGroup({ start: '14:00', end: '18:00', duration: TIME_SLOT_INTERVAL_MINUTES }, dayOfWeek));
    }
    // Si el slot es de tarde, añado uno de mañana
    else {
      slotsArray.push(this.createSlotGroup({ start: '08:00', end: '12:00', duration: TIME_SLOT_INTERVAL_MINUTES }, dayOfWeek));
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
