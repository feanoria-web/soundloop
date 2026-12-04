/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'mock' | 'http'
  readonly VITE_API_URL?: string
  readonly VITE_MOCK_LATENCY?: string
  readonly VITE_ROUTER?: 'browser' | 'hash' | 'memory'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
