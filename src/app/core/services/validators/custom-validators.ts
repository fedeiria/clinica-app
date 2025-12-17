import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

@Injectable({
  providedIn: 'root',
})
export class CustomValidators {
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
      const errorMessage = { noMatch: 'Las contraseñas no coinciden'};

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
}
