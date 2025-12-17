import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { UserService } from '../../../core/services/user/user-service';

@Component({
  selector: 'app-page-not-found',
  standalone: false,
  templateUrl: './page-not-found.html',
  styleUrl: './page-not-found.scss',
})
export class PageNotFound {

  constructor(private router: Router, private userService: UserService) { }

  public navigateBack(): void {
    if (this.userService.isLoggedIn()) {
      this.router.navigate(['/dashboard/profile']);
    }
    else {
      this.router.navigate(['/']);
    }
  }
}
