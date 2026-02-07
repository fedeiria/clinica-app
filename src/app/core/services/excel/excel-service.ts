import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Injectable({
  providedIn: 'root',
})
export class ExcelService {

  constructor() { }

  /**
   * Genera y descarga un archivo Excel a partir de los datos proporcionados
   * @param data Los datos a exportar
   * @param fileName El nombre del archivo Excel a crear
   * @param sheetName El nombre de la hoja de trabajo
   * @param headers Los encabezados a incluir en el archivo Excel (opcional)
   */
  public exportAsExcelFile(data: any[], fileName: string, sheetName: string = 'Datos', headers?: any[][]): void {
    
    // 1. PROCESAMIENTO DE DATOS: Fuerza el formato dd/mm/yyyy manual
    const processedData = data.map(item => {
      const newItem = { ...item };
      
      for (const key in newItem) {
        const value = newItem[key];

        // Verifico si es una fecha (objeto Date o string con formato fecha)
        if (value instanceof Date || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))) {
          const date = new Date(value);
          
          // Uso getUTC para ignorar el desvío local de la computadora del usuario
          const day = String(date.getUTCDate()).padStart(2, '0');
          const month = String(date.getUTCMonth() + 1).padStart(2, '0');
          const year = date.getUTCFullYear();
          
          newItem[key] = `${day}/${month}/${year}`;
        }
      }

      return newItem;
    });

    // 2. Creo la hoja de trabajo
    const workSheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet([]);
    const dataOrigin = headers ? `A${headers.length + 1}` : 'A1';

    // 3. Agrego los datos ya procesados como strings formateados
    XLSX.utils.sheet_add_json(workSheet, processedData, { origin: dataOrigin });

    // 4. Agrego encabezados si existen
    if (headers && headers.length > 0) {
      XLSX.utils.sheet_add_aoa(workSheet, headers, { origin: 'A1' });
    }

    // 5. Genero el libro y lo guardo
    const workBook: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workBook, workSheet, sheetName);

    const excelBuffer: any = XLSX.write(workBook, { bookType: 'xlsx', type: 'array' });
    this.saveAsExcelFile(excelBuffer, fileName);
  }

  /**
   * Guarda el archivo con formato Excel
   * @param buffer Los datos en buffer
   * @param fileName El nombre del archivo Excel a crear
   */
  private saveAsExcelFile(buffer: any, fileName: string): void {
    const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8';
    const EXCEL_EXTENSION = '.xlsx';
    const data: Blob = new Blob([buffer], { type: EXCEL_TYPE });

    saveAs(data, fileName + EXCEL_EXTENSION);
  }
}