import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewClinicalHistory } from './new-clinical-history';

describe('NewClinicalHistory', () => {
  let component: NewClinicalHistory;
  let fixture: ComponentFixture<NewClinicalHistory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewClinicalHistory]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewClinicalHistory);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
