export { createApiClient, type ApiClient, type ApiClientOptions, type MutationOptions } from './client';
export { ApiError, CLIENT_ERROR_CODES, type ApiErrorCode, type ClientErrorCode } from './errors';
export type { LinkAction } from './paths';
// The transport alone serves the admin page (ADR 0020), whose routes stay out of the app's client.
export { createTransport, type FetchLike, type HttpRequest } from './transport';
