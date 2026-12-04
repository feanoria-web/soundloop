import { randomBytes } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { FastifyInstance } from 'fastify'
import { WebSocketServer, type WebSocket } from 'ws'
import { db, uid } from './db.ts'
import { buildCharacterPublic, buildTrackDTO, type CharacterRow, type TrackRow } from './serializers.ts'

export interface JamChatMessage {
  id: string
  characterId: string
  characterName: string
  text: string
  sentAt: number
}

export interface JamRoom {
  code: string
  name: string
  hostCharacterId: string
  allowGuestControl: boolean
  currentTrackId: string | null
  positionSec: number
  isPlaying: boolean
  queueIds: string[]
  updatedAt: number
  createdAt: string
  participants: Set<string>
  messages: JamChatMessage[]
}

interface ClientConn {
  ws: WebSocket
  accountId: string
  characterId: string
  jamCode: string | null
  stationId: string | null
}

const clients = new Set<ClientConn>()
const jamRooms = new Map<string, JamRoom>()

function generateJamCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(4)
  let code = 'SLP-'
  for (let i = 0; i < 4; i++) code += alphabet[bytes[i] % alphabet.length]
  return jamRooms.has(code) ? generateJamCode() : code
}

function getTrackById(trackId: string | null) {
  if (!trackId) return null
  const row = db.prepare('SELECT * FROM tracks WHERE id = ?').get(trackId) as TrackRow | undefined
  return row ? buildTrackDTO(row) : null
}

function getCharacterSummary(characterId: string) {
  const row = db.prepare('SELECT * FROM characters WHERE id = ?').get(characterId) as CharacterRow | undefined
  if (!row) return null
  return buildCharacterPublic(row)
}

export function computeLiveJamPosition(room: JamRoom): number {
  if (!room.isPlaying) return room.positionSec
  return Math.max(0, room.positionSec + (Date.now() - room.updatedAt) / 1000)
}

export function serializeJamRoom(room: JamRoom) {
  const participants = [...room.participants]
    .map(getCharacterSummary)
    .filter((c): c is NonNullable<typeof c> => Boolean(c))

  const queue = room.queueIds
    .map(getTrackById)
    .filter((t): t is NonNullable<typeof t> => Boolean(t))

  return {
    code: room.code,
    name: room.name,
    hostCharacterId: room.hostCharacterId,
    allowGuestControl: room.allowGuestControl,
    currentTrack: getTrackById(room.currentTrackId),
    positionSec: computeLiveJamPosition(room),
    isPlaying: room.isPlaying,
    queue,
    participants,
    messages: room.messages.slice(-40),
    updatedAt: room.updatedAt,
    serverNow: Date.now(),
  }
}

export function listActiveJamRooms() {
  return [...jamRooms.values()].map(serializeJamRoom)
}

export function getJamRoom(code: string) {
  const normalized = code.trim().toUpperCase()
  const room = jamRooms.get(normalized)
  return room ? serializeJamRoom(room) : null
}

export function createJamRoom(params: {
  hostCharacterId: string
  name?: string
  allowGuestControl?: boolean
  currentTrackId?: string | null
  positionSec?: number
  isPlaying?: boolean
  queueIds?: string[]
}) {
  const host = getCharacterSummary(params.hostCharacterId)
  const code = generateJamCode()
  const room: JamRoom = {
    code,
    name: params.name?.trim() || `${host?.name ?? 'Soundloop'} Jam Oturumu`,
    hostCharacterId: params.hostCharacterId,
    allowGuestControl: params.allowGuestControl ?? true,
    currentTrackId: params.currentTrackId ?? null,
    positionSec: params.positionSec ?? 0,
    isPlaying: params.isPlaying ?? false,
    queueIds: params.queueIds ?? [],
    updatedAt: Date.now(),
    createdAt: new Date().toISOString(),
    participants: new Set([params.hostCharacterId]),
    messages: [],
  }
  jamRooms.set(code, room)
  return serializeJamRoom(room)
}

export function countStationListeners(stationId: string): number {
  const set = new Set<string>()
  for (const c of clients) {
    if (c.stationId === stationId) set.add(c.characterId)
  }
  return set.size
}

export function countActiveJamRooms(): number {
  return jamRooms.size
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload))
  }
}

function broadcastJam(room: JamRoom, payload: unknown) {
  for (const c of clients) {
    if (c.jamCode === room.code) {
      sendJson(c.ws, payload)
    }
  }
}

export function notifyCharacterPlayback(characterId: string, excludeWs?: WebSocket, state?: unknown) {
  for (const c of clients) {
    if (c.characterId === characterId && c.ws !== excludeWs) {
      sendJson(c.ws, { type: 'playback:sync', state, serverNow: Date.now() })
    }
  }
}

function removeClientFromJam(client: ClientConn) {
  if (!client.jamCode) return
  const code = client.jamCode
  client.jamCode = null
  const room = jamRooms.get(code)
  if (!room) return

  const stillConnected = [...clients].some((c) => c !== client && c.jamCode === code && c.characterId === client.characterId)
  if (!stillConnected) {
    room.participants.delete(client.characterId)
  }

  if (room.participants.size === 0) {
    jamRooms.delete(code)
    return
  }

  if (room.hostCharacterId === client.characterId && !room.participants.has(client.characterId)) {
    const nextHost = room.participants.values().next().value
    if (nextHost) room.hostCharacterId = nextHost
  }

  broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room) })
}

function authenticateUpgrade(req: IncomingMessage): { accountId: string; characterId: string } | null {
  try {
    const url = new URL(req.url ?? '/ws', 'http://localhost')
    const token = url.searchParams.get('token')
    if (!token) return null
    const row = db
      .prepare('SELECT account_id, character_id, expires_at FROM sessions WHERE token = ?')
      .get(token) as { account_id: string; character_id: string | null; expires_at: string } | undefined
    if (!row || !row.character_id) return null
    if (new Date(row.expires_at).getTime() < Date.now()) return null
    return { accountId: row.account_id, characterId: row.character_id }
  } catch {
    return null
  }
}

export function attachWebSocketServer(app: FastifyInstance) {
  const wss = new WebSocketServer({ noServer: true })

  app.server.on('upgrade', (req, socket, head) => {
    if (!req.url?.startsWith('/ws')) return
    const auth = authenticateUpgrade(req)
    if (!auth) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, auth)
    })
  })

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage, auth: { accountId: string; characterId: string }) => {
    const client: ClientConn = {
      ws,
      accountId: auth.accountId,
      characterId: auth.characterId,
      jamCode: null,
      stationId: null,
    }
    clients.add(client)

    sendJson(ws, { type: 'connected', characterId: auth.characterId, serverNow: Date.now() })

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>
      } catch {
        return
      }

      const type = msg.type
      if (type === 'station:listen') {
        client.stationId = typeof msg.stationId === 'string' ? msg.stationId : null
        return
      }

      if (type === 'jam:join') {
        const code = String(msg.code ?? '').trim().toUpperCase()
        const room = jamRooms.get(code)
        if (!room) {
          sendJson(ws, { type: 'jam:error', message: 'Jam oturumu bulunamadı veya sona erdi.' })
          return
        }
        if (client.jamCode && client.jamCode !== code) {
          removeClientFromJam(client)
        }
        client.jamCode = code
        room.participants.add(client.characterId)
        broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room) })
        return
      }

      if (type === 'jam:leave') {
        removeClientFromJam(client)
        sendJson(ws, { type: 'jam:left' })
        return
      }

      if (!client.jamCode) return
      const room = jamRooms.get(client.jamCode)
      if (!room) return

      const canControl = room.hostCharacterId === client.characterId || room.allowGuestControl

      if (type === 'jam:sync' && canControl) {
        if (msg.trackId !== undefined) room.currentTrackId = typeof msg.trackId === 'string' ? msg.trackId : null
        if (typeof msg.positionSec === 'number') room.positionSec = Math.max(0, msg.positionSec)
        if (typeof msg.isPlaying === 'boolean') room.isPlaying = msg.isPlaying
        if (Array.isArray(msg.queueIds)) room.queueIds = msg.queueIds.filter((x): x is string => typeof x === 'string')
        room.updatedAt = Date.now()
        broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room), actorId: client.characterId })
        return
      }

      if (type === 'jam:queue_add' && canControl) {
        const trackId = typeof msg.trackId === 'string' ? msg.trackId : null
        if (trackId) {
          if (!room.currentTrackId) {
            room.currentTrackId = trackId
            room.positionSec = 0
            room.isPlaying = true
            room.updatedAt = Date.now()
          } else {
            room.queueIds.push(trackId)
          }
          broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room), actorId: client.characterId })
        }
        return
      }

      if (type === 'jam:queue_remove' && canControl) {
        const index = typeof msg.index === 'number' ? msg.index : -1
        if (index >= 0 && index < room.queueIds.length) {
          room.queueIds.splice(index, 1)
          broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room), actorId: client.characterId })
        }
        return
      }

      if (type === 'jam:next' && canControl) {
        const nextId = room.queueIds.shift() ?? null
        room.currentTrackId = nextId
        room.positionSec = 0
        room.isPlaying = Boolean(nextId)
        room.updatedAt = Date.now()
        broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room), actorId: client.characterId })
        return
      }

      if (type === 'jam:settings' && room.hostCharacterId === client.characterId) {
        if (typeof msg.name === 'string' && msg.name.trim()) room.name = msg.name.trim().slice(0, 60)
        if (typeof msg.allowGuestControl === 'boolean') room.allowGuestControl = msg.allowGuestControl
        broadcastJam(room, { type: 'jam:state', room: serializeJamRoom(room) })
        return
      }

      if (type === 'jam:chat') {
        const text = String(msg.text ?? '').trim().slice(0, 240)
        if (!text) return
        const char = getCharacterSummary(client.characterId)
        const chatMsg: JamChatMessage = {
          id: uid('msg'),
          characterId: client.characterId,
          characterName: char?.name ?? 'Dinleyici',
          text,
          sentAt: Date.now(),
        }
        room.messages.push(chatMsg)
        if (room.messages.length > 60) room.messages.splice(0, room.messages.length - 60)
        broadcastJam(room, { type: 'jam:chat', message: chatMsg })
      }
    })

    ws.on('close', () => {
      removeClientFromJam(client)
      clients.delete(client)
    })
  })
}
