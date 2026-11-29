export type SignalMessage = Record<string, unknown> & {
  type: string
  from?: string
}

export type SignalStatus = 'connecting' | 'online' | 'offline'

type Handlers = {
  onMessage: (message: SignalMessage) => void
  onStatus: (status: SignalStatus) => void
}

const configured = import.meta.env.VITE_WS_URL?.trim()

function signalUrl() {
  if (configured) return configured
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.hostname}:8787`
}

export class WebSocketSignal {
  private readonly room: string
  private readonly id: string
  private readonly handlers: Handlers
  private name: string
  private socket: WebSocket | null = null
  private retry: number | null = null
  private attempt = 0
  private closed = false

  constructor(room: string, id: string, name: string, handlers: Handlers) {
    this.room = room
    this.id = id
    this.name = name
    this.handlers = handlers
    this.connect()
  }

  setName(name: string) {
    this.name = name
  }

  send(message: Record<string, unknown>) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message))
    }
  }

  close() {
    this.closed = true
    if (this.retry !== null) window.clearTimeout(this.retry)
    this.socket?.close()
    this.socket = null
  }

  private connect() {
    if (this.closed) return
    this.handlers.onStatus('connecting')
    const params = new URLSearchParams({
      room: this.room,
      id: this.id,
      name: this.name || 'Alguém',
    })

    try {
      this.socket = new WebSocket(`${signalUrl()}?${params.toString()}`)
    } catch {
      this.scheduleRetry()
      return
    }

    this.socket.onopen = () => {
      this.attempt = 0
      this.handlers.onStatus('online')
      this.send({ type: 'rename', name: this.name || 'Alguém' })
    }

    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as SignalMessage
        if (message && typeof message.type === 'string') this.handlers.onMessage(message)
      } catch {
        // Mensagens inválidas são ignoradas.
      }
    }

    this.socket.onclose = () => {
      this.handlers.onStatus('offline')
      this.scheduleRetry()
    }

    this.socket.onerror = () => {
      this.socket?.close()
    }
  }

  private scheduleRetry() {
    if (this.closed || this.retry !== null) return
    const delay = Math.min(1000 * 2 ** this.attempt, 5000)
    this.attempt += 1
    this.retry = window.setTimeout(() => {
      this.retry = null
      this.connect()
    }, delay)
  }
}
