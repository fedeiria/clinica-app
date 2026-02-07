import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { IClinicalParams } from '../../../shared/models/interfaces/clinical-params/iclinical-params';

@Injectable({
  providedIn: 'root',
})
export class CustomValidatorService {

  // Expresion regular para validar formato HH:MM 24 horas
  public TIME_REGEX: RegExp = /^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/;

  // Expresion regular para validar correo electronico
  public EMAIL_REGEX: string = '[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$';

  /**
   * Valida que la contraseñas ingresadas coincidan
   * @returns errorMessage | null
   */
  public confirmPassword(): ValidatorFn {
    return (formGroup: AbstractControl): ValidationErrors | null => {
      const password = formGroup.get('password');
      const repeatPassword = formGroup.get('repeatPassword');
      const errorMessage = { noMatch: 'Las contraseñas no coinciden' };

      if (password?.value !== repeatPassword?.value) {
        formGroup.get('repeatPassword')?.setErrors(errorMessage);
        return errorMessage;
      }
      else {
        formGroup.get('repeatPassword')?.setErrors(null);
        return null;
      }
    }
  }

  /**
   * Devuelve la fecha a formato local
   * @param value Fecha a evaluar y convertir
   * @returns Cadena la fecha local en formato yyyy-mm-dd
   */
  public getDateToLocale(value: Date | null | undefined): string {
    if (!value || !(value instanceof Date)) return '';

    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  /**
   * Validador dinámico basado en la configuración de la base de datos
   * @param config Configuración actual de la clínica (traída desde el servicio)
   * @param dayOfWeek El día de la semana seleccionado (0-6)
   */
  public timeRangeValidator(config: IClinicalParams | null, dayOfWeek: number | null): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      // 1. Si no hay configuración o día, no valido
      if (!config || dayOfWeek === null) return null;

      // 2. Verifico si la clínica abre ese día según el array business_days
      if (!config.business_days?.includes(dayOfWeek)) {
        return { clinicClosed: true };
      }

      const startControl = control.get('start');
      const endControl = control.get('end');

      if (!startControl?.value || !endControl?.value) return null;

      // 3. Convierto límites de la clínica y valores del form a minutos
      const minStartMinutes = this.timeToMinutes(config.opening_time);
      const maxEndMinutes = this.timeToMinutes(config.closing_time);
      const currentStartMinutes = this.timeToMinutes(startControl.value);
      const currentEndMinutes = this.timeToMinutes(endControl.value);

      const errors: ValidationErrors = {};

      // 4. Valido contra el inicio permitido global
      if (currentStartMinutes < minStartMinutes) {
        errors['invalidMinStart'] = {
          requiredMin: config.opening_time,
          actual: startControl.value
        };
      }

      // 5. Valido contra el fin permitido global
      if (currentEndMinutes > maxEndMinutes) {
        errors['invalidMaxEnd'] = {
          requiredMax: config.closing_time,
          actual: endControl.value
        };
      }

      // 6. Validación lógica interna
      if (currentStartMinutes >= currentEndMinutes) {
        errors['invalidRange'] = true;
      }

      return Object.keys(errors).length ? errors : null;
    };
  }

  /**
   * Convierte HH:mm a minutos totales desde la medianoche
   * @param time Hora en formato HH:mm
   * @returns Minutos totales desde la medianoche
   */
  public timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Función auxiliar para convertir minutos totales a "HH:mm"
   * @param totalMinutes Minutos totales desde la medianoche
   * @returns Hora en formato HH:mm
   */
  public minutesToTime(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
}
