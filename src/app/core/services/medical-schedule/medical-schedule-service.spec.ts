import { TestBed } from '@angular/core/testing';

import { MedicalScheduleService } from './medical-schedule-service';

describe('MedicalScheduleService', () => {
  let service: MedicalScheduleService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MedicalScheduleService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
