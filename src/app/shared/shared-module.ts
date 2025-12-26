import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedRoutingModule } from './shared-routing-module';
import { RouterLink } from '@angular/router';
import { PageNotFound } from './components/page-not-found/page-not-found';
import { Spinner } from './components/spinner/spinner';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NewUser } from './components/modals/new-user/new-user';
import { AppointmentReason } from './components/modals/appointment-reason/appointment-reason';


@NgModule({
  declarations: [
    AppointmentReason,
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
    AppointmentReason,
    NewUser,
    PageNotFound,
    Spinner
  ]
})
export class SharedModule { }
