import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OperatingParams } from './operating-params';

describe('OperatingParams', () => {
  let component: OperatingParams;
  let fixture: ComponentFixture<OperatingParams>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OperatingParams]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OperatingParams);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
