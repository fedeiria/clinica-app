import { Component, EventEmitter, OnInit, Output, signal, computed, inject } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';
import { Role } from '../../../models/enums/role/role';
import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { UserService } from '../../../../core/services/user/user-service';
import { MedicalScheduleService } from '../../../../core/services/medical-schedule/medical-schedule-service';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { AppointmentStatus } from '../../../models/enums/appointment/appointment-status';
import { CustomValidatorService } from '../../../../core/services/validators/custom-validator-service';
import { RAW_SPECIALTIES } from '../../../models/constants/medical-specialties';
import { toSignal } from '@angular/core/rxjs-interop';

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

  // Limite máximo para el calculo de los turnos a generar
  public SCHEDULE_DATE_LIMIT: number = 30;

  // Inyección de servicios (estilo moderno)
  private formBuilder = inject(NonNullableFormBuilder);
  private userService = inject(UserService);
  private medicalScheduleService = inject(MedicalScheduleService);
  private appointmentsService = inject(AppointmentsService);
  private modalService = inject(ModalService);
  private validationService = inject(CustomValidatorService);

  // --- SIGNALS DE ESTADO ---
  public specialists = signal<IUserProfile[]>([]);
  public patients = signal<IUserProfile[]>([]);
  public availableDays = signal<Date[]>([]);
  public availableTimeSlots = signal<string[]>([]);
  public isLoading = signal<boolean>(false);
  public isPatientDropdownOpen = signal<boolean>(false);

  // Signal para controlar si el especialista tiene o no agenda
  public hasSchedule = signal<boolean>(true);

  // Listado de especialidades
  public specialtiesList = RAW_SPECIALTIES;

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

      const [patientsList, specialistsList] = await Promise.all([
        this.userService.getAllPatientUsers(),
        this.userService.getAllSpecialistUsers()
      ]);

      this.patients.set(patientsList);
      this.specialists.set(specialistsList);

      if (user?.roleName === Role.PACIENTE) {
        // Aseguro que se habiliten los campos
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

  // --- LÓGICA DE SELECCIÓN ---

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

    // Reset por defecto
    this.hasSchedule.set(true);

    // Cargo el spinner
    this.isLoading.set(true);

    try {
      // Verifico si tiene agenda antes de habilitar el calendario
      const schedule = await this.medicalScheduleService.getMedicalSchedule(specialistId);

      if (!schedule || schedule.length === 0) {
        this.hasSchedule.set(false);
        this.formData['appointmentDate'].disable();
      }
      else {
        this.hasSchedule.set(true);
        this.formData['appointmentDate'].enable();
        this.generateAvailableDays();
      }
    }
    finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Limpia el formulario y carga la informacion de los dias y horarios disponibles del especialista seleccionado
   */
  public async onDateChange(): Promise<void> {
    this.resetFields(['appointmentTime']);
    const dateValue = this.formData['appointmentDate'].value;
    const specialistId = this.formData['specialistId'].value;

    if (dateValue && specialistId) {
      this.isLoading.set(true);

      try {
        const dateString = this.validationService.getDateToLocale(dateValue);
        const slots = await this.medicalScheduleService.getAvailableSpecialistTimes(specialistId, dateString);
        this.availableTimeSlots.set(slots);
        this.formData['appointmentTime'].enable();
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
        // Usamos emitEvent: true para asegurar que cualquier suscriptor (o toSignal) se entere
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
   * Genera los dias y horarios disponibles
   */
  private generateAvailableDays(): void {
    const days: Date[] = [];
    const today = new Date();

    for (let i = 0; i < this.SCHEDULE_DATE_LIMIT; i++) {
      const date = new Date();
      date.setDate(today.getDate() + i);

      // Excluyo domingos
      if (date.getDay() !== 0) {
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

  // --- SUBMIT ---

  /**
   * Envia la información del nuevo turno a Supabase
   */
  public async newAppointment(): Promise<void> {
    if (this.appointmentForm.invalid) return;

    this.isLoading.set(true);

    try {
      const dateValue = this.formData['appointmentDate'].value;

      const appointmentData: any = {
        patientId: this.formData['patientId'].value,
        specialistId: this.formData['specialistId'].value,
        specialty: this.formData['specialty'].value,
        appointmentDate: this.validationService.getDateToLocale(dateValue),
        appointmentTime: this.formData['appointmentTime'].value,
        appointmentStatusId: AppointmentStatus.PENDIENTE,
        hasPatientReview: false,
        createdBy: this.currentUser()?.id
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
