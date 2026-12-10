import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { describeError } from '../models/api-error';
import { Trip } from '../models/trip';
import { TripDataService } from '../services/trip-data.service';
import { TripForm } from '../trip-form/trip-form';

// Add trip screen: POST the new trip, then return to the card list.
@Component({
  selector: 'app-add-trip',
  imports: [TripForm],
  templateUrl: './add-trip.html'
})
export class AddTrip {
  private readonly tripData = inject(TripDataService);
  private readonly router = inject(Router);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly fieldErrors = signal<Record<string, string>>({});

  protected save(trip: Trip): void {
    this.saving.set(true);
    this.error.set('');
    this.fieldErrors.set({});
    this.tripData.addTrip(trip).subscribe({
      next: (saved) => this.router.navigate(['/'], { state: { notice: `${saved.name} was added.` } }),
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
