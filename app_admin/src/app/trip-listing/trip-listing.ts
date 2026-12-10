import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { describeError } from '../models/api-error';
import { Trip } from '../models/trip';
import { TripCard } from '../trip-card/trip-card';
import { TripDataService } from '../services/trip-data.service';

// The admin home page: loads every trip from the API and shows one TripCard each.
@Component({
  selector: 'app-trip-listing',
  imports: [TripCard, RouterLink],
  templateUrl: './trip-listing.html'
})
export class TripListing {
  protected readonly auth = inject(AuthService);
  private readonly tripData = inject(TripDataService);

  protected readonly trips = signal<Trip[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  // "Trip added" / "Trip updated" message handed over by the form screens after they save
  protected readonly notice = signal<string>(
    (inject(Router).getCurrentNavigation()?.extras.state?.['notice'] as string | undefined) ?? ''
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.tripData.getTrips().subscribe({
      next: (trips) => {
        this.trips.set(trips);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(describeError(err).message);
        this.loading.set(false);
      }
    });
  }

  protected delete(trip: Trip): void {
    this.error.set('');
    this.tripData.deleteTrip(trip.code).subscribe({
      next: () => {
        this.trips.update((list) => list.filter((t) => t.code !== trip.code));
        this.notice.set(`${trip.name} was deleted.`);
      },
      error: (err) => this.error.set(describeError(err).message)
    });
  }
}
