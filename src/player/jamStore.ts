/**
 * Canlı WebSocket istemcisi: Jam Oturumları (SLP-XXXX) ve Cihazlar Arası Looped Senkronizasyonu.
 */
import { create } from 'zustand'
import { api } from '../api'
import type { JamChatMessage, JamRoomDTO, TrackDTO } from '../api/types'
import { auth } from '../auth'
import { toast } from '../ui/uiStore'
import { usePlayer } from './store'

interface JamState {
  connected: boolean
  room: JamRoomDTO | null
  remoteDeviceActive: boolean
  connect(): void
  disconnect(): void
  joinJam(code: string): void
  leaveJam(): void
  createAndJoinJam(name?: string, allowGuestControl?: boolean): Promise<JamRoomDTO>
  broadcastPlayback(payload: { trackId: string | null; positionSec: number; isPlaying: boolean; queueIds?: string[] }): void
  addTrackToJam(track: TrackDTO): void
  removeTrackFromJam(index: number): void
  nextInJam(): void
  updateJamSettings(patch: { name?: string; allowGuestControl?: boolean }): void
  sendChat(text: string): void
  notifyStation(stationId: string | null): void
}

let socket: WebSocket | null = null
let reconnectTimer: number | null = null
let suppressOutboundUntil = 0

function buildWsUrl(token: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`
}

export function isSuppressingJamOutbound(): boolean {
  return Date.now() < suppressOutboundUntil
}

export const useJam = create<JamState>()((set, get) => ({
  connected: false,
  room: null,
  remoteDeviceActive: false,

  connect() {
    const token = auth.getToken()
    const session = auth.getSession()
    if (!token || !session?.characterId) return
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return

    const ws = new WebSocket(buildWsUrl(token))
    socket = ws

    ws.onopen = () => {
      set({ connected: true })
      const currentRoom = get().room
      if (currentRoom) {
        ws.send(JSON.stringify({ type: 'jam:join', code: currentRoom.code }))
      }
    }

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          type: string
          room?: JamRoomDTO
          actorId?: string
          message?: JamChatMessage | string
          state?: { trackId?: string | null; positionSec?: number; isPlaying?: boolean }
        }

        if (msg.type === 'jam:state' && msg.room) {
          const room = msg.room
          set({ room })
          const myCharId = auth.getSession()?.characterId
          if (msg.actorId && msg.actorId === myCharId) return

          suppressOutboundUntil = Date.now() + 700
          usePlayer.getState().applyExternalSync({
            track: room.currentTrack,
            positionSec: room.positionSec,
            isPlaying: room.isPlaying,
            queue: room.queue,
            context: { kind: 'jam', id: room.code, name: `Jam · ${room.code}`, href: `/jam/${room.code}` },
          })
        } else if (msg.type === 'jam:chat' && msg.message && typeof msg.message === 'object') {
          const cur = get().room
          if (cur) {
            set({ room: { ...cur, messages: [...cur.messages.slice(-59), msg.message as JamChatMessage] } })
          }
        } else if (msg.type === 'jam:error' && typeof msg.message === 'string') {
          toast(msg.message, { tone: 'error' })
          set({ room: null })
        } else if (msg.type === 'jam:left') {
          set({ room: null })
        } else if (msg.type === 'playback:sync') {
          set({ remoteDeviceActive: true })
        }
      } catch {
        // ignore malformed message
      }
    }

    ws.onclose = () => {
      if (socket === ws) socket = null
      set({ connected: false })
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      if (auth.getSession()?.characterId) {
        reconnectTimer = window.setTimeout(() => get().connect(), 2500)
      }
    }
  },

  disconnect() {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      socket.close()
      socket = null
    }
    set({ connected: false, room: null })
  },

  joinJam(code) {
    const clean = code.trim().toUpperCase()
    if (!clean) return
    get().connect()
    const send = () => socket?.send(JSON.stringify({ type: 'jam:join', code: clean }))
    if (socket?.readyState === WebSocket.OPEN) send()
    else window.setTimeout(send, 400)
  },

  leaveJam() {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:leave' }))
    }
    set({ room: null })
  },

  async createAndJoinJam(name, allowGuestControl = true) {
    const p = usePlayer.getState()
    const created = await api.createJam({
      name,
      allowGuestControl,
      currentTrackId: p.current?.id ?? null,
      positionSec: p.position,
      isPlaying: p.isPlaying,
      queueIds: p.queue.map((t) => t.id),
    })
    set({ room: created })
    get().joinJam(created.code)
    return created
  },

  broadcastPlayback(payload) {
    const room = get().room
    const myId = auth.getSession()?.characterId
    if (!room || !myId) return
    const canControl = room.hostCharacterId === myId || room.allowGuestControl
    if (!canControl) return
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:sync', ...payload }))
    }
  },

  addTrackToJam(track) {
    const room = get().room
    if (!room) return
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:queue_add', trackId: track.id }))
      toast(`'${track.title}' Jam sırasına eklendi`)
    }
  },

  removeTrackFromJam(index) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:queue_remove', index }))
    }
  },

  nextInJam() {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:next' }))
    }
  },

  updateJamSettings(patch) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'jam:settings', ...patch }))
    }
  },

  sendChat(text) {
    if (socket?.readyState === WebSocket.OPEN && text.trim()) {
      socket.send(JSON.stringify({ type: 'jam:chat', text }))
    }
  },

  notifyStation(stationId) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'station:listen', stationId }))
    }
  },
}))
