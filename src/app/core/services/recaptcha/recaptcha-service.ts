import { Injectable } from '@angular/core';

import { ClinicalParamsService } from '../clinical-params/clinical-params-service';

@Injectable({
  providedIn: 'root',
})
export class RecaptchaService {

  constructor(private clinicalParamsService: ClinicalParamsService) { }

  /**
   * Gestiona la visibilidad del badge basándose en la navegación y en la configuración global de la clínica.
   * @returns Promise<void>
   */
  public async updateRecaptchaVisibility(show: boolean): Promise<void> {
    const config = await this.clinicalParamsService.getClinicConfig();
    const badge = document.querySelector('.grecaptcha-badge') as HTMLElement;

    if (!badge) return;

    // Siempre oculto si en la configuración global está DESACTIVADO. Si está ACTIVADO, muestro solo si el parámetro 'show' es true.
    if (config && config.recaptcha_enabled) {
      show ? this.showBadge(badge) : this.hideBadge(badge);
    }
    else {
      this.hideBadge(badge);
    }
  }

  /**
   * Muestra el badge de reCAPTCHA
   * @param element Elemento HTML del badge
   */
  private showBadge(element: HTMLElement): void {
    element.style.visibility = 'visible';
    element.style.opacity = '1';
  }

  /**
   * Oculta el badge de reCAPTCHA
   * @param element Elemento HTML del badge
   */
  private hideBadge(element: HTMLElement): void {
    element.style.visibility = 'hidden';
    element.style.opacity = '0';
  }
}
