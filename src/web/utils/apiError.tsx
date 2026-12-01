import { AxiosError } from 'axios';

import { ErrorToast } from '../components/Core/Popups/Toast';
/*
 * Backend errors may return an `errorHash` that can help correlate the logs
 * with the user reported issues.
 */
export class ApiError extends Error {
  errorHash?: string;
  statusCode?: number;
  constructor(message: string, opts: { errorHash?: string; statusCode?: number }) {
    super(message);
    this.errorHash = opts.errorHash;
    this.statusCode = opts.statusCode;
    this.name = 'ApiError';
  }
}

export function backendError(e: unknown, overrideMessage: string) {
  if (e instanceof AxiosError) {
    const hash = e.response?.data?.errorHash as string;

    return new ApiError(overrideMessage, {
      errorHash: hash,
      statusCode: e.status || e.response?.status,
    });
  }
  return new ApiError(overrideMessage, { statusCode: 500 });
}

const isError = (obj: unknown): obj is Error => obj instanceof Error;

export const getErrorHash = (e: Error) => {
  let result = '';
  if (e instanceof ApiError) {
    result = e.errorHash ?? '';
  }
  if (e instanceof AxiosError) {
    result = (e.response?.data?.errorHash as string) ?? '';
  }
  return result;
};

export const handleErrorToast = (e: unknown) => {
  if (isError(e)) {
    const hash = getErrorHash(e);
    const hashMessage = hash.length > 0 ? `: (${hash})` : '';
    ErrorToast(`${e.message}${hashMessage}`);
  }
  throw e;
};

/**
 * Returns a promise rejection handler that shows `message` as an error toast, followed by the
 * backend error hash when the error carries one. The error's own message is not shown, so
 * internal details never reach the user.
 */
export const toastOnError = (message: string) => (e: unknown) => {
  const hash = isError(e) ? getErrorHash(e) : '';
  ErrorToast(hash.length > 0 ? `${message} (error hash: ${hash})` : message);
};
