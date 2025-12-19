import { Component, Input } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

import { IModalMessage } from '../../../models/interfaces/modal/imodal-message';

@Component({
  selector: 'app-info-modal',
  standalone: false,
  templateUrl: './info-modal.html',
  styleUrl: './info-modal.scss',
})
export class InfoModal {

  constructor(public activeModal: NgbActiveModal) { }

  // Recibo los datos que se envian desde el servicio
  @Input() data!: IModalMessage;

  /**
   * Llama al servicio para cerrar el modal
   */
  public confirm(): void {
    this.activeModal.close(true);
  }

  /**
   * Llama al servicio para cerrar el modal sin retornar nada
   */
  public dismiss(): void {
    this.activeModal.dismiss('Cancelado por el usuario');
  }
}
