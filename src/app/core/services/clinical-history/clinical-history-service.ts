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
     * @param clinicalHistory objeto a insertar
     * @returns error o ID de la historia clinica insertada
     */
    public async saveClinicalHistory(clinicalHistoryData: IClinicalHistoryData): Promise<string> {
  
      // ignono 'isConfirmed' al insertar el objeto
      const { isConfirmed, ...dataToInsert } = clinicalHistoryData;
  
      const supabasePayload = {
        appointment_id: clinicalHistoryData.appointmentId,
        specialist_id: clinicalHistoryData.specialistId,
        patient_id: clinicalHistoryData.patientId,
        height: clinicalHistoryData.height,
        weight: clinicalHistoryData.weight,
        temperature: clinicalHistoryData.temperature,
        blood_pressure: clinicalHistoryData.bloodPressure,
        observations: clinicalHistoryData.observations,
        dynamic_data: clinicalHistoryData.dynamicData
      }
  
      const { data, error } = await this.supabaseService.client
        .from(this.CLINICAL_HISTORY_TABLE)
        .insert(supabasePayload)
        .select('id');
  
      if (error) {
        console.error('[ClinicalHistoryService] error al insertar historia clinica: ', error);
        throw new Error(`Error al guardar la Historia Clinica: ${error.message}`);
      }
  
      return data[0].id;
    }
}
