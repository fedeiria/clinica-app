import { Injectable } from '@angular/core';

import { IClinicalReview } from '../../../shared/models/interfaces/clinical-review/iclinical-review';
import { SupabaseService } from '../database/supabase/supabase-service';

@Injectable({
  providedIn: 'root',
})
export class ClinicalReviewService {
  // Propiedad para la tabla de Supabase
  private readonly REVIEWS_TABLE = 'reviews';

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Guarda una nueva reseña en la tabla 'reviews' de Supabase
   * @param reviewData los datos de la reseña
   */
  public async saveReview(reviewData: IClinicalReview): Promise<void> {

    const { error } = await this.supabaseService.client
      .from(this.REVIEWS_TABLE)
      .insert({
        appointment_id: reviewData.appointmentId,
        specialist_id: reviewData.specialistId,
        patient_id: reviewData.patientId,
        rating: reviewData.rating,
        comment: reviewData.comment || null
      });

    if (error) {
      console.error('[reviewService] Error al guardar la reseña: ', error);
      throw new Error('No se pudo guardar la reseña.');
    }
  }

  /**
   * Obtiene una reseña por ID de turno.
   * @param appointmentId ID del turno
   * @returns La reseña correspondiente al turno o null si no existe
   */
  public async getReviewByAppointment(appointmentId: string): Promise<IClinicalReview | null> {
    const { data, error } = await this.supabaseService.client
      .from(this.REVIEWS_TABLE)
      .select('*')
      .eq('appointment_id', appointmentId)
      .maybeSingle();

    if (error) {
      console.error('[reviewService] Error técnico al obtener la reseña: ', error);
      return null;
    }

    // Si no existe la reseña, data será null (gracias a maybeSingle)
    if (!data) return null;

    // Mapeo limpio
    return {
      isConfirmed: true,
      appointmentId: data.appointment_id,
      specialistId: data.specialist_id,
      patientId: data.patient_id,
      rating: data.rating,
      comment: data.comment,
      createdAt: data.created_at,
    };
  }
}
