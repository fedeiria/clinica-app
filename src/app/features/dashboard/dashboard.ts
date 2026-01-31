import { Component } from '@angular/core';
import { filter, Observable } from 'rxjs';

import { IUserProfile } from '../../shared/models/interfaces/user/iuser-profile';
import { UserService } from '../../core/services/user/user-service';
import { AuthService } from '../../core/services/auth/auth-service';
import { Role } from '../../shared/models/enums/role/role';
import { NavigationEnd, Router } from '@angular/router';
import { ModalService } from '../../core/services/modals/modal-service';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {

  // Roles
  public readonly Role = Role;

  // Observable para usuario actual
  public currentUser$: Observable<IUserProfile | null>;

  // Manejo del submenu de opciones
  public isAdminMenuOpen: boolean = false;

  constructor(private modalService: ModalService, private router: Router, private userService: UserService, private authService: AuthService) {
    this.currentUser$ = this.userService.currentUser$;
  }

  ngOnInit(): void {
    this.checkActiveRoute();

    // Escucha cambios de ruta para abrirlo automáticamente si navega vía código
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.checkActiveRoute();
    });
  }

  /**
   * Verifica si la URL actual pertenece a la sección de administración
   */
  private checkActiveRoute(): void {
    const currentUrl = this.router.url;

    // Si la URL contiene alguna de las rutas hijas de administración, abro el menú
    if (currentUrl.includes('user-management') || currentUrl.includes('settings')) {
      this.isAdminMenuOpen = true;
    }
  }

  /**
   * Maneja la apertura y cierre del submenu del sidebar
   */
  toggleAdminMenu(): void {
    this.isAdminMenuOpen = !this.isAdminMenuOpen;
  }

  /**
   * Maneja el cierre de sesión
   */
  async logOut(): Promise<void> {
    try {
      await this.authService.signOut();
      this.router.navigate(['/login']);
    }
    catch (error) {
      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Se produjo un error al cerrar la sesión. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
  }
}
