import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewClinicalReview } from './new-clinical-review';

describe('NewClinicalReview', () => {
  let component: NewClinicalReview;
  let fixture: ComponentFixture<NewClinicalReview>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewClinicalReview]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewClinicalReview);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
