/**
 * Veri katmanının tek giriş noktası. Arayüz yalnızca `api`yi kullanır.
 * VITE_API_MODE=http olduğunda taslak HTTP istemcisine geçer.
 */
import { createHttpApi } from './http/httpApi'
import { mockApi } from './mock/mockApi'
import type { Api } from './types'

const mode = import.meta.env.VITE_API_MODE ?? 'mock'

export const api: Api =
  mode === 'http'
    ? createHttpApi(import.meta.env.VITE_API_URL ?? '/api', () => null /* token, gerçek auth sağlayıcıdan gelecek */)
    : mockApi

export { ApiError, isApiError } from './errors'
export type * from './types'
