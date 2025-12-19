import { Injectable } from '@angular/core';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';

import { IModalMessage } from '../../../shared/models/interfaces/modal/imodal-message';
import { InfoModal } from '../../../shared/components/modals/info-modal/info-modal';

@Injectable({
  providedIn: 'root',
})
export class ModalService {
  constructor(private ngbModalService: NgbModal) { }

  /**
   * Muestra un modal al usuario
   * @param data informacion del componente
   * @returns Promise<any>
   */
  showConfirmationModalMessage(data: IModalMessage): Promise<any> {
    // Abro el modal usando el componente
    const modalRef: NgbModalRef = this.ngbModalService.open(InfoModal, { centered: true });

    // Inyecto los datos al componente actual mediante @Input
    modalRef.componentInstance.data = data;

    // Retorno como promesa
    return modalRef.result;
  }
}
