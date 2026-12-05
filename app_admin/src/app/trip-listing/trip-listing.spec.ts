import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MOCK_TRIPS } from '../testing';
import { TripDataService } from '../services/trip-data.service';
import { TripListing } from './trip-listing';

describe('TripListing', () => {
  let fixture: ComponentFixture<TripListing>;
  let api: { getTrips: ReturnType<typeof vi.fn>; deleteTrip: ReturnType<typeof vi.fn> };
  const el = () => fixture.nativeElement as HTMLElement;
  const cards = () => el().querySelectorAll('app-trip-card');

  async function create() {
    await TestBed.configureTestingModule({
      imports: [TripListing],
      providers: [provideRouter([]), { provide: TripDataService, useValue: api }]
    }).compileComponents();
    fixture = TestBed.createComponent(TripListing);
    await fixture.whenStable();
  }

  beforeEach(() => {
    api = { getTrips: vi.fn(() => of(MOCK_TRIPS)), deleteTrip: vi.fn(() => of(undefined)) };
  });

  it('shows one card per trip the API returns', async () => {
    await create();
    expect(api.getTrips).toHaveBeenCalledTimes(1);
    expect(cards().length).toBe(2);
    expect(el().textContent).toContain("Dawson's Reef");
  });

  it('says so when there are no trips', async () => {
    api.getTrips.mockReturnValue(of([]));
    await create();
    expect(cards().length).toBe(0);
    expect(el().textContent).toContain('There are no trips yet');
  });

  it('shows the API error and offers to try again', async () => {
    api.getTrips.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await create();
    expect(el().querySelector('.alert-danger')?.textContent).toContain('Cannot reach the API server');
    api.getTrips.mockReturnValue(of(MOCK_TRIPS));
    (el().querySelector('.alert-danger button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(cards().length).toBe(2);
    expect(el().querySelector('.alert-danger')).toBeNull();
  });

  it('deletes through the API and removes the card', async () => {
    await create();
    (el().querySelector('.delete-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    (el().querySelector('.confirm-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(api.deleteTrip).toHaveBeenCalledWith('GALR210314');
    expect(cards().length).toBe(1);
    expect(el().querySelector('.alert-success')?.textContent).toContain('Gale Reef was deleted');
  });

  it('keeps the card and shows the error when the delete fails', async () => {
    api.deleteTrip.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'No trip with code GALR210314' } })));
    await create();
    (el().querySelector('.delete-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    (el().querySelector('.confirm-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(cards().length).toBe(2);
    expect(el().querySelector('.alert-danger')?.textContent).toContain('No trip with code GALR210314');
  });
});
