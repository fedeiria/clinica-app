import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { CLINIC_OPERATING_HOURS } from '../../../shared/models/constants/clinic_operating_params';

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
  confirmPassword(): ValidatorFn {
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
   * Validador para asegurar que el rango de horas esté dentro de los límites definidos en las constantes
   * @param dayOfWeek El día de la semana (0-6)
   * @return ValidationErrors | null
   */
  public timeRangeValidator(dayOfWeek: number | null): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      // 1. Si no hay día seleccionado, no podemos validar rango
      if (dayOfWeek === null) return null;

      // 2. Obtengo la configuración de la constante para ese día específico
      const config = (CLINIC_OPERATING_HOURS as any)[dayOfWeek];

      // 3. Si la clínica está cerrada ese día (null en la constante)
      if (!config) {
        return { clinicClosed: true };
      }

      const startControl = control.get('start');
      const endControl = control.get('end');

      if (!startControl?.value || !endControl?.value) {
        return null;
      }

      // 4. Convierto a minutos para comparar
      const minStartMinutes = this.timeToMinutes(config.start);
      const maxEndMinutes = this.timeToMinutes(config.end);
      const currentStartMinutes = this.timeToMinutes(startControl.value);
      const currentEndMinutes = this.timeToMinutes(endControl.value);

      const errors: ValidationErrors = {};

      // 5. Valido contra el inicio permitido del día
      if (currentStartMinutes < minStartMinutes) {
        errors['invalidMinStart'] = {
          requiredMin: config.start,
          actual: startControl.value
        };
      }

      // 6. Valido contra el fin permitido del día
      if (currentEndMinutes > maxEndMinutes) {
        errors['invalidMaxEnd'] = {
          requiredMax: config.end,
          actual: endControl.value
        };
      }

      // 7. Validación lógica: la hora de inicio no puede ser mayor o igual a la de fin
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
