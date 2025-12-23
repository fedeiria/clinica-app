import { Injectable } from '@angular/core';
import { SupabaseService } from '../database/supabase/supabase-service';
import { IAppointmentData } from '../../../shared/models/interfaces/appointment/iappointment-data';

@Injectable({
  providedIn: 'root',
})
export class AppointmentsService {

  // propiedad para el nombre de la tabla
  private readonly APPOINTMENTS_TABLE = 'appointments';

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Obtiene todos los registros de la tabla 'appointments' para un usuario PACIENTE
   * @param userId id del usuario
   * @returns array con los datos
   */
  public async getAllAppoinmentsByPatient(userId: string): Promise<IAppointmentData[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.APPOINTMENTS_TABLE)
      .select(`
          *,
          appointment_status(name),
          specialist:specialist_id(name, surname),
          patient:patient_id(name, surname, age, dni, email)
      `)
      .eq('patient_id', userId);

    if (error) {
      console.error('[AppoinmentsService]: error en metodo getAllAppointmentsByPatient: ', error);
      return [];
    }

    return this.mapToIAppointments(data);
  }

  /**
   * Mapea los datos de Supabase a la interfaz IAppointmentData
   * @param data Datos a mapear
   * @returns Array mapeado a IAppointmentData
   */
  private mapToIAppointments(data: any[]): IAppointmentData[] {
    if (!data) {
      return [];
    }

    return data.map((item: any) => {

      return {
        id: item.id,
        patientId: item.patient_id,
        patientName: item.patient.name,
        patientSurname: item.patient.surname,
        patientAge: item.patient.age,
        patientDni: item.patient.dni,
        patientEmail: item.patient.email,
        specialistId: item.specialist_id,
        specialistName: item.specialist.name,
        specialistSurname: item.specialist.surname,
        appointmentDate: item.appointment_date,
        appointmentTime: item.appointment_time,
        specialty: item.specialty,
        appointmentStatusId: item.appointment_status_id,
        appointmentStatusName: item.appointment_status.name,
        comments: item.comments,
        hasPatientReview: item.has_patient_review,
        createdBy: item.created_by,
        createdAt: new Date(item.created_at)

      } as IAppointmentData
    });
  }
}
