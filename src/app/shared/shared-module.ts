import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedRoutingModule } from './shared-routing-module';
import { RouterLink } from '@angular/router';
import { PageNotFound } from './components/page-not-found/page-not-found';
import { Spinner } from './components/spinner/spinner';


@NgModule({
  declarations: [
    PageNotFound,
    Spinner
  ],
  imports: [
    CommonModule,
    SharedRoutingModule,
    RouterLink
  ],
  exports: [
    PageNotFound,
    Spinner
  ]
})
export class SharedModule { }
