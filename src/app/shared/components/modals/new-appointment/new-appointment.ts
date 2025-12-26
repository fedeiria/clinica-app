import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IUserProfile } from '../../../models/interfaces/user/iuser-profile';
import { FormControl, FormGroup, Validators } from '@angular/forms';

import { Role } from '../../../models/enums/role/role';
import { IAppointmentData } from '../../../models/interfaces/appointment/iappointment-data';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { UserService } from '../../../../core/services/user/user-service';

@Component({
  selector: 'app-new-appointment',
  standalone: false,
  templateUrl: './new-appointment.html',
  styleUrl: './new-appointment.scss',
})
export class NewAppointment {

  @Input() userLogged: IUserProfile | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() appointmentConfirmed = new EventEmitter<void>();

  public appointmentForm!: FormGroup;
  public isLoading: boolean = false;
  public isPatientLogged: boolean = false;
  public isPatientDropdownOpen: boolean = false;

  // Listas de datos
  public patientList: IUserProfile[] = [];
  public specialistList: IUserProfile[] = [];
  public specialistSpecialties: string[] = [];
  public availableDays: Date[] = [];
  public availableTimeSlots: { time: string, isDisabled: boolean }[] = [];
  
  private specialistConfig: ISchedule[] = [];
  private takenAppointments: IAppointmentData[] = [];

  constructor(private userService: UserService, private scheduleService: ScheduleService, private appointmentsService: AppointmentsService) { }

  async ngOnInit() {
    this.isPatientLogged = this.userLogged?.roleName === Role.PACIENTE;
    this.initForm();
    await this.loadInitialData();
  }

  private initForm() {
    this.appointmentForm = new FormGroup({
      patientId: new FormControl(this.isPatientLogged ? this.userLogged?.id : null, [Validators.required]),
      specialistId: new FormControl({ value: null, disabled: !this.isPatientLogged && !this.userLogged }, [Validators.required]),
      specialty: new FormControl({ value: '', disabled: true }, [Validators.required]),
      appointmentDate: new FormControl({ value: null, disabled: true }, [Validators.required]),
      appointmentTime: new FormControl({ value: '', disabled: true }, [Validators.required]),
    });

    // Suscripciones a cambios para limpiar pasos siguientes
    this.appointmentForm.get('specialistId')?.valueChanges.subscribe(id => this.onSpecialistChange(id));
    this.appointmentForm.get('specialty')?.valueChanges.subscribe(() => this.onSpecialtyChange());
    this.appointmentForm.get('appointmentDate')?.valueChanges.subscribe(date => this.onDateChange(date));
  }

  private async loadInitialData() {
    this.isLoading = true;
    
    if (!this.isPatientLogged) {
      this.patientList = await this.userService.getUsersByRole(Role.PACIENTE);
    }

    this.specialistList = await this.userService.getUsersByRole(Role.ESPECIALISTA);
    this.isLoading = false;
  }

  // --- Lógica de Filtros y Pasos ---

  private async onSpecialistChange(specialistId: string) {
    if (!specialistId) return;

    this.isLoading = true;
    // Resetear campos siguientes
    this.appointmentForm.patchValue({ specialty: '', appointmentDate: null, appointmentTime: '' });
    
    const specialist = this.specialistList.find(s => s.id === specialistId);
    this.specialistSpecialties = specialist?.specialties || [];
    
    // Cargar agenda base y turnos ya tomados
    this.specialistConfig = await this.scheduleService.getSpecialistSchedules(specialistId) || [];
    this.takenAppointments = await this.appointmentsService.getAllAppointmentsBySpecialist(specialistId);

    this.appointmentForm.get('specialty')?.enable();
    this.isLoading = false;
  }

  private onSpecialtyChange() {
    this.appointmentForm.patchValue({ appointmentDate: null, appointmentTime: '' });
    this.generateAvailableDays();
    this.appointmentForm.get('appointmentDate')?.enable();
  }

  private onDateChange(date: Date) {
    if (!date) return;
    this.appointmentForm.patchValue({ appointmentTime: '' });
    this.calculateTimeSlots(date);
    this.appointmentForm.get('appointmentTime')?.enable();
  }

  // --- Generación de Disponibilidad ---

  private generateAvailableDays() {
    const days: Date[] = [];
    const today = new Date();

    for (let i = 0; i < 15; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);
      d.setHours(0, 0, 0, 0);

      // El especialista trabaja este día de la semana? (0-6)
      const config = this.specialistConfig.find(s => s.dayOfWeek === d.getDay());
      if (config && config.slots.length > 0) {
        days.push(d);
      }
    }
    this.availableDays = days;
  }

  private calculateTimeSlots(selectedDate: Date) {
    const config = this.specialistConfig.find(s => s.dayOfWeek === selectedDate.getDay());
    if (!config) return;

    this.availableTimeSlots = config.slots.map(slotTime => {
      // ¿Está este slot ocupado en esta fecha específica?
      const isTaken = this.takenAppointments.some(app => {
        const appDate = new Date(app.date);
        appDate.setHours(0, 0, 0, 0);
        return appDate.getTime() === selectedDate.getTime() && app.time === slotTime && app.statusId !== AppointmentStatus.CANCELADO;
      });

      return {
        time: slotTime,
        isDisabled: isTaken
      };
    });
  }

  // --- Helpers para el HTML ---

  get formData() { return this.appointmentForm.controls; }

  public selectPatient(id: string | null) {
    this.appointmentForm.get('patientId')?.setValue(id);
    this.isPatientDropdownOpen = false;
    if (id) this.appointmentForm.get('specialistId')?.enable();
    else this.appointmentForm.get('specialistId')?.disable();
  }

  public togglePatientDropdown(event: Event) {
    event.stopPropagation();
    this.isPatientDropdownOpen = !this.isPatientDropdownOpen;
  }

  public getDayName(dayIndex: number): string {
    return ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'][dayIndex];
  }

  public isDayAvailable(date: Date): boolean {
    return true; // La lógica ya filtra en availableDays
  }

  public getSpecialistImageUrl(specialist: IUserProfile): string {
    return specialist.profileImage || 'assets/default-avatar.png';
  }

  public getSpecialtyImageUrl(specialty: string): string {
    return `assets/specialties/${specialty.toLowerCase()}.png`;
  }

  // --- Confirmación Final ---

  public async newAppointment() {
    if (this.appointmentForm.invalid) return;

    this.isLoading = true;
    try {
      const data = this.appointmentForm.value;
      // Aquí llamas a tu AppointmentsService.create(...)
      await this.appointmentsService.createAppointment({
        ...data,
        statusId: AppointmentStatus.PENDIENTE,
        createdAt: new Date()
      });
      
      this.appointmentConfirmed.emit();
      this.close.emit();
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading = false;
    }
  }
}
