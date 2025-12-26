import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxPaginationModule } from 'ngx-pagination';
import { FormsModule } from '@angular/forms';
import { DashboardRoutingModule } from './dashboard-routing-module';
import { Dashboard } from './dashboard';
import { Profile } from './pages/profile/profile';
import { UserManagement } from './pages/user-management/user-management';
import { GenrePipe } from "../../shared/pipes/genre/genre-pipe";
import { DniPipe } from "../../shared/pipes/dni/dni-pipe";
import { SharedModule } from "../../shared/shared-module";
import { Appointments } from './pages/appointments/appointments';


@NgModule({
  declarations: [
    Appointments,
    Dashboard,
    Profile,
    UserManagement
  ],
  imports: [
    CommonModule,
    DashboardRoutingModule,
    GenrePipe,
    DniPipe,
    FormsModule,
    NgxPaginationModule,
    SharedModule
]
})
export class DashboardModule { }
