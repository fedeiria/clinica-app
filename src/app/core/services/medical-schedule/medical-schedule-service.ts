import { Injectable } from '@angular/core';

import { IDaySchedule, IMedicalSchedule } from '../../../shared/models/interfaces/medical-schedule/imedical-schedule';
import { SupabaseService } from '../database/supabase/supabase-service';
import { AppointmentsService } from '../appointments/appointments-service';
import { CustomValidatorService } from '../validators/custom-validator-service';
import { TIME_SLOT_INTERVAL_MINUTES } from '../../../shared/models/constants/clinic_operating_params';

@Injectable({
  providedIn: 'root',
})
export class MedicalScheduleService {
  // Nombre de la tabla en Supabase
  private MEDICAL_SCHEDULE = 'medical_schedule';

  // Array para manejar la agenda medica
  private medicalSchedule: IMedicalSchedule[] | null = null;

  constructor(private appointmetsService: AppointmentsService, private supabaseService: SupabaseService, private customeValidatorService: CustomValidatorService) { }

  /**
   * Obtiene los horarios existentes de un especialista desde la tabla 'medical_schedule' de Supabase
   */
  public async getMedicalSchedule(specialistId: string): Promise<IMedicalSchedule[] | null> {

    try {
      const { data, error } = await this.supabaseService.client
        .from(this.MEDICAL_SCHEDULE)
        .select('*')
        .eq('specialist_id', specialistId);

      if (error) {
        throw new Error('Error al obtener horarios del especialista: ' + error.message);
      }

      if (data) {
        // Mapeo la respuesta de Supabase
        this.medicalSchedule = data.map((item: any) => ({
          id: item.id,
          specialistId: item.specialist_id,
          dayOfWeek: item.day_of_week,
          dayName: item.day_name,
          slots: item.slots,
        }));

        return this.medicalSchedule;
      }
      else {
        return null;
      }
    }
    catch (error) {
      console.error('[MedicalScheduleService] Error al obtener horarios del especialista en Supabase: ', error);
      return null;
    }
  }

  /**
   * Obtiene los horarios disponibles del especialista seleccionado
   * @param specialistId Id del especialista
   * @param dateString Horario consultado
   * @returns Array de string con los horarios disponibles del especialista
   */
  public async getAvailableSpecialistTimes(specialistId: string, dateString: string): Promise<string[]> {
    // 1. Validaciones básicas de fecha (Evito el problema de zona horaria)
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day); // Fecha local exacta
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const maxDate = new Date();
    maxDate.setDate(today.getDate() + 15);
    maxDate.setHours(0, 0, 0, 0);

    const dayOfWeek = date.getDay();

    // Validaciones rápidas antes de ir a la DB
    if (date < today || date > maxDate || dayOfWeek === 0) {
      return [];
    }

    try {
      // 2. PARALELISMO: Lanzo ambas consultas al mismo tiempo. Esto reduce el tiempo de espera a la mitad
      const [schedules, bookedAppointments] = await Promise.all([
        this.getMedicalSchedule(specialistId),
        this.appointmetsService.getBookedTimes(specialistId, dateString)
      ]);

      // 3. Verificaciones de agenda
      if (!schedules || schedules.length === 0) return [];

      const dailySchedule = schedules.find(s => s.dayOfWeek === dayOfWeek);
      
      if (!dailySchedule || !dailySchedule.slots || dailySchedule.slots.length === 0) {
        return [];
      }

      // 4. Filtrado eficiente: Convierto bookedAppointments a Set para búsquedas O(1)
      const finalAvailableSlots: string[] = [];
      const bookedSet = new Set(bookedAppointments);

      dailySchedule.slots.forEach(range => {
        let current = this.customeValidatorService.timeToMinutes(range.start);
        const end = this.customeValidatorService.timeToMinutes(range.end);

        // Recorro los slots en intervalos definidos
        while (current + TIME_SLOT_INTERVAL_MINUTES <= end) {
          const timeString = this.customeValidatorService.minutesToTime(current);

          // Agrego solo si no está reservado
          if (!bookedSet.has(timeString)) {
            finalAvailableSlots.push(timeString);
          }

          current += TIME_SLOT_INTERVAL_MINUTES;
        }
      });

      return finalAvailableSlots;
    }
    catch (error) {
      console.error('[MedicalScheduleService] Error: ', error);
      throw new Error('No se pudieron obtener los horarios disponibles.');
    }
  }

  /**
   * Guarda, actualiza y elimina los horarios de un especialista en la tabla 'medical-schedule' en Supabase
   * @param specialistId El ID del especialista
   * @param schedules Array de IDaySchedule con todos los cambios
   * @returns True si la operación fue exitosa, false si falla
   */
  async saveMedicalSchedule(specialistId: string, schedules: IDaySchedule[]): Promise<boolean> {
    try {

      // Dias para eliminar (inactivos y tienen un scheduleId)
      const schedulesToDelete = schedules.filter(d => !(d as any).isActive && (d as any).scheduleId);

      for (const day of schedulesToDelete) {
        console.log(`[MedicalScheduleService] Eliminando horario ID: ${day.scheduleId}`);

        const { error } = await this.supabaseService.client
          .from(this.MEDICAL_SCHEDULE)
          .delete()
          .eq('id', day.scheduleId);

        if (error) {
          console.error(`Error al eliminar el horario ID ${day.scheduleId}:`, error);
          throw new Error('Error al eliminar horario: ' + error.message);
        }
      }

      // Dias para crear/actualizar (Activos)
      const schedulesToUpsert = schedules.filter(d => (d as any).isActive);

      const dataToUpsert = schedulesToUpsert.map(day => {

        // Objeto base con propiedades de ISChedule
        const baseSchedule = {
          specialist_id: specialistId,
          day_of_week: day.dayOfWeek,
          day_name: day.dayName,
          slots: day.slots
        };

        // Si el horario ya tiene un ID (scheduleId), se usa para actualizar (upsert)
        if (day.scheduleId) {
          return {
            id: day.scheduleId,
            ...baseSchedule
          };
        }
        // Si no tiene ID, se omite el campo 'id'. Supabase lo insertara y generara un nuevo ID.
        else {
          return baseSchedule;
        }
      });

      if (dataToUpsert.length > 0) {
        console.log(`[Supabase] Upsert de ${dataToUpsert.length} horarios...`);

        // Uso upsert para crear o actualizar en una sola llamada
        const { error: upsertError, data: upsertedData } = await this.supabaseService.client
          .from(this.MEDICAL_SCHEDULE)
          .upsert(dataToUpsert, {
            onConflict: 'specialist_id, day_of_week' // Campos para detectar conflictos y actualizar
          })
          .select();

        if (upsertError) {
          console.error('[MedicalScheduleService] Error al realizar el upsert de horarios: ', upsertError);
          throw new Error('Error al upsertar horarios: ' + upsertError.message);
        }
        else {
          // Si el upsert fue exitoso, actualizo el estado local
          console.log(`[Supabase] Upsert exitoso. Registros afectados: ${upsertedData.length}`);

          // Recargo el estado local para reflejar los IDs nuevos (si hubo inserciones)
          await this.getMedicalSchedule(specialistId);
        }
      }

      return true;
    }
    catch (error) {
      console.error('Error general en saveMedicalSchedule: ', error);
      return false;
    }
  }
}
