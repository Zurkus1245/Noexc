import { ApiError } from '@noexcuse/api-client';
import { isVersionConflictError } from '../../../shared/api/api-error';

// The set number is taken by another device, or the workout is already closed: sending the set again cannot succeed.
export const isSetRefused = (error: unknown): boolean =>
  isVersionConflictError(error) || (error instanceof ApiError && error.code === 'INVALID_TRANSITION');
