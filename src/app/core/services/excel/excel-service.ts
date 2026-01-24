import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Injectable({
  providedIn: 'root',
})
export class ExcelService {

  constructor() { }

  /**
   * Exporta datos JSON a un archivo Excel (.xlsx)
   * @param data Arreglo de objetos con los datos a exportar
   * @param fileName Nombre del archivo (sin extensión)
   * @param sheetName Nombre de la pestaña dentro del Excel
   * @param headers Opcional: Arreglo de filas adicionales para el encabezado (AOA)
   */
  public exportAsExcelFile(data: any[], fileName: string, sheetName: string = 'Datos', headers?: any[][]): void {

    // 1. Creo una hoja de trabajo vacia
    const workSheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet([]);

    // 2. Calculo la posición de inicio de la tabla. Si hay headers, empiezo en la fila N + 1. Si no, en A1.
    const dataOrigin = headers ? `A${headers.length + 1}` : 'A1';

    // 3. Agrego los datos JSON a la hoja vacía especificando el origen
    XLSX.utils.sheet_add_json(workSheet, data, { origin: dataOrigin });

    // 4. Agrego los encabezados (Títulos) en la celda A1
    if (headers && headers.length > 0) {
      XLSX.utils.sheet_add_aoa(workSheet, headers, { origin: 'A1' });
    }

    // 5. Proceso estándar de guardado
    const workBook: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workBook, workSheet, sheetName);

    const excelBuffer: any = XLSX.write(workBook, { bookType: 'xlsx', type: 'array' });
    this.saveAsExcelFile(excelBuffer, fileName);
  }

  /**
   * Guarda el archivo Excel generado
   * @param buffer Datos del archivo
   * @param fileName Nombre del archivo (sin extensión)
   */
  private saveAsExcelFile(buffer: any, fileName: string): void {
    const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8';
    const EXCEL_EXTENSION = '.xlsx';

    const data: Blob = new Blob([buffer], {
      type: EXCEL_TYPE
    });

    saveAs(data, fileName + EXCEL_EXTENSION);
  }
}
