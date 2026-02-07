import { Injectable } from '@angular/core';

import { SupabaseService } from '../database/supabase/supabase-service';
import { ISpecialty } from '../../../shared/models/interfaces/specialty/ispecialty';

@Injectable({
  providedIn: 'root',
})
export class SpecialtyService {

  // Propiedad para la tabla 'logins'
  private readonly SPECIALTIES_TABLE = 'specialties';

  constructor(private supabase: SupabaseService) { }

  /**
   * Obtiene todas las especialidades
   * @returns Promise<ISpecialty[]>
   */
  async getSpecialties(): Promise<ISpecialty[]> {
    const { data, error } = await this.supabase.client
      .from(this.SPECIALTIES_TABLE)
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;

    return data as ISpecialty[];
  }

  /**
   * Crea o actualiza una especialidad
   * @param specialty Especialidad a guardar
   * @returns Promise<ISpecialty[]>
   */
  async saveSpecialty(specialty: ISpecialty): Promise<ISpecialty[]> {
    const { data, error } = await this.supabase.client
      .from(this.SPECIALTIES_TABLE)
      .upsert({
        id: specialty.id, // Si es nulo, Supabase crea uno nuevo
        name: specialty.name,
        description: specialty.description,
        active: specialty.active,
        updated_at: new Date()
      })
      .select();

    if (error) throw error;

    return data;
  }

  /**
   * Cambia el estado activo/inactivo de una especialidad
   * @param id Id de la especialidad
   * @param active Nuevo estado de la especialidad
   */
  async updateStatus(id: string, active: boolean): Promise<void> {
    const { error } = await this.supabase.client
      .from(this.SPECIALTIES_TABLE)
      .update({ active })
      .eq('id', id);

    if (error) throw error;
  }
}
