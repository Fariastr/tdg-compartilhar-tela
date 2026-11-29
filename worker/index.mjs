import { DurableObject } from 'cloudflare:workers'

/**
 * Sinalização da sala: replica o contrato de server/index.mjs.
 * Cada sala é um Durable Object, então todos os participantes compartilham
 * o mesmo estado de presença, tranca e mensagens WebRTC.
 */
export class RoomDurableObject extends DurableObject {
  async fetch(request, env) {
    const url = new URL(request.url)
    this.env = env

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Sinalização TDG: WebSocket necessário.', {
        status: 426,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }

    const room = url.searchParams.get('room')?.trim() || ''
    this.room = room
    const id = url.searchParams.get('id')?.trim() || ''
    const name = (url.searchParams.get('name')?.trim() || 'Alguém').slice(0, 60)

    if (!room || !id) {
      return new Response('Sala e identificador são obrigatórios.', {
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }

    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)

    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ id, name })

    // Uma nova conexão com o mesmo id substitui a anterior.
    for (const socket of this.ctx.getWebSockets()) {
      if (socket !== server && socket.deserializeAttachment()?.id === id) {
        socket.close(1000, 'Nova conexão.')
      }
    }

    this.send(server, { type: 'peers', peers: this.peers(id) })
    this.send(server, { type: 'lock-state', locked: await this.isLocked() })
    this.broadcast({ type: 'join', from: id, name }, id)
    this.ctx.waitUntil(this.syncPresence())

    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(socket, raw) {
    const attachment = socket.deserializeAttachment() ?? {}
    const id = String(attachment.id ?? '')
    if (!id) return

    let message
    try {
      message = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw))
    } catch {
      return
    }
    if (!message || typeof message.type !== 'string') return

    if (message.type === 'rename') {
      const name = String(message.name || attachment.name || 'Alguém').slice(0, 60)
      socket.serializeAttachment({ ...attachment, name })
      message.name = name
    }

    if (message.type === 'lock-state') {
      const locked = Boolean(message.locked)
      await this.ctx.storage.put('locked', locked)
      await this.ctx.storage.put('lockedBy', locked ? id : '')
    }

    this.broadcast({ ...message, from: id }, id)
  }

  async webSocketClose(socket, code, reason, _wasClean) {
    const attachment = socket.deserializeAttachment() ?? {}
    const id = String(attachment.id ?? '')

    if (id && (await this.ctx.storage.get('lockedBy')) === id) {
      await this.ctx.storage.put('locked', false)
      await this.ctx.storage.put('lockedBy', '')
      this.broadcast({ type: 'lock-state', locked: false })
    }

    if (id) this.broadcast({ type: 'leave', from: id }, id)
    this.ctx.waitUntil(this.syncPresence(socket))

    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason)
    } else {
      socket.close()
    }
  }

  async webSocketError(socket) {
    // O evento close faz a limpeza da sala.
    socket.close()
  }

  send(socket, message) {
    try {
      socket.send(JSON.stringify(message))
    } catch {
      // Conexão já encerrada.
    }
  }

  broadcast(message, exceptId = '') {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.deserializeAttachment()?.id === exceptId) continue
      this.send(socket, message)
    }
  }

  peers(exceptId = '') {
    return this.ctx
      .getWebSockets()
      .map((socket) => socket.deserializeAttachment() ?? {})
      .filter((peer) => peer.id && peer.id !== exceptId)
      .map((peer) => ({ id: peer.id, name: peer.name || 'Alguém' }))
  }

  peopleCount(excludeSocket = null) {
    const ids = new Set()
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === excludeSocket) continue
      const id = socket.deserializeAttachment()?.id
      if (id) ids.add(id)
    }
    return ids.size
  }

  /** Mantém o card do site sincronizado com a presença real da sala. */
  async syncPresence(excludeSocket = null) {
    const token = this.env?.ROOMS_SYNC_TOKEN
    if (!token || !this.room) return

    const people = this.peopleCount(excludeSocket)
    try {
      await fetch('https://api.tdgtela.xyz/rooms/presence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: this.room, people, live: people > 0 }),
      })
    } catch {
      // A sinalização continua funcionando mesmo se a API estiver fora.
    }
  }

  async isLocked() {
    return Boolean(await this.ctx.storage.get('locked'))
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/health') {
      return new Response('ok', {
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain' },
      })
    }

    const room = url.searchParams.get('room')?.trim()
    const id = url.searchParams.get('id')?.trim()
    if (!room || !id) {
      return new Response('Sala e identificador são obrigatórios.', {
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }

    const stub = env.ROOMS.get(env.ROOMS.idFromName(room))
    return stub.fetch(request)
  },
}
