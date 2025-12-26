import { Component } from '@angular/core';
import { Observable } from 'rxjs';

import { IUserProfile } from '../../shared/models/interfaces/user/iuser-profile';
import { UserService } from '../../core/services/user/user-service';
import { AuthService } from '../../core/services/auth/auth-service';
import { Role } from '../../shared/models/enums/role/role';
import { Router } from '@angular/router';
import { ModalService } from '../../core/services/modals/modal-service';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {

  public readonly Role = Role;
  public currentUser$: Observable<IUserProfile | null>;

  constructor(private modalService: ModalService, private router: Router, private userService: UserService, private authService: AuthService) {
    this.currentUser$ = this.userService.currentUser$;
  }

  async logOut() {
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
