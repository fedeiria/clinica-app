import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { Dashboard } from './dashboard';
import { Profile } from './pages/profile/profile';
import { Appointments } from './pages/appointments/appointments';
import { UserManagement } from './pages/user-management/user-management';
import { ClinicalHistory } from '../../shared/components/modals/clinical-history/clinical-history';
import { Statistics } from './pages/statistics/statistics';
import { Settings } from './pages/settings/settings';

const routes: Routes = [
  {
    path: '', // '/dashboard'
    component: Dashboard,

    children: [
      { path: 'profile', component: Profile },
      { path: 'appointments', component: Appointments },
      { path: 'user-management', component: UserManagement },
      { path: 'statistics', component: Statistics },
      
      // CONFIGURACIÓN CON RUTAS HIJAS
      { 
        path: 'settings', 
        component: Settings,
        children: [
          { path: '', redirectTo: 'specialties', pathMatch: 'full' },
          { 
            path: 'specialties', 
            loadComponent: () => import('./pages/settings/specialties/specialties').then(c => c.Specialties) 
          },
          { 
            path: 'operating-params', 
            loadComponent: () => import('./pages/settings/operating-params/operating-params').then(c => c.OperatingParams) 
          },
          { 
            path: 'logs', 
            loadComponent: () => import('./pages/settings/logs/logs').then(c => c.Logs) 
          },
          {
            path: 'misc',
            loadComponent: () => import('./pages/settings/misc/misc').then(c => c.Misc)
          }
        ]
      },

      { path: 'clinical-history', component: ClinicalHistory },
      { path: 'clinical-history/:id', component: ClinicalHistory },
      { path: '', redirectTo: 'profile', pathMatch: 'full' }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DashboardRoutingModule { }
