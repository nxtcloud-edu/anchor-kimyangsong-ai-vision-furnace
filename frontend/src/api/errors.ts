import { ApiError } from './client'

/** User-facing text for a failed request: the server's reason when it gave one. */
export function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.detail : '요청을 처리할 수 없습니다'
}
