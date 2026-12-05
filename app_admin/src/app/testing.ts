import { Trip } from './models/trip';

// Mock trips used by the component tests (same shape the API returns).
export const MOCK_TRIPS: Trip[] = [
  {
    code: 'GALR210314', name: 'Gale Reef', length: '4 nights / 5 days', start: '2021-03-14T08:00:00.000Z',
    resort: 'Emerald Bay, 3-stars', perPerson: 799, image: 'reef1.jpg',
    description: ['First paragraph.', 'Second paragraph.']
  },
  {
    code: 'DAWR210315', name: "Dawson's Reef", length: '4 nights / 5 days', start: '2021-03-15T08:00:00.000Z',
    resort: 'Blue Lagoon, 4-stars', perPerson: 1199, image: 'reef2.jpg',
    description: ['Only paragraph.']
  }
];
