import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'genre'
})
export class GenrePipe implements PipeTransform {

  /**
   * Devuelve el genero del usuario 'Masculino' | ' Femenino'
   * @param genre Paramtro con el valor del genero 'M' | 'F'
   * @returns 
   */
  transform(genre: string): unknown {
    return genre === 'M' ? 'Masculino' : 'Femenino';
  }

}
