import { TestBed } from '@angular/core/testing';

import { ClinicalReviewService } from './clinical-review-service';

describe('ClinicalReviewService', () => {
  let service: ClinicalReviewService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ClinicalReviewService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
