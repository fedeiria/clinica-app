import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';
import { IClinicalHistoryData } from '../../../shared/models/interfaces/clinical-history/iclinical-history-data';

@Injectable({
  providedIn: 'root',
})
export class ClinicalHistoryService {
  // propiedad para el nombre de la tabla en Supabase
  private readonly CLINICAL_HISTORY_TABLE = 'clinical_histories';

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Inserta un registro en la tabla 'clinical_histories' con los datos de la historia clinica del paciente
   * @param clinicalHistoryData Objeto a insertar
   * @returns ID del registro insertado
   */
  public async saveClinicalHistory(clinicalHistoryData: IClinicalHistoryData): Promise<string> {

    const supabasePayload = {
      appointment_id: clinicalHistoryData.appointmentId,
      specialist_id: clinicalHistoryData.specialistId,
      patient_id: clinicalHistoryData.patientId,
      height: clinicalHistoryData.height,
      weight: clinicalHistoryData.weight,
      temperature: clinicalHistoryData.temperature,
      blood_pressure: clinicalHistoryData.bloodPressure,
      observations: clinicalHistoryData.observations,
    }

    const { data, error } = await this.supabaseService.client
      .from(this.CLINICAL_HISTORY_TABLE)
      .insert(supabasePayload)
      .select('id')
      .single();

    if (error) {
      console.error('[ClinicalHistoryService] error al insertar historia clinica: ', error);
      throw new Error(`Error al guardar la Historia Clinica: ${error.message}`);
    }

    return data.id;
  }

  /**
   * Obtiene las historias clinicas del paciente por ID de paciente
   * @param patientId ID del paciente
   * @param specialistId ID del especialista (opcional)
   * @returns Promise<IClinicalHistoryData[]>
   */
  public async getClinicalHistoryByPatient(patientId: string, specialistId?: string): Promise<IClinicalHistoryData[]> {
    let query = this.supabaseService.client
      .from(this.CLINICAL_HISTORY_TABLE)
      .select(`id, height, weight, temperature, blood_pressure, observations, created_at, appointment_id, patient_id, specialist_id,
            appointment:appointment_id (appointment_date, appointment_time, specialty),
            specialist:specialist_id (name, surname),
            patient: patient_id (name, surname)`)
      .eq('patient_id', patientId);

      // Filtro opcional por Specialist ID
      if(specialistId) {
        query = query.eq('specialist_id', specialistId);
      }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('[ClinicalHistoryService] error en metodo getClinicalHistoryByPatient: ', error);
      throw new Error(`Error al obtener la historia clinica del paciente: ${error.message}`);
    }

    return this.mapToIClinicalHistoryData(data as any[]);
  }

  /**
   * Obtiene la historia clinica del paciente por ID de turno
   * @param appointmentId ID del turno
   * @returns Promise<IClinicalHistoryData[]>
   */
  public async getClinicalHistoryByAppointment(appointmentId: string): Promise<IClinicalHistoryData[]> {
    let query = this.supabaseService.client
      .from(this.CLINICAL_HISTORY_TABLE)
      .select(`id, height, weight, temperature, blood_pressure, observations, created_at, appointment_id, patient_id, specialist_id,
            appointment:appointment_id (appointment_date, appointment_time, specialty),
            specialist:specialist_id (name, surname),
            patient: patient_id (name, surname)`)
      .eq('appointment_id', appointmentId);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('[ClinicalHistoryService] error en metodo getClinicalHistoryByAppointmentId: ', error);
      throw new Error(`Error al obtener la historia clinica del paciente: ${error.message}`);
    }

    return this.mapToIClinicalHistoryData(data as any[]);
  }

  /**
   * Metodo de mapeo centralizado: Convierte datos de Supabase a IClinicalHistoryData
   */
  private mapToIClinicalHistoryData(data: any[]): IClinicalHistoryData[] {
    if (!data) return [];

    return data.map((item: any) => ({
      
      // Datos base
      id: item.id,
      appointmentId: item.appointment_id,
      specialistId: item.specialist_id,
      patientId: item.patient_id, 
      
      // Datos clinicos
      height: item.height,
      weight: item.weight,
      temperature: item.temperature,
      bloodPressure: item.blood_pressure,
      observations: item.observations,
      createdAt: item.created_at,
      appointmentDate: item.appointment?.appointment_date,
      appointmentTime: item.appointment?.appointment_time,
      specialty: item.appointment?.specialty,
      
      // Nombres y Apellidos paciente / especialista
      patientName: item.patient?.name,
      patientSurname: item.patient?.surname,
      specialistName: item.specialist?.name,
      specialistSurname: item.specialist?.surname

    } as IClinicalHistoryData));
  }
}
