import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';

import { ClinicalHistoryService } from '../../../../core/services/clinical-history/clinical-history-service';
import { IClinicalHistoryData } from '../../../models/interfaces/clinical-history/iclinical-history-data';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { PdfService } from '../../../../core/services/pdf/pdf-service';

@Component({
  selector: 'app-clinical-history-detail',
  standalone: false,
  templateUrl: './clinical-history-detail.html',
  styleUrl: './clinical-history-detail.scss'
})
export class ClinicalHistoryDetail implements OnInit {
  
  // Inputs para que la tabla pueda enviarle datos
  @Input() public singleViewMode: boolean = false;
  @Input() public initialData: IClinicalHistoryData[] | null = null;
  @Input() public patientId?: string;
  
  // Evento para cerrar el modal
  @Output() public close = new EventEmitter<void>();

  // Usamos un Signal para mantener la consistencia con tu proyecto
  public history = signal<IClinicalHistoryData[]>([]);
  public isLoading = signal<boolean>(true);

  constructor(private clinicalHistoryService: ClinicalHistoryService, private modalService: ModalService, private pdfService: PdfService) { }

  async ngOnInit(): Promise<void> {
    await this.initializeData();
  }

  /**
   * Decide si cargar desde la base de datos o usar los datos recibidos por Input
   */
  private async initializeData(): Promise<void> {
    // Si vengo de la tabla, ya tengo los datos en initialData
    if (this.initialData && this.initialData.length > 0) {
      this.history.set(this.initialData);
      this.isLoading.set(false);
    } 
    // Si no hay datos iniciales pero hay un patientId (caso desde Perfil)
    else if (this.patientId) {
      await this.loadClinicalHistoryFromDB();
    }
    else {
      this.isLoading.set(false);
      console.warn('[ClinicalHistoryDetail] No se proporcionaron datos ni ID de paciente.');
    }
  }

  /**
   * Carga el historial clínico desde la base de datos usando el patientId
   */
  private async loadClinicalHistoryFromDB(): Promise<void> {
    this.isLoading.set(true);

    try {
      const data = await this.clinicalHistoryService.getClinicalHistoryByPatient(this.patientId!);
      // Ordeno por fecha descendente
      const sortedData = data.sort((a, b) => 
        new Date(b.appointmentDate ?? 0).getTime() - new Date(a.appointmentDate ?? 0).getTime()
      );
      this.history.set(sortedData);
    }
    catch (error) {
      console.error('Error al cargar historial: ', error);

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Ocurrió un error al cargar la historia clínica. Por favor, inténtelo de nuevo más tarde.',
        showConfirmButton: true,
      });
    }
    finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Método para descargar la historia clínica en PDF
   */
  public downloadPDF(data: IClinicalHistoryData): void {
    this.pdfService.generateClinicalHistoryPdf(data);
  }
}