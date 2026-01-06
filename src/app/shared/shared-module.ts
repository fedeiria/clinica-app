import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedRoutingModule } from './shared-routing-module';
import { RouterLink } from '@angular/router';
import { PageNotFound } from './components/page-not-found/page-not-found';
import { Spinner } from './components/spinner/spinner';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NewUser } from './components/modals/new-user/new-user';
import { AppointmentReason } from './components/modals/appointment-reason/appointment-reason';
import { NewAppointment } from './components/modals/new-appointment/new-appointment';
import { MedicalWorksSchedule } from './components/modals/medical-works-schedule/medical-works-schedule';


@NgModule({
  declarations: [
    NewAppointment,
    AppointmentReason,
    MedicalWorksSchedule,
    NewUser,
    PageNotFound,
    Spinner
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    SharedRoutingModule,
    RouterLink
  ],
  exports: [
    NewAppointment,
    AppointmentReason,
    MedicalWorksSchedule,
    NewUser,
    PageNotFound,
    Spinner
  ]
})
export class SharedModule { }
