import { Component, computed, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Trip } from '../models/trip';

const CODE = /^[A-Za-z]{4}\d{6}$/;
const IMAGE = /\.(jpe?g|png)$/i;

// The form shared by Add trip and Edit trip. It turns what is typed into a Trip
// and reports it; the screen that owns it does the saving.
@Component({
  selector: 'app-trip-form',
  imports: [ReactiveFormsModule],
  templateUrl: './trip-form.html'
})
export class TripForm {
  readonly trip = input<Trip | null>(null);                      // set when editing
  readonly saving = input(false);
  readonly serverErrors = input<Record<string, string>>({});     // 400 messages from the API
  readonly submitLabel = input('Save');
  readonly submitted = output<Trip>();
  readonly cancelled = output<void>();

  protected readonly editing = computed(() => this.trip() !== null);
  protected readonly images = ['reef1.jpg', 'reef2.jpg', 'reef3.jpg'];

  protected readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(CODE)] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)] }),
    length: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    start: new FormControl('', { nonNullable: true, validators: [Validators.required] }), // yyyy-mm-dd
    resort: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    perPerson: new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(0)] }),
    image: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(IMAGE)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] })
  });

  constructor() {
    // Fill the form when a trip arrives (edit) and lock the code: it identifies the trip.
    effect(() => {
      const trip = this.trip();
      if (!trip) return;
      this.form.patchValue({
        code: trip.code,
        name: trip.name,
        length: trip.length,
        start: trip.start.slice(0, 10),
        resort: trip.resort,
        perPerson: trip.perPerson,
        image: trip.image,
        description: trip.description.join('\n\n')
      });
      this.form.controls.code.disable();
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return (c.invalid && (c.touched || c.dirty)) || !!this.serverErrors()[name];
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitted.emit({
      code: v.code.trim().toUpperCase(),
      name: v.name.trim(),
      length: v.length.trim(),
      start: `${v.start}T08:00:00Z`,
      resort: v.resort.trim(),
      perPerson: Number(v.perPerson),
      image: v.image.trim(),
      // a blank line starts a new paragraph
      description: v.description.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 0)
    });
  }
}
