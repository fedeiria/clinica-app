import { Component, computed, EventEmitter, Input, Output, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { ClinicalHistoryService } from '../../../../core/services/clinical-history/clinical-history-service';
import { IClinicalHistoryData } from '../../../models/interfaces/clinical-history/iclinical-history-data';
import { UserService } from '../../../../core/services/user/user-service';
import { ModalService } from '../../../../core/services/modals/modal-service';
import { PdfService } from '../../../../core/services/pdf/pdf-service';

@Component({
  selector: 'app-clinical-history',
  standalone: false,
  templateUrl: './clinical-history.html',
  styleUrl: './clinical-history.scss',
})
export class ClinicalHistory {

  // ID del paciente para filtrar la historia clínica
  @Input() public patientId?: string;
  
  // Evento para cerrar el modal
  @Output() public close = new EventEmitter<void>();

  // Filtro de busqueda
  public searchText = signal<string>('');

  // Variables para controlar el modal de detalle
  public showDetailModal: boolean = false;
  public selectedHistoryItem: any = null;

  // Array de Historia clínica del paciente
  public patientClinicalHistory = signal<IClinicalHistoryData[]>([]);
  
  // Spinner de carga
  public isLoading = signal<boolean>(false);

  // Paginacion
  public data = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  public page: number = 1;
  public itemsPerPage: number = 10;

  constructor(private clinicalHistoryService: ClinicalHistoryService, private modalService: ModalService, private pdfService: PdfService, private route: ActivatedRoute, private userService: UserService) { }

  async ngOnInit() {
    // Intento obtener el ID de la URL (si existe)
    const idFromRoute = this.route.snapshot.paramMap.get('id');
    
    // Si ninguno existe (caso del paciente en su perfil), uso el del usuario logueado.
    if (idFromRoute) {
      this.patientId = idFromRoute;
    }
    else if (!this.patientId) {
      // Obtengo el ID del usuario actual del servicio de autenticación
      const currentUser = this.userService.getCurrentUserValue();
      this.patientId = currentUser?.id;
    }

    if (this.patientId) {
      await this.loadClinicalHistory(this.patientId);
    }
  }

  /**
   * Carga la historia clínica del paciente desde el servicio
   */
  private async loadClinicalHistory(id: string) {
    this.isLoading.set(true);
    
    try {
      const data = await this.clinicalHistoryService.getClinicalHistoryByPatient(id);
      this.patientClinicalHistory.set(data);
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
   * Filtra la historia clínica según el texto de búsqueda
   */
  public filteredHistory = computed(() => {
    const term = this.searchText().toLowerCase().trim();
    const history = this.patientClinicalHistory();
    
    if (!term) return history;

    return history.filter(item => 
      (item?.specialistName ?? '').toLowerCase().includes(term) ||
      (item?.specialistSurname ?? '').toLowerCase().includes(term) ||
      (item?.specialty ?? '').toLowerCase().includes(term) ||
      (item?.observations ?? '').toLowerCase().includes(term)
    );
  });

  /**
   * Abre el modal de detalle de historia clínica
   * @param item Elemento de historia clínica seleccionado
   */
  public viewClinicalHistoryDetail(item: IClinicalHistoryData): void {
    // Seteo el item seleccionado y abro el modal
    this.selectedHistoryItem = item;
    this.showDetailModal = true;
  }

  /**
   * Método para descargar la historia clínica en PDF
   */
  public downloadPDF(data: IClinicalHistoryData): void {
    this.pdfService.generateClinicalHistoryPdf(data);
  }
}
