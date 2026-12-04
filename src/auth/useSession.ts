import { useSyncExternalStore } from 'react'
import { auth } from './index'
import type { Session } from './types'

export function useSession(): Session | null {
  return useSyncExternalStore(auth.subscribe, auth.getSession, auth.getSession)
}
