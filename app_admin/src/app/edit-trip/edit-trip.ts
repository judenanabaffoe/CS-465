import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { describeError } from '../models/api-error';
import { Trip } from '../models/trip';
import { TripDataService } from '../services/trip-data.service';
import { TripForm } from '../trip-form/trip-form';

// Edit trip screen: GET the trip named in the URL, fill the form, PUT the changes.
@Component({
  selector: 'app-edit-trip',
  imports: [TripForm, RouterLink],
  templateUrl: './edit-trip.html'
})
export class EditTrip {
  private readonly tripData = inject(TripDataService);
  private readonly router = inject(Router);
  private readonly code = inject(ActivatedRoute).snapshot.paramMap.get('code') ?? '';

  protected readonly trip = signal<Trip | null>(null);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly fieldErrors = signal<Record<string, string>>({});

  constructor() {
    this.tripData.getTrip(this.code).subscribe({
      next: (trip) => this.trip.set(trip),
      error: (err) => this.loadError.set(describeError(err).message)
    });
  }

  protected save(trip: Trip): void {
    this.saving.set(true);
    this.error.set('');
    this.fieldErrors.set({});
    this.tripData.updateTrip(trip).subscribe({
      next: (saved) => this.router.navigate(['/'], { state: { notice: `${saved.name} was updated.` } }),
      error: (err) => {
        const problem = describeError(err);
        this.error.set(problem.message);
        this.fieldErrors.set(problem.fields);
        this.saving.set(false);
      }
    });
  }

  protected cancel(): void {
    this.router.navigate(['/']);
  }
}
