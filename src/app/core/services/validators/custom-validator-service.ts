import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

@Injectable({
  providedIn: 'root',
})
export class CustomValidatorService {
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
}
