import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';

import { IClinicalReview } from '../../../models/interfaces/clinical-review/iclinical-review';
import { IAppointmentData } from '../../../models/interfaces/appointment/iappointment-data';

@Component({
  selector: 'app-new-clinical-review',
  standalone: false,
  templateUrl: './new-clinical-review.html',
  styleUrl: './new-clinical-review.scss',
})
export class NewClinicalReview {

  // Recibe los datos del turno
  @Input({ required: true }) public appointment!: IAppointmentData;

  // Evento que emito al confirmar la encuesta
  @Output() public result = new EventEmitter<IClinicalReview>();

  // Formulario reactivo para la reseña
  public reviewForm!: FormGroup;

  // Spinner
  public isLoading: boolean = false;

  // Maximos caracteres para el comentario
  public MAX_CHARS: number = 250;

  // Para el estado visual de las estrellas
  public selectedRating: number = 0;

  constructor(private formBuilder: NonNullableFormBuilder) { }

  ngOnInit(): void {
    this.reviewForm = this.formBuilder.group({
      rating: this.formBuilder.control(null, {
        validators: [Validators.required, Validators.min(1), Validators.max(5)],
        updateOn: 'change'
      }),
      comment: this.formBuilder.control('',{
        validators: [Validators.maxLength(this.MAX_CHARS)],
        updateOn: 'change'
      })
    });
  }
  
  /**
   * Getter para el control 'comment'
   */
  public get commentControl() {
    return this.reviewForm.get('comment');
  }

  /**
   * Actualiza la puntuación seleccionada (para las estrellas)
   * @param rating El valor de la estrella seleccionada (1 a 5)
   */
  public setRating(rating: number): void {
    this.selectedRating = rating;
    this.reviewForm.get('rating')?.setValue(rating);
    this.reviewForm.get('rating')?.markAsDirty();
    this.reviewForm.get('rating')?.markAsTouched();
  }

  /**
   * Emite los resultados de la encuesta al componente padre
   */
  public submitReview(): void {
    if (this.reviewForm.invalid) {
      return;
    }

    // Armo el objeto IClinicalReview con los datos del formulario
    const reviewResult: IClinicalReview = {
      isConfirmed: true,
      appointmentId: this.appointment.id!,
      specialistId: this.appointment.specialistId,
      patientId: this.appointment.patientId,
      rating: this.reviewForm.value.rating,
      comment: this.reviewForm.value.comment || null
    };

    this.isLoading = true;
    this.result.emit(reviewResult);
  }

  /**
   * Cierra el modal sin confirmar la encuesta
   */
  public closeReview(): void {
    const reviewResult: IClinicalReview = {
        isConfirmed: false,
        rating: 0,
        comment: null,
        appointmentId: this.appointment.id!,
        specialistId: this.appointment.specialistId,
        patientId: this.appointment.patientId
    };
    this.result.emit(reviewResult);
  }
}
