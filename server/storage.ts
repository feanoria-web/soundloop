import { createHmac, createHash, randomUUID } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { extname, join, basename } from 'node:path'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { AUDIO_DIR, HAS_S3, IMAGE_DIR, S3_CONFIG } from './config.ts'

const AUDIO_MIMES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
}

const IMAGE_MIMES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
}

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex')
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest()
}

/** Harici SDK olmadan AWS Signature V4 ile Cloudflare R2 / S3 nesne yükleme. */
async function putToS3(objectKey: string, body: Buffer, contentType: string): Promise<string> {
  const endpointUrl = new URL(S3_CONFIG.endpoint)
  const host = endpointUrl.host
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const region = S3_CONFIG.region || 'auto'
  const service = 's3'
  const canonicalUri = `/${S3_CONFIG.bucket}/${objectKey.split('/').map(encodeURIComponent).join('/')}`
  const payloadHash = sha256Hex(body)

  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date'
  const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n')

  const kDate = hmac(`AWS4${S3_CONFIG.secretAccessKey}`, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, service)
  const kSigning = hmac(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  const authHeader = `AWS4-HMAC-SHA256 Credential=${S3_CONFIG.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  const targetUrl = `${S3_CONFIG.endpoint.replace(/\/$/, '')}${canonicalUri}`

  const res = await fetch(targetUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authHeader,
    },
    body: new Uint8Array(body),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`R2/S3 yükleme hatası (${res.status}): ${errText.slice(0, 160)}`)
  }

  return `${S3_CONFIG.publicUrl.replace(/\/$/, '')}/${objectKey}`
}

export async function storeUploadedFile(kind: 'audio' | 'image', originalName: string, mimeType: string, buffer: Buffer): Promise<string> {
  let ext = extname(originalName).toLowerCase()
  if (kind === 'audio') {
    if (!AUDIO_MIMES[ext]) {
      const fromMime = Object.entries(AUDIO_MIMES).find(([, m]) => m === mimeType)?.[0]
      ext = fromMime ?? '.mp3'
    }
  } else {
    if (!IMAGE_MIMES[ext]) {
      const fromMime = Object.entries(IMAGE_MIMES).find(([, m]) => m === mimeType)?.[0]
      ext = fromMime ?? '.jpg'
    }
  }

  const fileName = `${Date.now()}-${randomUUID().replace(/-/g, '').slice(0, 12)}${ext}`
  const contentType = kind === 'audio' ? AUDIO_MIMES[ext] ?? 'audio/mpeg' : IMAGE_MIMES[ext] ?? 'image/jpeg'

  if (HAS_S3) {
    const folder = kind === 'audio' ? 'audio' : 'images'
    return putToS3(`${folder}/${fileName}`, buffer, contentType)
  }

  const targetDir = kind === 'audio' ? AUDIO_DIR : IMAGE_DIR
  await writeFile(join(targetDir, fileName), buffer)
  return `/uploads/${kind === 'audio' ? 'audio' : 'images'}/${fileName}`
}

/** HTTP 206 Partial Content (Range) destekli ses ve görsel akışı. */
export async function streamLocalUpload(kind: 'audio' | 'image', rawName: string, req: FastifyRequest, reply: FastifyReply) {
  const safeName = basename(rawName)
  const dir = kind === 'audio' ? AUDIO_DIR : IMAGE_DIR
  const fullPath = join(dir, safeName)

  if (!existsSync(fullPath)) {
    return reply.code(404).send({ code: 'NOT_FOUND', message: 'Dosya bulunamadı.' })
  }

  const stat = statSync(fullPath)
  const ext = extname(safeName).toLowerCase()
  const contentType = kind === 'audio' ? AUDIO_MIMES[ext] ?? 'application/octet-stream' : IMAGE_MIMES[ext] ?? 'application/octet-stream'

  reply.header('Content-Type', contentType)
  reply.header('Accept-Ranges', 'bytes')
  reply.header('Cache-Control', 'public, max-age=31536000, immutable')
  reply.header('Cross-Origin-Resource-Policy', 'cross-origin')

  const range = req.headers.range
  if (range && kind === 'audio') {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range)
    if (!match) {
      reply.header('Content-Range', `bytes */${stat.size}`)
      return reply.code(416).send()
    }
    const start = match[1] ? parseInt(match[1], 10) : 0
    const end = match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1
    if (start >= stat.size || start > end) {
      reply.header('Content-Range', `bytes */${stat.size}`)
      return reply.code(416).send()
    }
    const chunkSize = end - start + 1
    reply.code(206)
    reply.header('Content-Range', `bytes ${start}-${end}/${stat.size}`)
    reply.header('Content-Length', chunkSize)
    return reply.send(createReadStream(fullPath, { start, end }))
  }

  reply.header('Content-Length', stat.size)
  return reply.send(createReadStream(fullPath))
}
