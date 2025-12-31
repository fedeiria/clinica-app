import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

import { Role } from '../../../../shared/models/enums/role/role';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { AppointmentsService } from '../../../../core/services/appointments/appointments-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { UserService } from '../../../../core/services/user/user-service';
import { IAppointmentData } from '../../../../shared/models/interfaces/appointment/iappointment-data';
import { IModalMessage } from '../../../../shared/models/interfaces/modal/imodal-message';

@Component({
  selector: 'app-user-management',
  standalone: false,
  templateUrl: './user-management.html',
  styleUrl: './user-management.scss',
})
export class UserManagement implements OnInit {

  // Manejo de roles
  public Role = Role;

  // Filtro de busqueda
  public searchText: string = '';

  // Spinner
  public isLoading = false;

  // Array para obtener todos los usuarios
  public users: IUserProfile[] = [];

  // Muestro errores
  public errorMessage: string | null = null;

  // Muestro modal 'nuevo usuario'
  public showNewUserModal: boolean = false;

  // Paginacion
  public data = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  public page: number = 1;
  public itemsPerPage: number = 6;

  constructor(private appointmentsService: AppointmentsService, private modalService: ModalService, private router: Router, private userService: UserService) { }

  ngOnInit(): void {
    this.loadAllUsers();
  }

  /**
   * Carga todos los usuarios de la tabla 'users' de Supabase
   */
  public async loadAllUsers(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = null;

    try {
      const users = await this.userService.getAllUsers();
      this.users = users || [];
    }
    catch (error) {
      console.error('[UserManagement]: Error al cargar los usuarios: ', error);
      this.errorMessage = 'Se produjo un error al intentar cargar los usuarios. Por favor, recargue la pagina y reintente nuevamente.';
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Filtra y devuelve todos los usuarios aplicando la busqueda
   * @returns Array de tipo IUserProfile
   */
  public get filteredUsers(): IUserProfile[] {
    let usersList = this.users;

    if (!this.searchText || this.searchText.trim() === '') {
      return usersList;
    }

    // Convierto a minusculas y quito espacios
    const searchLower = this.searchText.toLowerCase().trim();

    return usersList.filter(user => {
      return user.name.toLowerCase().includes(searchLower) ||
        user.surname.toLowerCase().includes(searchLower) ||
        user.email.toLowerCase().includes(searchLower) ||
        user.dni?.toString().includes(searchLower) ||
        user.genre.toString().includes(searchLower)
    });
  }

  /**
   * Habilita / deshabilita un usuario
   * @param user Usuario a gestionar
   * @returns Promise<void>
   */
  public async toggleUserStatus(user: IUserProfile): Promise<void> {
    const newStatus = !user.enabled;
    const actionText = newStatus ? 'habilitar' : 'deshabilitar';

    let confirmed = false;

    try {
      confirmed = await this.modalService.showConfirmationModalMessage({
        title: 'Clinica Online - Estado Usuario',
        content: `¿Está seguro que desea ${actionText} el usuario ${user.name} ${user.surname} (${user.roleName})?`,
        showConfirmButton: true,
        confirmButtonText: 'Confirmar',
        showCancelButton: true,
        cancelButtonText: 'Cancelar'
      });

      if (confirmed) {
        try {
          const success = await this.userService.toggleUserStatus(user.id, newStatus);

          if (success) {
            user.enabled = newStatus;

            await this.modalService.showConfirmationModalMessage({
              title: 'Clinica Online',
              content: 'Estado del usuario actualizado correctamente.',
              showConfirmButton: true
            });
          }
        }
        catch (error) {
          console.error('[UserManagement]: Error al cambiar estado: ', error);

          await this.modalService.showConfirmationModalMessage({
            title: 'Clinica Online',
            content: 'Se produjo un error al actualizar el estado del usuario. Por favor, recargue la pagina y reintente nuevamente.',
            showCancelButton: true
          });
        }
      }
    }
    catch (error) {
      return;
    }
  }

  /**
   * Aprueba un usuario especialista
   * @param userId Id del usuario
   */
  public async approveSpecialist(userId: string): Promise<void> {
    const confirmed = await this.modalService.showConfirmationModalMessage({
      title: 'Clínica App - Confirmar aprobación',
      content: '¿Está seguro de que desea aprobar a este especialista?',
      confirmButtonText: 'Aprobar',
      showConfirmButton: true,
      showCancelButton: true
    });

    if (!confirmed) return;

    try {
      this.isLoading = true;

      const success = await this.userService.approveSpecialist(userId);

      this.isLoading = false;

      await this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: success ? 'Especialista aprobado con éxito' : 'Ocurrio un error al aprobar el especialista.',
        showConfirmButton: true
      });

      if (success) await this.loadAllUsers();
    }
    catch (error: any) {
      console.error('[UserManagement.ts]: error: ', error);

      await this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error durante el proceso de aprobación',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Obtiene la fecha actual en formato YYYY-MM-DD
   * @returns la fecha actual como string
   */
  private getCurrentDateFormatted(): string {
    const today = new Date();

    // Obtengo la parte de fecha y me aseguro que tengan 2 dígitos
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  /**
   * Obtiene los turnos de un paciente y los exporta a Excel
   * @param patientId ID del paciente
   * @param patientFullName Nombre completo del paciente para el nombre del archivo
   */
  public async exportPatientAppointmentsToExcel(patientId: string, patientFullName: string): Promise<void> {
    this.isLoading = true;

    try {
      // Obtengo los turnos del paciente
      const appointments: IAppointmentData[] = await this.appointmentsService.getAllAppointmentsByPatient(patientId);

      if (appointments.length === 0) {
        this.modalService.showConfirmationModalMessage({
          title: 'Clínica Online',
          content: `El paciente ${patientFullName} no tiene turnos registrados para exportar.`,
          showConfirmButton: true
        });
        return;
      }

      // Mapeo los datos para el Excel
      const dataForExport = appointments.map(app => ({
        'ID Turno': app.id,
        'Especialista': `${app.specialistName} ${app.specialistSurname}`,
        'Especialidad': app.specialty,
        'Fecha': app.appointmentDate,
        'Hora': app.appointmentTime,
        'Estado': app.appointmentStatusName,
        'Comentarios': app.comments || 'N/A'
      }));

      // Genero el archivo Excel
      const workSheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataForExport);

      // Cabecera en la fila A1
      const headerRows = [
        [`Historial de Turnos del Paciente: ${patientFullName}`],
        [''],
      ];

      XLSX.utils.sheet_add_aoa(workSheet, headerRows, { origin: 'A1' });

      // Creo un libro de trabajo (workbook)
      const workBook: XLSX.WorkBook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workBook, workSheet, 'Turnos del Paciente');

      // Genero el archivo binario y la descarga
      const excelBuffer: any = XLSX.write(workBook, { bookType: 'xlsx', type: 'array' });
      const data: Blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });

      // Nombre de archivo y guardado
      const fileName = `Historial_Turnos_${patientFullName.replace(/ /g, '_')}_${new Date().toISOString().substring(0, 10)}.xlsx`;
      saveAs(data, fileName);

      this.modalService.showConfirmationModalMessage({
        title: 'Clinica Online',
        content: `Historial de turnos ${patientFullName} descargado con exito.`,
        showConfirmButton: true
      });
    }
    catch (error) {
      console.error('Error al exportar turnos del paciente: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clinica Online',
        content: 'Se produjo un error al intentar descargar el historial de turnos. Por favor, recargue la página y reintente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Crea un libro Excel con los datos de todos los usuarios
   */
  public exportUsersToExcel(): void {
    const dataForExport = this.users.map(user => ({
      'ID': user.id,
      'Nombre': user.name,
      'Apellido': user.surname,
      'Fecha de Nacimiento': user.dateOfBirth,
      'DNI': user.dni,
      'Email': user.email,
      'Rol': user.roleName,
      'cobertura Medica': user.medicalCoverage ? user.medicalCoverage : 'N/A',
      'Especialidad': user.medicalSpecialty ? user.medicalSpecialty.join(', ') : 'N/A',
      'Estado': user.enabled ? 'ACTIVO' : 'INACTIVO',
      'Fecha registro': user.createdAt
    }));

    // Creo una hoja de trabajo (worksheet)
    const workSheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataForExport);

    // Creo un libro de trabajo (workbook)
    const workBook: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workBook, workSheet, 'USuarios');

    // Genero el archivo binario y la descarga
    const excelBuffer: any = XLSX.write(workBook, { bookType: 'xlsx', type: 'array' });
    const data: Blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8' });

    // Nombre del archivo con fecha y hora + extension .xlsx
    const fileName = `Usuarios_${this.getCurrentDateFormatted()}.xlsx`

    // Guardo el archivo
    saveAs(data, fileName);
  }

  /**
   * Redirige a la historia clinica del paciente
   * @param patientId ID del paciente
   */
  public viewPatientClinicalHistory(patientId: string) {
    this.router.navigate(['/home/admin/clinical-history', patientId]);
  }

  /**
   * Muestra u oculta el modal de creacion de nuevo usuario
   */
  public toggleNewUserModal(): void {
    this.showNewUserModal = !this.showNewUserModal;
  }

  /**
   * Maneja el evento cuando un nuevo usuario es creado. Cierra el modal y recarga la lista de usuarios
   */
  public async handleUserCreated(): Promise<void> {
    this.toggleNewUserModal();

    await this.loadAllUsers();
  }
}
