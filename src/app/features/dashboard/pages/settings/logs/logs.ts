import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { LoginService } from '../../../../../core/services/login/login-service';
import { ExcelService } from '../../../../../core/services/excel/excel-service';

@Component({
  selector: 'app-logs',
  standalone: false,
  templateUrl: './logs.html',
  styleUrl: './logs.scss'
})
export class Logs implements OnInit {

  // Variables para manejar los logs y el estado de carga
  public logs: any[] = [];

  // Variables para el filtrado y búsqueda
  public filteredLogs: any[] = [];

  // Control de formulario para la búsqueda
  public searchControl = new FormControl('');

  // Indicador de carga
  public isLoading = false;

  // Paginacion
  public data = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  public page: number = 1;
  public itemsPerPage: number = 10;

  constructor(private excelService: ExcelService, private loginService: LoginService) { }

  async ngOnInit(): Promise<void> {
    this.isLoading = true;

    try {
      this.logs = await this.loginService.getLatestLogins(200);
      this.filteredLogs = [...this.logs];
      
      this.searchControl.valueChanges.pipe(
        debounceTime(300),
        distinctUntilChanged()
      ).subscribe(value => this.applyFilter(value || ''));
    }
    finally {
      this.isLoading = false;
    }
  }

  /**
   * Aplica el filtro de búsqueda a los logs
   * @param value Valor de búsqueda
   */
  private applyFilter(value: string): void {
    const term = value.toLowerCase();

    this.filteredLogs = this.logs.filter(log => 
      log.email.toLowerCase().includes(term) || 
      log.fullName.toLowerCase().includes(term) ||
      log.time.toLowerCase().includes(term)
    );
  }

  /**
   * Exporta los logs filtrados a un archivo Excel
   */
  public exportToExcel(): void {
    const dataToExport = this.filteredLogs.map(log => ({
      'Fecha y Hora': log.time,
      'Usuario': log.fullName,
      'Email': log.email,
      'Navegador / Sistema': log.userAgent
    }));

    const headers = [['REPORTE DE ACCESOS AL SISTEMA']];
    this.excelService.exportAsExcelFile(dataToExport, 'Logs_Accesos_Clinica', 'Logins', headers);
  }
}