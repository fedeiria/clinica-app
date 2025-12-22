import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'searchText'
})
export class SearchTextPipe implements PipeTransform {

  /**
   * Formatea una cadena de fecha a 'DD/MM' si tiene el formato YYYY-MM-DD
   * @param dateString La cadena de fecha
   * @returns La fecha formateada o null si no es una fecha
   */
  private getFormattedDateStrings(dateString: string): string[] {
    // patron para verificar formatos de fecha comunes (ej. YYYY-MM-DD o YYYY-MM-DDTHH:mm)
    const dateRegex = /^\d{4}-\d{2}-\d{2}/;
    const formattedDates: string[] = [];

    if (dateString && typeof dateString === 'string' && dateRegex.test(dateString)) {
      try {
        // Solo traigo la subcadena dd-mm-yyyy
        const parts = dateString.substring(0, 10).split('-');
        
        if (parts.length === 3) {
          const year = parts[0];
          const month = parts[1];
          const day = parts[2];

          // Agrego busqueda parcial dd/mm
          formattedDates.push(`${day}/${month}`);

          // Agrego busqueda completa dd/mm/yyyy
          formattedDates.push(`${day}/${month}/${year}`);
        }
      }
      catch (e) { }
    }

    return formattedDates;
  }

  /**
   * Filtra texto en base a un string
   * @param items Array de datos
   * @param searchText Texto a filtrar
   * @returns Array con los datos filtrados
   */
  transform(items: any[], searchText: string): any[] {
    if (!items || !searchText) {
      return items;
    }

    searchText = searchText.toLowerCase().trim();

    // Obtengo todos los valores del objeto item y mapeo cada valor a una cadena de texto a minusculas
    return items.filter((item) => {
      const searchStringArray = Object.values(item)
        .map(value => {
          if (value ===  null || typeof value === 'undefined') { return '' }

          let stringValue: string = '';

          if (typeof value === 'object') {
            stringValue = Object.values(value).join(' ');
          }
          else {
            stringValue = String(value);
          }

          const formattedDates = this.getFormattedDateStrings(stringValue);

          // Si es una fecha valida, agrego el formato 'dd/mm/yyyy' a la cadena, ejemplo: "17/11/2025 o 17/11"
          if (formattedDates.length > 0) {
            stringValue = `${stringValue} ${formattedDates.join(' ')}`;
          }

          return stringValue;
        }).join(' ');

      // Uno todo y lo paso a minusculas
      const finalSearchString = searchStringArray.toLowerCase();

      // Verifico si la cadena de busqueda esta incluida en la cadena combinada del item 
      return finalSearchString.includes(searchText);
    });
  }
}