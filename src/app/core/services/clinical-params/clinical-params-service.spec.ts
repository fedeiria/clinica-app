import { TestBed } from '@angular/core/testing';

import { ClinicalParamsService } from './clinical-params-service';

describe('ClinicalParamsService', () => {
  let service: ClinicalParamsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ClinicalParamsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
