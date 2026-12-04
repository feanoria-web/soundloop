import { auth } from '../auth'
import { createHttpApi } from './http/httpApi'
import type { Api } from './types'

export const api: Api = createHttpApi(import.meta.env.VITE_API_URL ?? '/api', () => auth.getToken())

export { ApiError, isApiError } from './errors'
export type * from './types'
