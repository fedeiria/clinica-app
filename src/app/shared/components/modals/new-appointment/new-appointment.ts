import { Component, EventEmitter, OnInit, Output, signal, computed, inject } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';

import { Role } from '../../../models/enums/role/role';
import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { UserService } from '../../../../core/services/user/user-service';
import { MedicalScheduleService } from '../../../../core/services/medical-schedule/medical-schedule-service';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { AppointmentStatus } from '../../../models/enums/appointment/appointment-status';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { IMedicalSchedule } from '../../../models/interfaces/medical-schedule/imedical-schedule';
import { IAppointmentData } from '../../../models/interfaces/appointment/iappointment-data';
import { ISpecialty } from '../../../models/interfaces/specialty/ispecialty';
import { SpecialtyService } from '../../../../core/services/specialty/specialty-service';
import { ClinicalParamsService } from '../../../../core/services/clinical-params/clinical-params-service';
import { IClinicalParams } from '../../../models/interfaces/clinical-params/iclinical-params';

@Component({
  selector: 'app-new-appointment',
  standalone: false,
  templateUrl: './new-appointment.html',
  styleUrl: './new-appointment.scss',
})
export class NewAppointment implements OnInit {
  // Emite el cierre del modal
  @Output() public close = new EventEmitter<void>();

  // Emite la confirmacion del turno para actualizar la tabla de los turnos
  @Output() public appointmentConfirmed = new EventEmitter<void>();

  // Inyección de dependencias
  private formBuilder = inject(NonNullableFormBuilder);
  private userService = inject(UserService);
  private specialtyService = inject(SpecialtyService);

  constructor(private appointmentsService: AppointmentsService, private clinicalParamsService: ClinicalParamsService, private customValidatorService: CustomValidatorService, private medicalScheduleService: MedicalScheduleService, private modalService: ModalService) { }

  // --- SIGNALS DE ESTADO --- //
  public specialties = signal<ISpecialty[]>([]);
  public specialists = signal<IUserProfile[]>([]);
  public patients = signal<IUserProfile[]>([]);
  public availableDays = signal<Date[]>([]);
  public availableTimeSlots = signal<string[]>([]);
  public isLoading = signal<boolean>(false);
  public isPatientDropdownOpen = signal<boolean>(false);

  // Signal para controlar si el especialista tiene o no agenda
  public hasSchedule = signal<boolean>(true);

  // Obtengo el usuario directamente del valor síncrono del servicio
  public currentUser = signal<IUserProfile | null>(this.userService.getCurrentUserValue());

  // Uso el rol para la lógica de la interfaz
  public isPatientLogged = computed(() => this.currentUser()?.roleName === Role.PACIENTE);

  // Formulario
  public appointmentForm: FormGroup = this.formBuilder.group({
    patientId: new FormControl<string | null>(null, [Validators.required]),
    specialty: new FormControl<string>({ value: '', disabled: true }, [Validators.required]),
    specialistId: new FormControl<string | null>({ value: null, disabled: true }, [Validators.required]),
    appointmentDate: new FormControl<Date | null>({ value: null, disabled: true }, [Validators.required]),
    appointmentTime: new FormControl<string>({ value: '', disabled: true }, [Validators.required]),
  });

  // Signal que observa los cambios del formulario
  private specialtyValue = toSignal(this.appointmentForm.get('specialty')!.valueChanges, {
    initialValue: ''
  });

  async ngOnInit(): Promise<void> {
    this.isLoading.set(true);

    try {
      const user = this.userService.getCurrentUserValue();
      this.currentUser.set(user);

      const [patientsList, specialistsList, specialtiesList, clinicConfig] = await Promise.all([
        this.userService.getAllPatientUsers(),
        this.userService.getAllSpecialistUsers(),
        this.specialtyService.getSpecialties(),
        this.clinicalParamsService.getClinicConfig()
      ]);

      this.patients.set(patientsList);
      this.specialists.set(specialistsList);
      
      // Filtro solo las especialidades activas para que el usuario no vea las deshabilitadas
      this.specialties.set(specialtiesList.filter(s => s.active));

      // Si el usuario es paciente, ya puedo dejar seteado su ID
      if (user?.roleName === Role.PACIENTE) {
        this.selectPatient(user.id);
      }
    }
    catch (error) {
      console.error('[NewAppointment] error: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrio un error al obtener la información. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading.set(false);
    }
  }

  // --- LÓGICA DE SELECCIÓN --- //

  /**
   * Seleccion de paciente y habilitacion / bloque del formulario
   * @param patientId Id del paciente seleccionado
   */
  public async selectPatient(patientId: string | null): Promise<void> {
    this.formData['patientId'].setValue(patientId);
    this.isPatientDropdownOpen.set(false);

    // Reset cascada
    this.resetFields(['specialty', 'specialistId', 'appointmentDate', 'appointmentTime']);

    // Habilito especialidad
    this.formData['specialty'].enable();

    // Fuerzo la actualización de la vista y validaciones
    this.appointmentForm.updateValueAndValidity();
  }

  /**
   * Resetea los campos del formulario 'especialista', 'fecha' y 'hora'
   */
  public onSpecialtyChange(): void {
    // 1. Limpio campos dependientes
    this.resetFields(['specialistId', 'appointmentDate', 'appointmentTime']);

    // 2. Habilito especialista
    this.formData['specialistId'].enable();

    // 3. Fuerzo a que el control emita el valor nulo para que el Signal 'specialtyValue' 
    // se mantenga sincronizado si fuera necesario, aunque el cambio de select ya lo hace.
    this.appointmentForm.updateValueAndValidity();
  }

  /**
   * Limpia el formulario y carga la agenda del especialista seleccionado
   * @param specialistId Id del especialista seleccionado
   */
  public async onSpecialistChange(specialistId: string): Promise<void> {
    this.formData['specialistId'].setValue(specialistId);
    this.resetFields(['appointmentDate', 'appointmentTime']);

    this.hasSchedule.set(true);
    this.isLoading.set(true);

    try {
      // Obtengo ambas configuraciones en paralelo
      const [schedules, clinicConfig] = await Promise.all([
        this.medicalScheduleService.getMedicalSchedule(specialistId),
        this.clinicalParamsService.getClinicConfig()
      ]);

      if (!schedules || schedules.length === 0 || !clinicConfig) {
        this.hasSchedule.set(false);
        this.formData['appointmentDate'].disable();
      }
      else {
        this.hasSchedule.set(true);
        this.formData['appointmentDate'].enable();

        // Paso la configuración para generar los días disponibles
        this.generateAvailableDays(schedules, clinicConfig);
      }
    }
    finally {
      this.isLoading.set(false);
    }
  }

  /**
  * Al seleccionar una fecha, recupera los horarios filtrando los ya ocupados
  */
  public async onDateChange(): Promise<void> {
    this.resetFields(['appointmentTime']);
    const dateValue = this.formData['appointmentDate'].value;
    const specialistId = this.formData['specialistId'].value;

    if (dateValue && specialistId) {
      this.isLoading.set(true);

      try {
        const dateString = this.customValidatorService.getDateToLocale(dateValue);

        // 1. Obtengo los turnos libres desde la DB
        let slots = await this.medicalScheduleService.getAvailableSpecialistTimes(specialistId, dateString);

        // 2. FILTRO DE SEGURIDAD PARA EL DÍA DE HOY
        const now = new Date();
        
        // Formateo la fecha de hoy a YYYY-MM-DD para comparar con dateString
        const todayString = this.customValidatorService.getDateToLocale(now);

        if (dateString === todayString) {
          const currentHour = now.getHours();
          const currentMinutes = now.getMinutes();

          slots = slots.filter(time => {
            const [hour, minutes] = time.split(':').map(Number);

            // Solo incluyo si la hora es mayor a la actual, o si es la misma hora, si los minutos son posteriores
            if (hour > currentHour) return true;
            if (hour === currentHour && minutes > currentMinutes) return true;

            return false;
          });
        }

        // 3. Actualizo el Signal con los slots ya filtrados
        this.availableTimeSlots.set(slots);

        if (slots.length > 0) {
          this.formData['appointmentTime'].enable();
        }
        else {
          // Si el filtro dejó el array vacío (ej: son las 19hs y no quedan turnos)
          this.formData['appointmentTime'].disable();
        }
      }
      catch (error) {
        console.error('[NewAppointment] Error al cargar horarios: ', error);
        
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'Ocurrio un error al obtener los horarios disponibles. Por favor, recargue la página e intente nuevamente.',
          showConfirmButton: true
        });
      }
      finally {
        this.isLoading.set(false);
      }
    }
  }

  // --- MÉTODOS AUXILIARES ---

  /**
   * Limpio los campos del formulario
   * @param fields Array con los campos del formulario a limpiar
   */
  private resetFields(fields: string[]) {
    fields.forEach(f => {
      const control = this.appointmentForm.get(f);
      if (control) {
        // Uso emitEvent: true para asegurar que cualquier suscriptor (o toSignal) se entere
        control.setValue(null, { emitEvent: true });
        control.markAsPristine();
        control.markAsUntouched();
        control.disable();
      }
    });

    // Limpieza de estados visuales según el campo reseteado
    if (fields.includes('specialistId')) {
      this.hasSchedule.set(true);
    }
    if (fields.includes('appointmentDate')) {
      this.availableDays.set([]);
    }
    if (fields.includes('appointmentTime')) {
      this.availableTimeSlots.set([]);
    }
  }

  /**
   * Genera los días disponibles basándose en la configuración del especialista
   * @param schedules Array de configuraciones diarias del especialista
   */
  private generateAvailableDays(schedules: IMedicalSchedule[], clinicConfig: IClinicalParams): void {
    const days: Date[] = [];
    const today = new Date();

    // Días que atiende el médico
    const allowedDaysBySpecialist = schedules.map(s => s.dayOfWeek);
    
    // Uso el limite dinamico desde la configuración de la clínica
    const dateLimit = clinicConfig.max_appointment_days || 30;

    for (let i = 0; i < dateLimit; i++) {
      const date = new Date();
      date.setDate(today.getDate() + i);
      date.setHours(0, 0, 0, 0);

      const dayOfWeek = date.getDay();

      // Verifico si el médico atiende ese día Y si la clínica abre ese día
      const isDayEnabledInClinic = clinicConfig.business_days?.includes(dayOfWeek);
      const isDayEnabledForDoctor = allowedDaysBySpecialist.includes(dayOfWeek);

      if (isDayEnabledInClinic && isDayEnabledForDoctor) {
        days.push(date);
      }
    }

    this.availableDays.set(days);
  }

  /**
   * Filtra especialistas según la especialidad seleccionada en el form
   */
  public filteredSpecialists = computed(() => {
    const allSpecialists = this.specialists();
    const selectedSpecialty = this.specialtyValue(); // La dependencia reactiva ahora es clara

    if (!selectedSpecialty) {
      return [];
    }

    return allSpecialists.filter(specialist =>
      specialist.medicalSpecialty?.includes(selectedSpecialty)
    );
  });

  /**
   * Getter para obtener los datos del formulario
   */
  get formData() {
    return this.appointmentForm.controls;
  }

  /**
   * Actualiza el dropdown de pacientes
   * @param event Evento emitido
   */
  public togglePatientDropdown(event: Event): void {
    event.stopPropagation();
    this.isPatientDropdownOpen.update(v => !v);
  }

  // --- SUBMIT --- //
  /**
   * Envia la información del nuevo turno a Supabase
   */
  public async newAppointment(): Promise<void> {
    const rawValues = this.appointmentForm.getRawValue();
    const { patientId, specialistId, specialty, appointmentDate, appointmentTime } = rawValues;

    // Valido los campos requeridos por Supabase para asegurar que no sean undefined
    if (!patientId || !specialistId || !specialty || !appointmentDate || !appointmentTime) {
      this.isLoading.set(false);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Por favor complete todos los campos requeridos.',
        showConfirmButton: true
      });

      return;
    }

    this.isLoading.set(true);

    try {
      const dateValue = this.formData['appointmentDate'].value;

      const appointmentData: IAppointmentData = {
        patientId,
        specialistId,
        specialty,
        appointmentDate: this.customValidatorService.getDateToLocale(dateValue),
        appointmentTime,
        appointmentStatusId: AppointmentStatus.PENDIENTE,
        hasPatientReview: false,
        createdBy: this.currentUser()?.id || '',
      };

      await this.appointmentsService.newAppointment(appointmentData);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Turno registrado éxitosamente.',
        showConfirmButton: true
      });

      this.appointmentConfirmed.emit();
      this.close.emit();
    }
    catch (error) {
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrio un error al intentar agendar el turno. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading.set(false);
    }
  }
}
