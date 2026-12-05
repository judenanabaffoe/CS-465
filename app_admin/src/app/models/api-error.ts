import { HttpErrorResponse } from '@angular/common/http';

// What the screens show when an API call fails.
export interface ApiProblem {
  message: string;
  fields: Record<string, string>; // field name -> message, from a 400 validation response
}

export function describeError(err: unknown): ApiProblem {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return { message: 'Cannot reach the API server. Is Express running on port 3000?', fields: {} };
    }
    const body = err.error as { message?: string; errors?: Record<string, string> } | null;
    return {
      message: body?.message ?? `The server answered ${err.status} ${err.statusText}`,
      fields: body?.errors ?? {}
    };
  }
  return { message: 'Something went wrong. Please try again.', fields: {} };
}
