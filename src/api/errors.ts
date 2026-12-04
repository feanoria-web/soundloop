export type ApiErrorCode =
  | 'NOT_FOUND'
  | 'PLAYLIST_LIMIT'
  | 'INSUFFICIENT_FUNDS'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'NOT_AUTHENTICATED'

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly meta?: Record<string, unknown>

  constructor(code: ApiErrorCode, message: string, meta?: Record<string, unknown>) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.meta = meta
  }
}

export function isApiError(e: unknown, code?: ApiErrorCode): e is ApiError {
  return e instanceof ApiError && (code === undefined || e.code === code)
}
