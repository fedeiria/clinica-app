import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';
import { IClinicalParams } from '../../../shared/models/interfaces/clinical-params/iclinical-params';

@Injectable({
  providedIn: 'root',
})
export class ClinicalParamsService {
  
  // Propiedad para la tabla 'clinical_params'
  private readonly CLINICAL_PARAMS_TABLE = 'clinical_params';

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Obtiene la configuración operativa de la clínica (ID 1 por defecto)
   */
  public async getClinicConfig(): Promise<IClinicalParams | null> {
    const { data, error } = await this.supabaseService.client
      .from(this.CLINICAL_PARAMS_TABLE)
      .select('opening_time, closing_time, appointment_duration_minutes, business_days, max_appointment_days, recaptcha_enabled, updated_at')
      .eq('id', 1)
      .single();

    if (error) {
      console.error('[getClinicConfig] Error al obtener config: ', error);
      return null;
    }

    return data;
  }

  /**
   * Actualiza los parámetros operativos
   * @param config Objeto parcial con los campos a actualizar
   * @returns Promise<void>
   */
  public async updateClinicConfig(config: Partial<IClinicalParams>): Promise<void> {
    const { error } = await this.supabaseService.client
      .from(this.CLINICAL_PARAMS_TABLE)
      .update({
        ...config,
        updated_at: new Date()
      })
      .eq('id', 1);

    if (error) {
      throw new Error('No se pudo actualizar la configuración: ' + error.message);
    }
  }
}
