import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { Dashboard } from './dashboard';
import { Profile } from './pages/profile/profile';
import { Appointments } from './pages/appointments/appointments';
import { UserManagement } from './pages/user-management/user-management';

const routes: Routes = [
  {
    path: '', // '/dashboard'
    component: Dashboard, // El layout con el Sidebar y el <router-outlet>

    children: [
      {
        path: 'profile',
        component: Profile
      },
      {
        path: 'appointments',
        component: Appointments
      },
      {
        path: 'user-management',
        component: UserManagement
      },
      {
        path: '',
        redirectTo: 'profile',
        pathMatch: 'full'
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DashboardRoutingModule { }
