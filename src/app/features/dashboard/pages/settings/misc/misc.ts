import { ChangeDetectorRef, Component, OnInit } from '@angular/core';

import { RecaptchaService } from '../../../../../core/services/recaptcha/recaptcha-service';
import { ClinicalParamsService } from '../../../../../core/services/clinical-params/clinical-params-service';
import { ModalService } from '../../../../../core/services/modals/modal-service';

@Component({
  selector: 'app-misc',
  standalone: false,
  templateUrl: './misc.html',
  styleUrl: './misc.scss',
})
export class Misc implements OnInit {

  // Estado de carga para deshabilitar el toggle mientras se procesa el cambio
  public isLoading: boolean = false;

  // Estado del toggle de reCAPTCHA, se inicializa en false por defecto
  public isRecaptchaEnabled: boolean = false;

  constructor(private changeDetectorRef: ChangeDetectorRef, private clinicalParamsService: ClinicalParamsService, private modalService: ModalService, private recaptchaService: RecaptchaService) { }

  ngOnInit(): void {
    this.loadRecaptchaConfig();
  }
  
  /**
   * Carga la configuración de reCAPTCHA desde el servicio de parámetros clínicos.
   * @returns Promise<void>
   */
  private async loadRecaptchaConfig(): Promise<void> {
    try {
      this.isLoading = true;
      const config = await this.clinicalParamsService.getClinicConfig();

      if (config && config.recaptcha_enabled !== undefined) {
        this.isRecaptchaEnabled = config.recaptcha_enabled;

        // Aunque esté habilitado en la DB, en la sección 'Misc' lo oculto.
        await this.recaptchaService.updateRecaptchaVisibility(false);
      }
    }
    catch (error) {
      console.error('[Misc] Error al cargar la configuración de reCAPTCHA: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo cargar la configuración de reCAPTCHA. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
      this.changeDetectorRef.detectChanges(); // Fuerzo la actualización de la vista después de cargar la configuración
    }
  }

  /**
   * Maneja el cambio de estado del toggle de reCAPTCHA.
   * Actualiza la visibilidad del badge y persiste la configuración.
   */
  public async onRecaptchaToggleChange(): Promise<void> {
    try {
      this.isLoading = true;

      // 1. Aunque esté habilitado en la DB, en la sección 'Misc' lo oculto.
      await this.recaptchaService.updateRecaptchaVisibility(false);

      // 2. Persisto el cambio en la base de datos a través del servicio de parámetros
      await this.clinicalParamsService.updateClinicConfig({
        recaptcha_enabled: this.isRecaptchaEnabled
      });

      // 3. Notifico al usuario del éxito
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: `reCAPTCHA ${this.isRecaptchaEnabled ? 'activado satisfactoriamente' : 'desactivado satisfactoriamente'}.`,
        showConfirmButton: true
      });
    }
    catch (error) {
      console.error('[Misc] Error al cambiar reCAPTCHA: ', error);
      
      // Revierto el toggle en la interfaz si falló la persistencia
      this.isRecaptchaEnabled = !this.isRecaptchaEnabled;

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'No se pudo guardar la configuración. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
    finally {
      this.isLoading = false;
      this.changeDetectorRef.detectChanges(); // Fuerzo la actualización de la vista
    }
  }
}
