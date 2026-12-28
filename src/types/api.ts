/** `sendResponse` envelope used by the backend. */
export interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data: T;
  meta?: { page?: number; limit?: number; total?: number };
}
