import { Injectable } from '@angular/core';
import { SupabaseService } from '../database/supabase/supabase-service';
import { IAppointmentData } from '../../../shared/models/interfaces/appointment/iappointment-data';
import { AppointmentStatus } from '../../../shared/models/enums/appointment/appointment-status';

@Injectable({
  providedIn: 'root',
})
export class AppointmentsService {

  // propiedad para el nombre de la tabla
  private readonly APPOINTMENTS_TABLE = 'appointments';

  // Definimos el select una sola vez
  private readonly APPOINTMENT_QUERY = `
    *,
    appointment_status(name),
    specialist:specialist_id(name, surname),
    patient:patient_id(name, surname, date_of_birth, dni, email)
  `;

  constructor(private supabaseService: SupabaseService) { }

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

      appointmentStatusId: item.appoinment_status_id,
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
}
