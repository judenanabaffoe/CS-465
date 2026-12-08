import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGE_BASE_URL } from '../api.config';
import { Trip } from '../models/trip';

// One trip, shown as a card. It only displays data and reports what the user clicked;
// the list component decides what to do about it (reusable, no API calls in here).
@Component({
  selector: 'app-trip-card',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './trip-card.html',
  styleUrl: './trip-card.css'
})
export class TripCard {
  readonly trip = input.required<Trip>();
  // false when logged out: the card then shows no Edit or Delete
  readonly canEdit = input(false);
  readonly deleteRequested = output<Trip>();

  protected readonly imageBase = inject(IMAGE_BASE_URL);
  // Delete asks "are you sure?" inside the card instead of a browser pop-up.
  protected readonly confirming = signal(false);

  protected confirmDelete(): void {
    this.confirming.set(false);
    this.deleteRequested.emit(this.trip());
  }
}
