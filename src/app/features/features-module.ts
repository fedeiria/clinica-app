import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { FeaturesRoutingModule } from './features-routing-module';
import { Login } from './auth/components/login/login';
import { Register } from './auth/components/register/register';
import { Spinner } from '../shared/components/spinner/spinner';
import { SharedModule } from '../shared/shared-module';
import { ReactiveFormsModule } from '@angular/forms';


@NgModule({
  declarations: [
    Login,
    Register
  ],
  imports: [
    CommonModule,
    FeaturesRoutingModule,
    ReactiveFormsModule,
    SharedModule
  ]
})
export class FeaturesModule { }
