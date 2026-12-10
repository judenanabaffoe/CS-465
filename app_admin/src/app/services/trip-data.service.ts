import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api.config';
import { Trip } from '../models/trip';

// All HTTP traffic to the Express API goes through this one service.
//   getTrips    GET    /api/trips
//   getTrip     GET    /api/trips/:code
//   addTrip     POST   /api/trips
//   updateTrip  PUT    /api/trips/:code
//   deleteTrip  DELETE /api/trips/:code
@Injectable({ providedIn: 'root' })
export class TripDataService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private url(code?: string): string {
    return code ? `${this.base}/trips/${encodeURIComponent(code)}` : `${this.base}/trips`;
  }

  getTrips(): Observable<Trip[]> {
    return this.http.get<Trip[]>(this.url());
  }

  getTrip(code: string): Observable<Trip> {
    return this.http.get<Trip>(this.url(code));
  }

  addTrip(trip: Trip): Observable<Trip> {
    return this.http.post<Trip>(this.url(), trip);
  }

  updateTrip(trip: Trip): Observable<Trip> {
    return this.http.put<Trip>(this.url(trip.code), trip);
  }

  deleteTrip(code: string): Observable<void> {
    return this.http.delete<void>(this.url(code));
  }
}
