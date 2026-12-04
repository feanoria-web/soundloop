import type { FastifyInstance } from 'fastify'
import { HttpError, requireAccount } from '../auth.ts'
import { storeUploadedFile, streamLocalUpload } from '../storage.ts'

export async function registerUploadRoutes(app: FastifyInstance) {
  app.get('/uploads/audio/:name', async (req, reply) => {
    const { name } = req.params as { name: string }
    return streamLocalUpload('audio', name, req, reply)
  })

  app.get('/uploads/images/:name', async (req, reply) => {
    const { name } = req.params as { name: string }
    return streamLocalUpload('image', name, req, reply)
  })

  app.post('/api/upload/audio', async (req) => {
    requireAccount(req)
    const part = await req.file()
    if (!part) throw new HttpError(400, 'VALIDATION', 'Ses dosyası seçilmedi.')

    const buffer = await part.toBuffer()
    if (buffer.length === 0) throw new HttpError(400, 'VALIDATION', 'Yüklenen ses dosyası boş.')

    const url = await storeUploadedFile('audio', part.filename || 'track.mp3', part.mimetype, buffer)
    return {
      url,
      fileName: part.filename,
      size: buffer.length,
    }
  })

  app.post('/api/upload/image', async (req) => {
    requireAccount(req)
    const part = await req.file()
    if (!part) throw new HttpError(400, 'VALIDATION', 'Görsel dosyası seçilmedi.')

    const buffer = await part.toBuffer()
    if (buffer.length === 0) throw new HttpError(400, 'VALIDATION', 'Yüklenen görsel boş.')

    const url = await storeUploadedFile('image', part.filename || 'cover.jpg', part.mimetype, buffer)
    return {
      url,
      fileName: part.filename,
      size: buffer.length,
    }
  })
}
