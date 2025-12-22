import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'dni'
})
export class DniPipe implements PipeTransform {

  transform(value: string | number | undefined | null): string {
    if (!value) return '';

    // Conviero a string y quito cualquier carácter que no sea número
    const dniStr = value.toString().replace(/\D/g, '');

    // Aplico formato con puntos usando una expresión regular que agrega un punto antes de cada grupo de 3 dígitos empezando desde el final
    return dniStr.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

}
