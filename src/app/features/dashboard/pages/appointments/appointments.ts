import { Component } from '@angular/core';

import { Role } from '../../../../shared/models/enums/role/role';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { IAppointmentData } from '../../../../shared/models/interfaces/appointment/iappointment-data';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { UserService } from '../../../../core/services/user/user-service';
import { AppointmentStatus } from '../../../../shared/models/enums/appointment/appointment-status';
import { IClinicalHistoryData } from '../../../../shared/models/interfaces/clinical-history/iclinical-history-data';
import { ClinicalHistoryService } from '../../../../core/services/clinical-history/clinical-history-service';
import { IClinicalReview } from '../../../../shared/models/interfaces/clinical-review/iclinical-review';
import { ClinicalReviewService } from '../../../../core/services/clinical-review/clinical-review-service';
import { ExcelService } from '../../../../core/services/excel/excel-service';

@Component({
  selector: 'app-appointments',
  standalone: false,
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss',
})
export class Appointments {

  // Acceso al enum Role en la plantilla
  public Role = Role;

  // Spinners de carga
  public isLoading: boolean = false;
  public isExporting: boolean = false;

  // Filtro de busqueda
  public searchText: string = '';
  public searchIndex: string = '';

  // Usuario logueado
  public userLogged: IUserProfile | null = null;

  // Muestra el modal de cancelacion de turno
  public showAppointmentReasonModal: boolean = false;

  // Muestra el modal de nuevo turno
  public showNewAppointmentModal: boolean = false;

  // Muestra el modal del detalle de historia clinica del paciente
  public showClinicalHistoryDetailModal: boolean = false;

  // Item seleccionado para ver detalle de historia clinica
  public selectedHistoryItem: IClinicalHistoryData[] | null = null;

  // Muestra el modal de historia clinica
  public showClinicalHistoryModal: boolean = false;

  // Muestra el modal de reseña clinica
  public showClinicalReviewModal: boolean = false;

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

  constructor(private appointmentsService: AppointmentsService, private clinicalHistoryService: ClinicalHistoryService, private clinicalReviewService: ClinicalReviewService, private excelService: ExcelService, private modalService: ModalService, private userService: UserService) { }

  ngOnInit(): void {
    this.getMyAppointments();
  }

  /**
   * Obtiene los turnos asignados al usuario logueado según su Rol
   */
  public async getMyAppointments(): Promise<void> {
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
        title: 'Clínica App',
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

  // Solo puede rechazar si aún no dio el "ok" inicial
  public canDecline(appointment: IAppointmentData): boolean {
    return appointment.appointmentStatusId === AppointmentStatus.PENDIENTE;
  }

  // Solo puede aceptar si el turno está esperando confirmación
  public canAccept(appointment: IAppointmentData): boolean {
    return appointment.appointmentStatusId === AppointmentStatus.PENDIENTE;
  }

  // Solo puede cancelar si ya había aceptado previamente
  public canCancel(appointment: IAppointmentData): boolean {
    // Pacientes y Admins pueden cancelar en cualquiera de estos dos estados
    return appointment.appointmentStatusId === AppointmentStatus.PENDIENTE || 
            appointment.appointmentStatusId === AppointmentStatus.ACEPTADO;
  }

  // Solo puede finalizar si el turno está confirmado y vigente
  public canFinish(appointment: IAppointmentData): boolean {
    return appointment.appointmentStatusId === AppointmentStatus.ACEPTADO;
  }

  // Calificar Atencion: Visible una vez que el turno sea REALIZADO
  public canRate(status: IAppointmentData): boolean {
    return status.appointmentStatusId === AppointmentStatus.REALIZADO;
  }

  // Ver reseña: Visible si el turno tiene una reseña cargada y esta REALIZADO
  public seeReview(appointment: IAppointmentData) {
    return appointment.appointmentStatusId === this.appointmentStatus.REALIZADO;
  }

  // Ver motivo de rechazo: Visible si el turno esta RECHAZADO
  public seeRejectionReason(appointment: IAppointmentData) {
    return appointment.appointmentStatusId === this.appointmentStatus.RECHAZADO;
  }

  // Ver motivo de cancelación: Visible si el turno esta CANCELADO
  public seeCancelReason(appointment: IAppointmentData) {
    return appointment.appointmentStatusId === this.appointmentStatus.CANCELADO;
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
   * Abre directamente el modal de razón para calificar el turno
   */
  public rateAppointment(appointment: IAppointmentData): void {
    this.appointmentToActOn = appointment;
    this.showClinicalReviewModal = true;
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
        title: 'Clínica App',
        content: 'Turno aceptado.',
        showConfirmButton: true,
      });

      // actualizo la lista de turnos
      await this.getMyAppointments();
    }
    catch (error) {
      console.error('[Appointments] Error al aceptar turno:', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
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
   * @param appointment El turno a finalizar
   */
  public finishAppointment(appointment: IAppointmentData): void {
    // Guardo el turno para pasarselo al modal
    this.appointmentToActOn = appointment;

    // Muestro el modal de historia clinica
    this.showClinicalHistoryModal = true;
  }

  /**
   * Procesa la acción final (Cancelar/Rechazar) con el motivo proporcionado
   * @param reasonText El texto emitido por el componente hijo
   */
  public async handleReasonModalResult(reasonText: string): Promise<void> {
    // Cerramos el modal
    this.showAppointmentReasonModal = false;

    // Limpio y salgo si por alguna razón no hay datos
    if (!this.appointmentToActOn || !this.appointmentStatusToApply) {
      this.cleanupActingVariables();
      return;
    }

    // Recorto espacios en blanco para que no venga vacío si es obligatorio
    const finalReason = reasonText?.trim();

    if (!finalReason) {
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
        title: 'Clínica App',
        content: `El turno ha sido ${actionText} correctamente.`,
        showConfirmButton: true,
      });

      // Refresco la lista de turnos
      await this.getMyAppointments();
    }
    catch (error) {
      console.error('[Appointments] Error al actualizar estado:', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo completar la acción. Por favor, recargue la pagina e intente nuevamente.',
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
    this.appointmentToActOn = null;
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

    // Si no hay resultado, si se canceló (isConfirmed: false) o si no hay referencia al turno, salgo sin ejecutar nada.
    if (!result || !result.isConfirmed || !this.appointmentToActOn) {
      this.cleanupActingVariables();
      return;
    }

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
   * Maneja el resultado de la reseña enviada desde el modal
   * @param result 
   * @returns Promise<void>
   */
  public async handleReviewModalResult(result: IClinicalReview | null): Promise<void> {
      this.showClinicalReviewModal = false;
      
      if (!result || !result.isConfirmed || !this.appointmentToActOn) {
        this.cleanupActingVariables();
        return;
      }

      // Si no tengo datos del turno o faltan ids necesarios, informo al usuario y salgo
      if (this.appointmentToActOn.specialistId === null || this.appointmentToActOn.patientId === null) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No se pudo obtener la información del turno. Por favor, recargue la página e intente nuevamente.',
          showConfirmButton: true
        });
        this.appointmentToActOn = null;
        return;
      }

      this.isLoading = true;
      
      try {
        const appointment = this.appointmentToActOn;

        const reviewToSend = {
          ...result,
          specialistId: appointment.specialistId,
          patientId: appointment.patientId
        }

        // Guardo la reseña en la tabla 'reviews'
        await this.clinicalReviewService.saveReview(reviewToSend);

        // Actualizo el campo 'has_patient_review' en la tabla appointments
        await this.appointmentsService.markClinicalReviewAsReviewed(appointment.id!);
        
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: '¡Gracias por completar la reseña! Esto nos ayuda a mejorar el servicio y la atención con nuestros clientes.',
          showConfirmButton: true,
        });

        // Recargo la lista de turnos
        await this.getMyAppointments(); 
    }
    catch (error) {
      console.error('[Appointments] Error al enviar reseña: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Se produjo un error al intentar enviar su reseña. Por favor, recargue la página y reintente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
      this.appointmentToActOn = null;
    }
  }

  /**
   * Muestra la reseña o comentario dejado por el paciente / especialista
   * @param appointment los datos del turno
   */
  public async showReview(appointment: IAppointmentData): Promise<void> {
    try {
      const reviewText = await this.clinicalReviewService.getReviewByAppointment(appointment.id!);
      
      if (!reviewText) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No hay reseña para este turno.',
          showConfirmButton: true
        });
      }
      else {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: `Calificación: ${reviewText.rating} / 5\n\nComentario: ${reviewText.comment || 'Sin comentario adicional.'}`,
          showConfirmButton: true
        });
      }
    }
    catch (error) {
      console.error('[Appointments] Error al obtener reseña: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al cargar la reseña del turno. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
  }

  /**
   * Muestra el comentario de rechazo del turno dejado por el paciente / especialista
   * @param appointment los datos del turno
   */
  public async showRejectionReason(appointment: IAppointmentData): Promise<void> {
    try {
      
      if (!appointment.rejectionReason) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No hay comentarios para este turno.',
          showConfirmButton: true
        });
      }
      else {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: `Motivo del rechazo: ${appointment.rejectionReason}`,
          showConfirmButton: true
        });
      }
    }
    catch (error) {
      console.error('[Appointments] Error al obtener los datos del rechazo del turno: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al cargar la información del turno. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
  }

  /**
   * Muestra el comentario de cancelación del turno dejado por el paciente / especialista
   * @param appointment los datos del turno
   */
  public async showCancelReason(appointment: IAppointmentData): Promise<void> {
    try {
      if (!appointment.cancelReason) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No hay comentarios para este turno.',
          showConfirmButton: true
        });
      }
      else {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: `Motivo de cancelación: ${appointment.cancelReason}`,
          showConfirmButton: true
        });
      }
    }
    catch (error) {
      console.error('[Appointments] Error al obtener los datos de cancelación del turno: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al cargar la información del turno. Por favor, recargue la página e inténtelo nuevamente.',
        showConfirmButton: true
      });
    }
  }

  /**
   * Muestra el modal para crear una nueva historia clinica
   * @param appointment El turno asociado a la historia clinica a crear
   */
  public showNewClinicalHistoryModal(appointment: IAppointmentData): void {
    this.appointmentToActOn = appointment;
    this.showClinicalHistoryModal = true;
  }

  /**
   * Busca la historia clínica vinculada a un turno realizado
   * y abre el modal de detalle.
   */
  public async viewClinicalHistoryDetail(appointment: IAppointmentData): Promise<void> {
    try {
      const historyData = await this.clinicalHistoryService.getClinicalHistoryByAppointment(appointment.id!);
      
      if (historyData) {
        this.selectedHistoryItem = historyData;
        this.showClinicalHistoryDetailModal = true;
      }
      else {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No se encontró el registro de la historia clínica para este turno.',
          showConfirmButton: true
        });
      }
    }
    catch (error) {
      console.error('Error al obtener historia clínica: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al cargar la historia clínica. Por favor, inténtelo de nuevo más tarde.',
        showConfirmButton: true,
      });
    }
  }

  /**
   * Exporta los turnos a un archivo Excel
   * @return Promise<void>
   */
  public async exportAppointments(): Promise<void> {
    this.isExporting = true;

    try {
      const currentUser = this.userService.getCurrentUserValue();
      
      if (!currentUser) return;

      let appointments: IAppointmentData[] = [];
      let fileName = '';
      let sheetName = 'Turnos';
      
      // Modifico para que solo ocupe la fila 1 y deje la fila 2 para los encabezados reales de la tabla
      let extraHeaders = [
        [`REPORTE DE TURNOS - ${currentUser.name} ${currentUser.surname}`.toUpperCase()],
      ];

      // 1. Identifico el Rol y traigo los datos correspondientes
      switch (currentUser.roleName) {
        case Role.PACIENTE:
          appointments = await this.appointmentsService.getAllAppointmentsByPatient(currentUser.id);
          fileName = `Mi_Historial_De_Turnos_${new Date().toISOString().split('T')[0]}`;
          break;

        case Role.ESPECIALISTA:
          appointments = await this.appointmentsService.getAllAppointmentsBySpecialist(currentUser.id);
          fileName = `Historial_Turnos_Especialista_${currentUser.surname}_${new Date().toISOString().split('T')[0]}`;
          break;

        case Role.ADMINISTRADOR:
          appointments = await this.appointmentsService.getAllAppointments();
          fileName = `Reporte_General_Turnos_${new Date().toISOString().split('T')[0]}`;
          break;
      }

      if (appointments.length === 0) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'No se encontraron turnos para exportar en esta sección.',
          showConfirmButton: true
        });

        return;
      }

      // 2. Mapeo dinámico (El Admin necesita ver Paciente Y Especialista)
      const dataForExport = appointments.map(app => {
        const baseData = {
          'Fecha': app.appointmentDate,
          'Hora': app.appointmentTime,
          'Especialidad': app.specialty,
          'Estado': app.appointmentStatusName,
        };

        // Si soy paciente, me interesa ver el Especialista
        if (currentUser.roleName === Role.PACIENTE) {
          return {
            ...baseData,
            'Especialista': `${app.specialistName} ${app.specialistSurname}`
          };
        }
        
        // Si soy especialista, me interesa ver el Paciente
        if (currentUser.roleName === Role.ESPECIALISTA) {
          return {
            ...baseData,
            'Paciente': `${app.patientName} ${app.patientSurname}`,
            'Comentarios': app.comments || 'N/A'
          };
        }

        // Si soy Administrador, quiero ver TODA la información cruzada
        return {
          ...baseData,
          'Paciente': `${app.patientName} ${app.patientSurname}`,
          'Especialista': `${app.specialistName} ${app.specialistSurname}`,
          'Comentarios': app.comments || 'N/A'
        };
      });

      // 3. Disparo la descarga usando el servicio común
      this.excelService.exportAsExcelFile(dataForExport, fileName, sheetName, extraHeaders);
    }
    catch (error) {
      console.error('Error en exportación:', error);

      await this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Hubo un problema al generar el reporte. Por favor, intente nuevamente más tarde.',
        showConfirmButton: true
      });
    }
    finally {
      this.isExporting = false;
    }
  }

  /**
   * Asigna colores para los diferentes estados del turno
   * @param statusId Id del turno
   * @returns Cadena con el color asignado a cada estado del turno
   */
  public getStatusClass(statusId: number): string {
    switch (statusId) {
      case AppointmentStatus.PENDIENTE: return 'badge-status-pending';
      case AppointmentStatus.ACEPTADO: return 'badge-status-accepted';
      case AppointmentStatus.REALIZADO: return 'badge-status-completed';
      case AppointmentStatus.RECHAZADO: return 'badge-status-rejected';
      case AppointmentStatus.CANCELADO: return 'badge-status-cancelled';
      default: return 'bg-secondary text-white';
    }
  }
}
