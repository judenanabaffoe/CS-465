import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IMAGE_BASE_URL } from '../api.config';
import { MOCK_TRIPS } from '../testing';
import { TripCard } from './trip-card';

describe('TripCard', () => {
  let fixture: ComponentFixture<TripCard>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripCard],
      providers: [provideRouter([]), { provide: IMAGE_BASE_URL, useValue: '/images' }]
    }).compileComponents();
    fixture = TestBed.createComponent(TripCard);
    fixture.componentRef.setInput('trip', MOCK_TRIPS[0]);
    fixture.componentRef.setInput('canEdit', true);
    await fixture.whenStable();
  });

  it('shows the trip details, formatted', () => {
    const text = el().textContent ?? '';
    expect(text).toContain('Gale Reef');
    expect(text).toContain('GALR210314');
    expect(text).toContain('Starts March 14, 2021');
    expect(text).toContain('$799.00 per person');
    expect(text).toContain('Second paragraph.');
    expect(el().querySelector('img')?.getAttribute('src')).toBe('/images/reef1.jpg');
  });

  it('links Edit to the edit screen for this trip', () => {
    expect(el().querySelector('.edit-btn')?.getAttribute('href')).toBe('/edit-trip/GALR210314');
  });

  it('asks for confirmation before it reports a delete', async () => {
    const emitted: unknown[] = [];
    fixture.componentInstance.deleteRequested.subscribe((t) => emitted.push(t));

    (el().querySelector('.delete-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(emitted.length).toBe(0);
    expect(el().textContent).toContain('Delete this trip?');

    (el().querySelector('.confirm-btn') as HTMLButtonElement).click();
    expect(emitted).toEqual([MOCK_TRIPS[0]]);
  });

  it('Cancel puts the Edit and Delete buttons back', async () => {
    (el().querySelector('.delete-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    (el().querySelector('.cancel-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el().querySelector('.delete-btn')).toBeTruthy();
    expect(el().textContent).not.toContain('Delete this trip?');
  });

  it('shows no Edit or Delete when the viewer is logged out', async () => {
    fixture.componentRef.setInput('canEdit', false);
    await fixture.whenStable();
    expect(el().querySelector('.edit-btn')).toBeNull();
    expect(el().querySelector('.delete-btn')).toBeNull();
    expect(el().textContent).toContain('Gale Reef');
  });
});
