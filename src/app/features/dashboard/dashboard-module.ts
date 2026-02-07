import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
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
import { Specialties } from './pages/settings/specialties/specialties';
import { Logs } from './pages/settings/logs/logs';
import { OperatingParams } from './pages/settings/operating-params/operating-params';
import { Misc } from './pages/settings/misc/misc';


@NgModule({
  declarations: [
    Appointments,
    Dashboard,
    Logs,
    Misc,
    OperatingParams,
    Profile,
    Settings,
    Specialties,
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
    ReactiveFormsModule,
    SharedModule
  ]
})
export class DashboardModule { }
