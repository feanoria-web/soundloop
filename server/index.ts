import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import { HOST, PORT } from './config.ts'
import { HttpError } from './auth.ts'
import { registerAuthRoutes } from './routes/authRoutes.ts'
import { registerUploadRoutes } from './routes/uploadRoutes.ts'
import { registerCatalogRoutes } from './routes/catalogRoutes.ts'
import { registerArtistRoutes } from './routes/artistRoutes.ts'
import { registerAdminRoutes } from './routes/adminRoutes.ts'
import { attachWebSocketServer } from './ws.ts'

async function start() {
  const app = Fastify({
    logger: false,
    bodyLimit: 20 * 1024 * 1024,
  })

  await app.register(cors, {
    origin: true,
    credentials: true,
  })

  await app.register(multipart, {
    limits: {
      fileSize: 120 * 1024 * 1024, // 120 MB ses / görsel yükleme limiti
      files: 1,
    },
  })

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HttpError) {
      return reply.code(err.statusCode).send({
        code: err.code,
        message: err.message,
        meta: err.meta,
      })
    }
    console.error('[Soundloop Server Error]', err)
    const message = err instanceof Error ? err.message : 'Sunucu hatası oluştu.'
    return reply.code(500).send({
      code: 'VALIDATION',
      message,
    })
  })

  await registerAuthRoutes(app)
  await registerUploadRoutes(app)
  await registerCatalogRoutes(app)
  await registerArtistRoutes(app)
  await registerAdminRoutes(app)

  const distDir = resolve(process.cwd(), 'dist')
  const indexHtmlPath = resolve(distDir, 'index.html')
  if (existsSync(indexHtmlPath)) {
    await app.register(fastifyStatic, {
      root: distDir,
      prefix: '/',
      wildcard: false,
    })

    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/') || req.url.startsWith('/uploads/')) {
        return reply.code(404).send({ code: 'NOT_FOUND', message: 'Uç nokta bulunamadı.' })
      }
      const html = readFileSync(indexHtmlPath, 'utf8')
      return reply.type('text/html; charset=utf-8').send(html)
    })
  }

  attachWebSocketServer(app)

  await app.listen({ port: PORT, host: HOST })
  console.log(`Soundloop API & WebSocket sunucusu hazır: http://localhost:${PORT}`)
}

start().catch((err) => {
  console.error('Sunucu başlatılamadı:', err)
  process.exit(1)
})
