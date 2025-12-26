import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AppointmentReason } from './appointment-reason';

describe('AppointmentReason', () => {
  let component: AppointmentReason;
  let fixture: ComponentFixture<AppointmentReason>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppointmentReason]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppointmentReason);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
