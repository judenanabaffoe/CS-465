import { InjectionToken } from '@angular/core';

// Where the Express server lives. Tests and deployments can provide another value.
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:3000/api'
});

// Trip pictures are served by the Express site from its public/images folder.
export const IMAGE_BASE_URL = new InjectionToken<string>('IMAGE_BASE_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:3000/images'
});
