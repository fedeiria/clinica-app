import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';

import { DashboardRoutingModule } from './dashboard-routing-module';
import { Dashboard } from './dashboard';
import { Profile } from './pages/profile/profile';
import { UserManagement } from './pages/user-management/user-management';
import { GenrePipe } from "../../shared/pipes/genre/genre-pipe";
import { DniPipe } from "../../shared/pipes/dni/dni-pipe";
import { SharedModule } from "../../shared/shared-module";
import { Appointments } from './pages/appointments/appointments';
import { Statistics } from './pages/statistics/statistics';
import { Settings } from './pages/settings/settings';


@NgModule({
  declarations: [
    Appointments,
    Dashboard,
    Profile,
    Settings,
    Statistics,
    UserManagement
  ],
  imports: [
    BaseChartDirective,
    CommonModule,
    DashboardRoutingModule,
    DniPipe,
    FormsModule,
    GenrePipe,
    NgxPaginationModule,
    SharedModule
  ]
})
export class DashboardModule { }
