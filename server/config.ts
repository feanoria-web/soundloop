import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Harici paket gerektirmeden .env dosyasını yükler
const envPath = resolve(process.cwd(), '.env')
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = val
    }
  }
}

export const PORT = Number(process.env.PORT ?? 3000)
export const HOST = process.env.HOST ?? '0.0.0.0'
export const DATA_DIR = resolve(process.cwd(), process.env.DATA_DIR ?? './data')
export const UPLOADS_DIR = resolve(DATA_DIR, 'uploads')
export const AUDIO_DIR = resolve(UPLOADS_DIR, 'audio')
export const IMAGE_DIR = resolve(UPLOADS_DIR, 'images')
export const DB_PATH = resolve(DATA_DIR, 'soundloop.sqlite')

mkdirSync(AUDIO_DIR, { recursive: true })
mkdirSync(IMAGE_DIR, { recursive: true })

export const AUTH_SECRET = process.env.AUTH_SECRET ?? 'soundloop-dev-secret'

export const S3_CONFIG = {
  endpoint: process.env.S3_ENDPOINT?.trim() || '',
  region: process.env.S3_REGION?.trim() || 'auto',
  bucket: process.env.S3_BUCKET?.trim() || '',
  accessKeyId: process.env.S3_ACCESS_KEY_ID?.trim() || '',
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY?.trim() || '',
  publicUrl: process.env.S3_PUBLIC_URL?.trim() || '',
}

export const HAS_S3 = Boolean(
  S3_CONFIG.endpoint && S3_CONFIG.bucket && S3_CONFIG.accessKeyId && S3_CONFIG.secretAccessKey && S3_CONFIG.publicUrl,
)

export const GTAW_CONFIG = {
  clientId: process.env.GTAW_CLIENT_ID?.trim() || '',
  clientSecret: process.env.GTAW_CLIENT_SECRET?.trim() || '',
  redirectUri: process.env.GTAW_REDIRECT_URI?.trim() || `http://localhost:${PORT}/api/auth/gtaw/callback`,
  authorizeUrl: process.env.GTAW_OAUTH_AUTHORIZE_URL?.trim() || 'https://ucp-tr.gta.world/oauth/authorize',
  tokenUrl: process.env.GTAW_OAUTH_TOKEN_URL?.trim() || 'https://ucp-tr.gta.world/oauth/token',
  userUrl: process.env.GTAW_API_USER_URL?.trim() || 'https://ucp-tr.gta.world/api/user',
}

export const HAS_GTAW_OAUTH = Boolean(GTAW_CONFIG.clientId && GTAW_CONFIG.clientSecret)
