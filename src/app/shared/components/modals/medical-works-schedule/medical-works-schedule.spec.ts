import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MedicalWorksSchedule } from './medical-works-schedule';

describe('MedicalWorksSchedule', () => {
  let component: MedicalWorksSchedule;
  let fixture: ComponentFixture<MedicalWorksSchedule>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicalWorksSchedule]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MedicalWorksSchedule);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
