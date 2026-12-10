// A trip exactly as the Express API sends and accepts it (see app_api/models/travlr.js).
export interface Trip {
  _id?: string;
  code: string;          // 4 letters + 6 digits, e.g. GALR210314; the trip's identifier
  name: string;
  length: string;        // e.g. "4 nights / 5 days"
  start: string;         // ISO date-time, e.g. 2021-03-14T08:00:00Z
  resort: string;
  perPerson: number;
  image: string;         // file name in the Express site's /images folder
  description: string[]; // paragraphs
}
