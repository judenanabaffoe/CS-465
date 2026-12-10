import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MOCK_TRIPS } from '../testing';
import { TripDataService } from '../services/trip-data.service';
import { AddTrip } from './add-trip';

describe('AddTrip', () => {
  let fixture: ComponentFixture<AddTrip>;
  let api: { addTrip: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;
  const el = () => fixture.nativeElement as HTMLElement;

  async function fill(values: Record<string, string>) {
    for (const [id, value] of Object.entries(values)) {
      const input = el().querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
  }
  const validValues = {
    code: 'newt220101', name: 'New Trip', length: '3 nights / 4 days', start: '2022-01-01', resort: 'Palm Cove',
    perPerson: '650.5', image: 'reef3.jpg', description: 'One.\n\nTwo.'
  };
  const submit = () => (el().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));

  beforeEach(async () => {
    api = { addTrip: vi.fn((t) => of(t)) };
    await TestBed.configureTestingModule({
      imports: [AddTrip],
      providers: [provideRouter([]), { provide: TripDataService, useValue: api }]
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(AddTrip);
    await fixture.whenStable();
  });

  it('does not call the API while the form is invalid, and flags the fields', async () => {
    await fill({ code: 'BAD' });
    submit();
    await fixture.whenStable();
    expect(api.addTrip).not.toHaveBeenCalled();
    expect(el().querySelector('#code')?.classList).toContain('is-invalid');
    expect(el().querySelector('#name')?.classList).toContain('is-invalid');
  });

  it('sends a clean Trip to the API and returns to the list with a notice', async () => {
    await fill(validValues);
    submit();
    await fixture.whenStable();
    expect(api.addTrip).toHaveBeenCalledWith({
      code: 'NEWT220101', name: 'New Trip', length: '3 nights / 4 days', start: '2022-01-01T08:00:00Z',
      resort: 'Palm Cove', perPerson: 650.5, image: 'reef3.jpg', description: ['One.', 'Two.']
    });
    expect(navigate).toHaveBeenCalledWith(['/'], { state: { notice: 'New Trip was added.' } });
  });

  it('shows the API validation messages next to the fields and stays on the page', async () => {
    api.addTrip.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { message: 'Trip data is not valid', errors: { image: 'Image must be a .jpg, .jpeg or .png file name' } }
    })));
    await fill(validValues);
    submit();
    await fixture.whenStable();
    expect(navigate).not.toHaveBeenCalled();
    expect(el().querySelector('.alert-danger')?.textContent).toContain('Trip data is not valid');
    expect(el().textContent).toContain('Image must be a .jpg, .jpeg or .png file name');
  });

  it('explains a duplicate code (409)', async () => {
    api.addTrip.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'A trip with that code already exists' } })));
    await fill({ ...validValues, code: MOCK_TRIPS[0].code });
    submit();
    await fixture.whenStable();
    expect(el().querySelector('.alert-danger')?.textContent).toContain('already exists');
  });
});
