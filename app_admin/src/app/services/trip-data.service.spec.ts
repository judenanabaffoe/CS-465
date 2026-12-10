import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api.config';
import { MOCK_TRIPS } from '../testing';
import { TripDataService } from './trip-data.service';

describe('TripDataService', () => {
  let service: TripDataService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }]
    });
    service = TestBed.inject(TripDataService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('GET /api/trips returns the list', () => {
    let result: unknown;
    service.getTrips().subscribe((t) => (result = t));
    const req = http.expectOne('/api/trips');
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_TRIPS);
    expect(result).toEqual(MOCK_TRIPS);
  });

  it('GET /api/trips/:code returns one trip', () => {
    let result: unknown;
    service.getTrip('GALR210314').subscribe((t) => (result = t));
    const req = http.expectOne('/api/trips/GALR210314');
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_TRIPS[0]);
    expect(result).toEqual(MOCK_TRIPS[0]);
  });

  it('POST /api/trips sends the new trip as the body', () => {
    service.addTrip(MOCK_TRIPS[0]).subscribe();
    const req = http.expectOne('/api/trips');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(MOCK_TRIPS[0]);
    req.flush(MOCK_TRIPS[0], { status: 201, statusText: 'Created' });
  });

  it('PUT /api/trips/:code sends the changes to that trip', () => {
    const changed = { ...MOCK_TRIPS[0], name: 'Renamed' };
    service.updateTrip(changed).subscribe();
    const req = http.expectOne('/api/trips/GALR210314');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.name).toBe('Renamed');
    req.flush(changed);
  });

  it('DELETE /api/trips/:code removes that trip', () => {
    service.deleteTrip('GALR210314').subscribe();
    const req = http.expectOne('/api/trips/GALR210314');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
