import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxPaginationModule } from 'ngx-pagination';

import { SharedRoutingModule } from './shared-routing-module';
import { RouterLink } from '@angular/router';
import { PageNotFound } from './components/page-not-found/page-not-found';
import { Spinner } from './components/spinner/spinner';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NewUser } from './components/modals/new-user/new-user';
import { AppointmentReason } from './components/modals/appointment-reason/appointment-reason';
import { NewAppointment } from './components/modals/new-appointment/new-appointment';
import { MedicalWorksSchedule } from './components/modals/medical-works-schedule/medical-works-schedule';
import { NewClinicalHistory } from './components/modals/new-clinical-history/new-clinical-history';
import { NewClinicalReview } from './components/modals/new-clinical-review/new-clinical-review';
import { ClinicalHistory } from './components/modals/clinical-history/clinical-history';
import { ClinicalHistoryDetail } from './components/modals/clinical-history-detail/clinical-history-detail';
import { EditProfile } from './components/modals/edit-profile/edit-profile';


@NgModule({
  declarations: [
    AppointmentReason,
    ClinicalHistory,
    ClinicalHistoryDetail,
    EditProfile,
    MedicalWorksSchedule,
    NewAppointment,
    NewClinicalHistory,
    NewClinicalReview,
    NewUser,
    PageNotFound,
    Spinner
  ],
  imports: [
    CommonModule,
    FormsModule,
    NgxPaginationModule,
    ReactiveFormsModule,
    RouterLink,
    SharedRoutingModule
  ],
  exports: [
    AppointmentReason,
    ClinicalHistory,
    ClinicalHistoryDetail,
    EditProfile,
    MedicalWorksSchedule,
    NewAppointment,
    NewClinicalHistory,
    NewClinicalReview,
    NewUser,
    PageNotFound,
    Spinner
  ]
})
export class SharedModule { }
