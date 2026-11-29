import { WebSocketServer } from 'ws'

const port = Number(process.env.SIGNAL_PORT || 8787)
const rooms = new Map()

const wss = new WebSocketServer({ host: '0.0.0.0', port })

function roomState(room) {
  let state = rooms.get(room)
  if (!state) {
    state = { clients: new Map(), locked: false, lockedBy: '' }
    rooms.set(room, state)
  }
  return state
}

function send(ws, message) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message))
}

function broadcast(state, message, exceptId = '') {
  state.clients.forEach((client, id) => {
    if (id !== exceptId) send(client.ws, message)
  })
}

wss.on('connection', (socket, request) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const room = url.searchParams.get('room')?.trim()
  const id = url.searchParams.get('id')?.trim()
  const name = url.searchParams.get('name')?.trim() || 'Alguém'

  if (!room || !id) {
    socket.close(1008, 'Sala e identificador são obrigatórios.')
    return
  }

  const state = roomState(room)
  const clients = state.clients
  const previous = clients.get(id)
  if (previous) previous.ws.close(1000, 'Nova conexão.')

  clients.set(id, { ws: socket, name })

  send(socket, {
    type: 'peers',
    peers: [...clients.entries()]
      .filter(([peerId]) => peerId !== id)
      .map(([peerId, peer]) => ({ id: peerId, name: peer.name })),
  })
  send(socket, { type: 'lock-state', locked: state.locked })
  broadcast(state, { type: 'join', from: id, name }, id)

  socket.on('message', (raw) => {
    let message
    try {
      message = JSON.parse(raw.toString())
    } catch {
      return
    }
    if (!message || typeof message.type !== 'string') return

    if (message.type === 'rename') {
      const client = clients.get(id)
      if (client) client.name = String(message.name || client.name).slice(0, 60)
    }

    if (message.type === 'lock-state') {
      state.locked = Boolean(message.locked)
      state.lockedBy = state.locked ? id : ''
    }

    broadcast(state, { ...message, from: id }, id)
  })

  socket.on('close', () => {
    if (!clients.has(id) || clients.get(id)?.ws !== socket) return
    clients.delete(id)

    if (state.lockedBy === id) {
      state.locked = false
      state.lockedBy = ''
      broadcast(state, { type: 'lock-state', locked: false })
    }

    broadcast(state, { type: 'leave', from: id }, id)
    if (clients.size === 0) rooms.delete(room)
  })

  socket.on('error', () => {
    // O evento close faz a limpeza da sala.
  })
})

console.log(`Sinalização TDG ouvindo em ws://0.0.0.0:${port}`)
