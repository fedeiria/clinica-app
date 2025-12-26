import { Component } from '@angular/core';

import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { IAppointmentData } from '../../../../shared/models/interfaces/appointment/iappointment-data';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { UserService } from '../../../../core/services/user/user-service';
import { AppointmentStatus } from '../../../../shared/models/enums/appointment/appointment-status';
import { Role } from '../../../../shared/models/enums/role/role';
import { IClinicalHistoryData } from '../../../../shared/models/interfaces/clinical-history/iclinical-history-data';
import { ClinicalHistoryService } from '../../../../core/services/clinical-history/clinical-history-service';

@Component({
  selector: 'app-appointments',
  standalone: false,
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss',
})
export class Appointments {

  public Role = Role;
  // Spinner de carga
  public isLoading: boolean = false;

  // Filtro de busqueda
  public searchText: string = '';
  public searchIndex: string = '';

  // Usuario logueado
  public userLogged: IUserProfile | null = null;

  // Muestra el modal de cancelacion de turno
  public showAppointmentReasonModal: boolean = false;

  // muestra el modal de nuevo turno
  public showNewAppointmentModal: boolean = false;

  // Muestra el modal de historia clinica
  public showClinicalHistoryModal: boolean = false;

  // Turno a cancelar
  public appointmentToActOn: IAppointmentData | null = null;

  // Valores del enum AppointmentStatus
  public readonly appointmentStatus = AppointmentStatus;

  // El ID del estado final que se aplicara al turno
  public appointmentStatusToApply: AppointmentStatus | null = null;

  // Array para obtener los turnos asignados al especialista
  public myAppointments: IAppointmentData[] = [];

  // Paginacion
  public data = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  public page: number = 1;
  public itemsPerPage: number = 10;

  constructor(private appointmentsService: AppointmentsService, private clinicalHistoryService: ClinicalHistoryService, private modalService: ModalService, private userService: UserService) { }

  ngOnInit(): void {
    this.getMyAppointments();
  }

  /**
   * Obtiene los turnos asignados al usuario logueado según su Rol
   */
  private async getMyAppointments(): Promise<void> {
    // 1. Obtengo el perfil completo del usuario
    this.userLogged = this.userService.getCurrentUserValue();

    if (!this.userLogged) return;

    this.isLoading = true;

    try {
      let fetchedAppointments: IAppointmentData[] = [];

      // 2. Elijo el método del servicio según el ROL
      switch (this.userLogged.roleName) {
        case Role.PACIENTE:
          fetchedAppointments = await this.appointmentsService.getAllAppointmentsByPatient(this.userLogged.id);
          break;

        case Role.ESPECIALISTA:
          fetchedAppointments = await this.appointmentsService.getAllAppointmentsBySpecialist(this.userLogged.id);
          break;

        case Role.ADMINISTRADOR:
          fetchedAppointments = await this.appointmentsService.getAllAppointments();
          break;
      }

      // 3. Proceso los datos recibidos (índice de búsqueda, ordenamiento, etc.)
      this.myAppointments = this.createSearchIndex(fetchedAppointments);

    }
    catch (error) {
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica Online',
        content: 'Error al obtener los turnos. Por favor, recargue la pagina y reintente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Crea una propiedad 'searchIndex' en cada turno para facilitar el filtrado global
   */
  private createSearchIndex(data: IAppointmentData[]): IAppointmentData[] {
    return data.map(app => {
      // Uno todos los campos por los que el usuario podría querer buscar
      const searchableContent = [
        app.patientName,
        app.patientSurname,
        app.patientDni,
        app.specialistName,
        app.specialistSurname,
        app.specialty,
        app.appointmentStatusName,
        app.appointmentDate,
        // Campos opcionales
        app.cancelReason || '',
        app.rejectionReason || '',
      ].join(' ').toLowerCase();

      return { ...app, searchIndex: searchableContent };
    });
  }

  /**
   * Getter que utiliza el índice pre-calculado
   */
  get filteredAppointments(): IAppointmentData[] {
    if (!this.searchText.trim()) {
      return this.myAppointments;
    }

    const term = this.searchText.toLowerCase();

    return this.myAppointments.filter(app => app.searchIndex?.includes(term));
  }

  // Cancelar turno: Solo debe ser visible si el turno esta PENDIENTE
  public canCancel(status: IAppointmentData): boolean {
    return status.appointmentStatusId === AppointmentStatus.PENDIENTE;
  }

  // Rechazar turno: Solo debe ser visible si el turno esta PENDIENTE
  public canDecline(status: IAppointmentData): boolean {
    return status.appointmentStatusId === AppointmentStatus.PENDIENTE;
  }

  // Aceptar turno: Solo debe ser visible si el turno esta PENDIENTE
  public canAccept(appointment: IAppointmentData): boolean {
    return appointment.appointmentStatusId === AppointmentStatus.PENDIENTE;
  }

  // Finalizar turno: Visible si el turno esta ACEPTADO
  public canFinish(appoinment: IAppointmentData) {
    return appoinment.appointmentStatusId === AppointmentStatus.ACEPTADO;
  }

  // Ver reseña: Visible si el turno tiene una reseña cargada y esta FINALIZADO, CANCELADO o RECHAZADO
  public seeReview(appoinment: IAppointmentData) {
    return appoinment.appointmentStatusId === this.appointmentStatus.REALIZADO || appoinment.appointmentStatusId === this.appointmentStatus.CANCELADO || appoinment.appointmentStatusId === this.appointmentStatus.RECHAZADO;
  }

  /**
   * Obtiene la confirmacion del usuario para cambiar el estado del turno
   * @param appointment datos del turno
   * @param newStatusId nuevo estado a aplicar
   * @param title titulo del modal
   * @param content contenido del modal
   */
  private async promptStatusChange(appointment: IAppointmentData, newStatusAppointment: AppointmentStatus, title: string, content: string): Promise<void> {
    this.appointmentToActOn = appointment;
    this.appointmentStatusToApply = newStatusAppointment;

    const isConfirmed = await this.modalService.showConfirmationModalMessage({
      title: title,
      content: content,
      showConfirmButton: true,
      showCancelButton: true
    });

    if (isConfirmed && appointment.id) {
      this.showAppointmentReasonModal = true;
    }
    else {
      // Limpio las variables si el usuario cancela la accion
      this.appointmentToActOn = null;
      this.appointmentStatusToApply = null;
    }
  }

  /**
   * Abre directamente el modal de razón para cancelar el turno
   */
  public cancelAppointment(appointment: IAppointmentData): void {
    this.appointmentToActOn = appointment;
    this.appointmentStatusToApply = AppointmentStatus.CANCELADO;
    this.showAppointmentReasonModal = true;
  }

  /**
   * Abre directamente el modal de razón para rechazar el turno
   */
  public declineAppointment(appointment: IAppointmentData): void {
    this.appointmentToActOn = appointment;
    this.appointmentStatusToApply = AppointmentStatus.RECHAZADO;
    this.showAppointmentReasonModal = true;
  }

  /**
   * Acepta un turno pendiente y actualiza su estado a REALIZADO
   * @param appointment el turno a aceptar
   */
  public async acceptAppointment(appointment: IAppointmentData): Promise<void> {
    if (!appointment.id) {
      console.error('[Appointments] Error en metodo acceptAppointment. ID del turno undefined.');
      return;
    }

    this.isLoading = true;

    try {
      // llama al servicio para aceptar el turno
      await this.appointmentsService.updateAppointmentStatus(
        appointment.id,
        AppointmentStatus.ACEPTADO,
      );

      // muestro mensaje de exito
      this.modalService.showConfirmationModalMessage({
        title: 'Clinica Online',
        content: 'Turno aceptado.',
        showConfirmButton: true,
      });

      // actualizo la lista de turnos
      await this.getMyAppointments();
    }
    catch (error) {
      console.error('[Appointments] Error al aceptar turno:', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clinica Online',
        content: 'No se pudo aceptar el turno. por favor, intente nuevamente más tarde.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Inicia el flujo de finalizacion del turno, mostrando el modal de historia clinica
   * @param appointment el turno a finalizar
   */
  public finishAppointment(appointment: IAppointmentData): void {

    // guardo el turno para pasarselo al modal
    this.appointmentToActOn = appointment;

    // muestro el modal de historia clinica
    this.showClinicalHistoryModal = true;
  }

  /**
   * Procesa la acción final (Cancelar/Rechazar) con el motivo proporcionado
   * @param reasonText El texto emitido por el componente hijo
   */
  public async handleReasonModalResult(reasonText: string): Promise<void> {
    // Cerramos el modal
    this.showAppointmentReasonModal = false;

    // Si por alguna razón no hay datos, limpiamos y salimos
    if (!this.appointmentToActOn || !this.appointmentStatusToApply) {
      this.cleanupActingVariables();
      return;
    }

    const appointmentId = this.appointmentToActOn.id!;
    const newStatusId = this.appointmentStatusToApply;

    this.isLoading = true;

    try {
      // Ejecuto la actualización en la base de datos a través del servicio
      await this.appointmentsService.updateAppointmentStatus(appointmentId, newStatusId, reasonText);

      const actionText = newStatusId === AppointmentStatus.CANCELADO ? 'cancelado' : 'rechazado';

      // Notifico el éxito con el modal genérico
      this.modalService.showConfirmationModalMessage({
        title: 'Operación Exitosa',
        content: `El turno ha sido ${actionText} correctamente.`,
        showConfirmButton: true,
      });

      // Refresco la lista de turnos
      await this.getMyAppointments();
    }
    catch (error) {
      console.error('[Appointments] Error al actualizar estado:', error);
      this.modalService.showConfirmationModalMessage({
        title: 'Error',
        content: 'No se pudo completar la acción. Intente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
      this.cleanupActingVariables();
    }
  }

  /**
   * Se ejecuta cuando el usuario cierra el modal sin confirmar
   */
  public closeReasonModal(): void {
    this.showAppointmentReasonModal = false;
    this.cleanupActingVariables();
  }

  /**
   * Limpia las variables de estado temporales
   */
  private cleanupActingVariables(): void {
    this.appointmentToActOn = null;
    this.appointmentStatusToApply = null;
  }

  /**
   * Guarda la historia clinica del paciente
   * @param result historia clinica a guardar
   * @returns Promise<void>
   */
  public async handleClinicalHistoryResult(result: IClinicalHistoryData | null): Promise<void> {
    this.showClinicalHistoryModal = false;

    if (!result || !this.appointmentToActOn) return;

    this.isLoading = true;

    try {
      // 1. Guardo la historia clínica
      await this.clinicalHistoryService.saveClinicalHistory(result);

      // 2. Si lo anterior fue exitoso, actualizo el turno a REALIZADO
      await this.appointmentsService.updateAppointmentStatus(
        this.appointmentToActOn.id!,
        AppointmentStatus.REALIZADO,
        result.observations
      );

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Historia clínica guardada con exito. El turno ha sido marcado como realizado.',
        showConfirmButton: true
      });

      await this.getMyAppointments();
    }
    catch (error) {
      console.error('[Appointments] Error al finalizar turno: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Se produjo un error al intentar finalizar el turno o guardar la Historia Clínica. Por favor, recargue la pagina y reintente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Muestra la reseña o comentario dejado por el paciente / especialista
   * @param appointment los datos del turno
   */
  public showReview(appointment: IAppointmentData): void {
    const reviewText = appointment.comments ? appointment.comments : 'No hay comentarios adicionales.';

    this.modalService.showConfirmationModalMessage({
      title: 'Clinica Online - Reseña del turno',
      content: reviewText,
      showCancelButton: true
    });
  }

  /**
   * Asigna colores para los diferentes estados del turno
   * @param statusId Id del turno
   * @returns Cadena con el color asignado a cada estado del turno
   */
  public getStatusClass(statusId: number): string {
    switch (statusId) {
      case AppointmentStatus.PENDIENTE: return 'bg-warning text-dark';
      case AppointmentStatus.ACEPTADO: return 'bg-info text-white';
      case AppointmentStatus.REALIZADO: return 'bg-success text-white';
      case AppointmentStatus.RECHAZADO: return 'bg-danger text-white';
      case AppointmentStatus.CANCELADO: return 'bg-secondary text-white';
      default: return 'bg-light text-dark';
    }
  }
}
