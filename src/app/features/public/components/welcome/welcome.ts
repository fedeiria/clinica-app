import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-welcome',
  imports: [RouterLink],
  templateUrl: './welcome.html',
  styleUrl: './welcome.scss',
})
export class Welcome {

  // Obtiene el año actual para mostrarlo en el pie de página
  public currentYear: number = new Date().getFullYear();
}
