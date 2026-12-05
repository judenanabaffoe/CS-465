import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MOCK_TRIPS } from '../testing';
import { TripDataService } from '../services/trip-data.service';
import { EditTrip } from './edit-trip';

describe('EditTrip', () => {
  let fixture: ComponentFixture<EditTrip>;
  let api: { getTrip: ReturnType<typeof vi.fn>; updateTrip: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.spyOn>;
  const el = () => fixture.nativeElement as HTMLElement;
  const field = (id: string) => el().querySelector(`#${id}`) as HTMLInputElement;

  async function create() {
    await TestBed.configureTestingModule({
      imports: [EditTrip],
      providers: [
        provideRouter([]),
        { provide: TripDataService, useValue: api },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['code', 'GALR210314']]) } } }
      ]
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EditTrip);
    await fixture.whenStable();
    await fixture.whenStable();
  }

  beforeEach(() => {
    api = { getTrip: vi.fn(() => of(MOCK_TRIPS[0])), updateTrip: vi.fn((t) => of(t)) };
  });

  it('loads the trip named in the URL and fills the form', async () => {
    await create();
    expect(api.getTrip).toHaveBeenCalledWith('GALR210314');
    expect(field('name').value).toBe('Gale Reef');
    expect(field('start').value).toBe('2021-03-14');
    expect(field('perPerson').value).toBe('799');
    expect((el().querySelector('#description') as HTMLTextAreaElement).value).toBe('First paragraph.\n\nSecond paragraph.');
  });

  it('locks the trip code', async () => {
    await create();
    expect(field('code').disabled).toBe(true);
  });

  it('saves the changed values with PUT and returns to the list', async () => {
    await create();
    field('name').value = 'Gale Reef Deluxe';
    field('name').dispatchEvent(new Event('input'));
    field('perPerson').value = '899.5';
    field('perPerson').dispatchEvent(new Event('input'));
    await fixture.whenStable();
    (el().querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const sent = api.updateTrip.mock.calls[0][0];
    expect(sent).toMatchObject({ code: 'GALR210314', name: 'Gale Reef Deluxe', perPerson: 899.5, start: '2021-03-14T08:00:00Z' });
    expect(navigate).toHaveBeenCalledWith(['/'], { state: { notice: 'Gale Reef Deluxe was updated.' } });
  });

  it('shows an error instead of a form when the trip does not exist', async () => {
    api.getTrip.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'No trip with code GALR210314' } })));
    await create();
    expect(el().querySelector('form')).toBeNull();
    expect(el().querySelector('.alert-danger')?.textContent).toContain('No trip with code GALR210314');
  });
});
