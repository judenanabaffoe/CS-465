import { Routes } from '@angular/router';
import { AddTrip } from './add-trip/add-trip';
import { EditTrip } from './edit-trip/edit-trip';
import { authGuard } from './auth/auth.guard';
import { Login } from './login/login';
import { TripListing } from './trip-listing/trip-listing';

export const routes: Routes = [
  { path: '', component: TripListing, title: 'Trips - Travlr Admin' },
  { path: 'login', component: Login, title: 'Sign in - Travlr Admin' },
  { path: 'add-trip', component: AddTrip, canActivate: [authGuard], title: 'Add trip - Travlr Admin' },
  { path: 'edit-trip/:code', component: EditTrip, canActivate: [authGuard], title: 'Edit trip - Travlr Admin' },
  { path: '**', redirectTo: '' }
];
