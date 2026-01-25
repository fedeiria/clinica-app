import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';
import { IAppointmentData } from '../../../shared/models/interfaces/appointment/iappointment-data';
import { AppointmentStatus } from '../../../shared/models/enums/appointment/appointment-status';
import { ISpecialtyCount } from '../../../shared/models/interfaces/statistics/ispecialty-count';

@Injectable({
  providedIn: 'root',
})
export class AppointmentsService {

  // Propiedad para el nombre de la tabla
  private readonly APPOINTMENTS_TABLE = 'appointments';

  // Definicion de la query para obtener los turnos con sus relaciones
  private readonly APPOINTMENT_QUERY = `
    *,
    appointment_status(name),
    specialist:specialist_id(name, surname),
    patient:patient_id(name, surname, date_of_birth, dni, email)
  `;

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Inserta un nuevo turno en la tabla 'appointments'
   * @param appointmentData objeto a insertar
   */
  public async newAppointment(appointmentData: IAppointmentData) {

    const appoinmentDataToInsert = {
      patient_id: appointmentData.patientId,
      specialist_id: appointmentData.specialistId,
      specialty: appointmentData.specialty,
      appointment_date: appointmentData.appointmentDate,
      appointment_time: appointmentData.appointmentTime + ':00',
      appointment_status_id: appointmentData.appointmentStatusId,
      has_patient_review: appointmentData.hasPatientReview,
      created_by: appointmentData.createdBy
    }

    const { error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .insert(appoinmentDataToInsert);

    if (error) {
      throw new Error(`[AppointmentService] error al insertar turno: ${error.message}`);
    }
  }

  /**
   * Obtiene todos los turnos de la tabla 'appointments' de Supabase
   * @returns Promise array mapeado a la interfaz IAppointmentData
   */
  public async getAllAppointments(): Promise<IAppointmentData[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select(this.APPOINTMENT_QUERY)
      .order('appointment_date', { ascending: false }); // Ver los más nuevos primero

    if (error) {
      console.error('[AppointmentsService] getAllAppointments: ', error);
      return [];
    }

    return this.mapToIAppointments(data);
  }

  /**
   * Obtiene todos los turnos de la tabla 'appointments' de Supabase de un especialista
   * @param userId Id del especialista a obtener los turnos medicos
   * @returns Promise array mapeado a la interfaz IAppointmentData
   */
  public async getAllAppointmentsBySpecialist(userId: string): Promise<IAppointmentData[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select(this.APPOINTMENT_QUERY)
      .eq('specialist_id', userId)
      .order('appointment_date', { ascending: false });

    if (error) {
      console.error('[AppointmentsService] getAllAppointmentsBySpecialist: ', error);
      return [];
    }

    return this.mapToIAppointments(data);
  }

  /**
   * Obtiene todos los turnos de la tabla 'appointments' de Supabase de un paciente
   * @param userId Id del paciente a obtener los turnos medicos
   * @returns Promise array mapeado a la interfaz IAppointmentData
   */
  public async getAllAppointmentsByPatient(userId: string): Promise<IAppointmentData[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select(this.APPOINTMENT_QUERY)
      .eq('patient_id', userId)
      .order('appointment_date', { ascending: false });

    if (error) {
      console.error('[AppointmentsService] getAllAppoinmentsByPatient: ', error);
      return [];
    }
    
    return this.mapToIAppointments(data);
  }

  /**
   * Obtiene la cantidad de pacientes por especialidad
   * @returns Promise<SpecialtyCount[]> array con la especialidad y el conteo
   */
  public async getPatientsCountBySpecialty(): Promise<ISpecialtyCount[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select('specialty, patient_id')
      .not('specialty', 'is', null);

    if (error) throw new Error('[AppointmentService] Error en conteo: ' + error.message);
    if (!data?.length) return [];

    // Uso reduce para agrupar por especialidad y Sets para IDs únicos
    const specialtyMap = data.reduce((acc, item) => {
      const { specialty, patient_id } = item;
      if (!acc[specialty]) acc[specialty] = new Set<string>();
      acc[specialty].add(patient_id);
      return acc;
    }, {} as Record<string, Set<string>>);

    // Convierto a ISpecialtyCount[] directamente
    return Object.entries(specialtyMap)
      .map(([specialty, patientSet]) => ({ specialty, count: patientSet.size }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Obtiene las horas de los turnos reservados (PENDIENTE | ACEPTADO)
   * @param specialistId ID del especialista a buscar los horarios
   * @param dateString Fechas de los turnos
   * @returns Promise<string[]> Array con los turnos reservados
   */
  public async getBookedTimes(specialistId: string, dateString: string): Promise<string[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select('appointment_time')
      .eq('specialist_id', specialistId)
      .eq('appointment_date', dateString)
      .in('appointment_status_id', [AppointmentStatus.PENDIENTE, AppointmentStatus.ACEPTADO]);

    if (error) {
      console.error('[AppointmentsService] Error: ', error.message);
      throw new Error('No se pudieron recuperar los turnos ocupados.');
    }

    if (!data) return [];

    return data.map(item => {
      const time = item.appointment_time;
      if (!time) return '';

      // Divido por ':' y tomo los primeros dos componentes (HH y mm)
      const [hours, minutes] = time.split(':');
      return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
    }).filter(t => t !== ''); // Limpio posibles vacíos
  }

  /**
   * Transforma la respuesta anidada de Supabase al modelo plano IAppointmentData
   */
  private mapToIAppointments(data: any[]): IAppointmentData[] {
    return data.map(item => ({
      id: item.id,
      patientId: item.patient_id,
      patientName: item.patient?.name,
      patientSurname: item.patient?.surname,
      patientDateOfBirth: item.patient?.date_of_birth,
      patientDni: item.patient?.dni,
      patientEmail: item.patient?.email,

      specialistId: item.specialist_id,
      specialistName: item.specialist?.name,
      specialistSurname: item.specialist?.surname,

      specialty: item.specialty,
      appointmentDate: item.appointment_date,
      appointmentTime: item.appointment_time,

      appointmentStatusId: item.appointment_status_id,
      appointmentStatusName: item.appointment_status?.name,

      comments: item.comments,
      rejectionReason: item.rejection_reason,
      cancelReason: item.cancel_reason,

      hasPatientReview: item.has_patient_review || false,
      createdBy: item.created_by,
      createdAt: new Date(item.created_at)
    }));
  }

  /**
   * Actualiza el estado del turno
   * @param appointmentId ID del turno
   * @param newStatusId Nuevo estado a actualizar
   * @param comments Comentarios (es opcional)
   */
  public async updateAppointmentStatus(appointmentId: string, newStatusId: number, comments?: string): Promise<void> {
    // Preparo el objeto de actualización básico
    const updateData: any = {
      appointment_status_id: newStatusId
    };

    // Dependiendo del estado, mapeo el comentario a la columna correcta
    switch (newStatusId) {
      case AppointmentStatus.RECHAZADO:
        updateData.rejection_reason = comments;
        break;
      case AppointmentStatus.CANCELADO:
        updateData.cancel_reason = comments;
        break;
      case AppointmentStatus.REALIZADO:
        updateData.comments = comments;
        break;
    }

    const { error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .update(updateData)
      .eq('id', appointmentId);

    if (error) {
      console.error('[AppointmentsService] Error: ', error);
      throw new Error(`Error al actualizar el estado: ${error.message}`);
    }
  }

  /**
   * Actualiza a TRUE el campo de la encuesta que realiza el paciente
   * @param appointmentId ID del turno
   */
  public async markClinicalReviewAsReviewed(appointmentId: string): Promise<void> {
    const { error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .update({ has_patient_review: true })
      .eq('id', appointmentId);

    if (error) {
      throw new Error('[AppointmentService] Error al marcar como TRUE el campo has_patient_review: ' + error.message);
    }
  }
}
