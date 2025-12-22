import { NgModule } from '@angular/core';
import { AsyncPipe, CommonModule } from '@angular/common';

import { FeaturesRoutingModule } from './features-routing-module';
import { Login } from './auth/components/login/login';
import { Register } from './auth/components/register/register';
import { SharedModule } from '../shared/shared-module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';


@NgModule({
  declarations: [
    Login,
    Register
  ],
  imports: [
    CommonModule,
    FeaturesRoutingModule,
    AsyncPipe,
    FormsModule,
    ReactiveFormsModule,
    SharedModule
  ]
})
export class FeaturesModule { }
