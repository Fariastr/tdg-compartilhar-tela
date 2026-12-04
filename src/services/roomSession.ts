import { WebSocketSignal, type SignalMessage, type SignalStatus } from './signal'

export type QualityLabel = 'Jogo' | 'Nítida' | 'Equilibrada' | 'Mais leve'

export type RoomPeer = {
  id: string
  name: string
  sharing: boolean
}

export type SharedStream = {
  id: string
  name: string
  stream: MediaStream
  local: boolean
}

type Callbacks = {
  onPeers: (peers: RoomPeer[]) => void
  onStreams: (streams: SharedStream[]) => void
  onLocked: (locked: boolean) => void
  onStatus: (status: SignalStatus) => void
  onError: (message: string) => void
}

type ClientInfo = {
  name: string
  sharing: boolean
}

type PeerLink = {
  pc: RTCPeerConnection
  polite: boolean
  makingOffer: boolean
  ignoreOffer: boolean
  settingRemoteAnswer: boolean
  pendingIce: RTCIceCandidateInit[]
  queue: Promise<void>
  scale: number
  bitrateFactor: number
  cpuHits: number
  bandwidthHits: number
  stableHits: number
}

const MAX_SCREENS = 4

type QualitySettings = {
  bitrate: number
  frameRate: number
  maxHeight: number
  contentHint: 'motion' | 'detail'
  degradation: RTCDegradationPreference
  priority: RTCPriorityType
}

const QUALITY: Record<QualityLabel, QualitySettings> = {
  Jogo: {
    bitrate: 6_000_000,
    frameRate: 60,
    maxHeight: 1080,
    contentHint: 'motion',
    degradation: 'maintain-framerate',
    priority: 'high',
  },
  Nítida: {
    bitrate: 4_000_000,
    frameRate: 30,
    maxHeight: 1080,
    contentHint: 'detail',
    degradation: 'balanced',
    priority: 'medium',
  },
  Equilibrada: {
    bitrate: 2_000_000,
    frameRate: 30,
    maxHeight: 720,
    contentHint: 'detail',
    degradation: 'balanced',
    priority: 'medium',
  },
  'Mais leve': {
    bitrate: 700_000,
    frameRate: 20,
    maxHeight: 540,
    contentHint: 'detail',
    degradation: 'balanced',
    priority: 'low',
  },
}

function hasLiveVideo(stream: MediaStream) {
  return stream.getVideoTracks().some((track) => track.readyState === 'live')
}

function makeId() {
  const value = globalThis.crypto?.randomUUID?.()
  return value ?? `peer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function passwordKey(code: string) {
  return `tdg-room-password:${code}`
}

function isIgnorableCaptureError(error: unknown) {
  return error instanceof DOMException && error.name === 'NotAllowedError'
}

/** Sala funcional com sinalização WebSocket e WebRTC entre participantes. */
export class RoomSession {
  readonly id = makeId()

  private readonly code: string
  private readonly callbacks: Callbacks
  private readonly signal: WebSocketSignal
  private clients = new Map<string, ClientInfo>()
  private links = new Map<string, PeerLink>()
  private remoteStreams = new Map<string, { stream: MediaStream; name: string }>()
  private pendingUnlock = new Map<
    string,
    { resolve: (ok: boolean) => void; timer: number }
  >()
  private localStream: MediaStream | null = null
  private name = ''
  private locked = false
  private password = ''
  private quality: QualityLabel = 'Equilibrada'
  private disposed = false
  private adaptiveTimer: number | null = null

  constructor(code: string, callbacks: Callbacks) {
    this.code = code
    this.callbacks = callbacks
    this.password = window.localStorage.getItem(passwordKey(code)) ?? ''
    this.signal = new WebSocketSignal(code, this.id, this.name, {
      onMessage: (message) => this.handle(message),
      onStatus: (status) => callbacks.onStatus(status),
      onOpen: () => {
        this.broadcastState()
        if (this.localStream) this.syncTracks()
      },
    })
  }

  get isSharing() {
    return Boolean(this.localStream)
  }

  get isLocked() {
    return this.locked
  }

  get screenCount() {
    let count = this.localStream && hasLiveVideo(this.localStream) ? 1 : 0
    this.remoteStreams.forEach((entry, id) => {
      if (this.clients.get(id)?.sharing !== false && hasLiveVideo(entry.stream)) count += 1
    })
    return count
  }

  identify(name: string) {
    if (this.disposed) return
    this.name = name.trim()
    this.signal.setName(this.name || 'Alguém')
    this.signal.send({ type: 'rename', name: this.name || 'Alguém' })
    this.broadcastState()
    this.emitPeers()
    if (this.localStream) this.syncTracks()
  }

  async startSharing() {
    if (this.disposed || this.localStream) return this.localStream
    if (this.screenCount >= MAX_SCREENS) {
      throw new Error('Limite de 4 telas na sala.')
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error('Este navegador não permite compartilhar a tela.')
    }

    const settings = QUALITY[this.quality] ?? QUALITY.Equilibrada
    // Captura sempre em 60 fps; a qualidade escolhida limita o encoder sem exigir nova captura.
    const videoConstraints: MediaTrackConstraints = {
      frameRate: { ideal: 60, max: 60 },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: videoConstraints,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48_000,
          channelCount: 2,
        },
      })
    } catch (error) {
      if (isIgnorableCaptureError(error) || !navigator.mediaDevices?.getDisplayMedia) throw error
      try {
        // Navegador sem os ajustes finos de áudio: tenta o áudio padrão antes de desistir dele.
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: videoConstraints,
          audio: true,
        })
      } catch (fallbackError) {
        if (isIgnorableCaptureError(fallbackError)) throw fallbackError
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: videoConstraints,
          audio: false,
        })
      }
    }

    if (this.disposed) {
      stream.getTracks().forEach((track) => track.stop())
      return null
    }
    if (this.screenCount >= MAX_SCREENS) {
      stream.getTracks().forEach((track) => track.stop())
      throw new Error('Limite de 4 telas na sala.')
    }

    this.localStream = stream
    const videoTrack = stream.getVideoTracks()[0]
    videoTrack?.addEventListener('ended', () => this.stopSharing())
    if (videoTrack) videoTrack.contentHint = settings.contentHint
    const audioTrack = stream.getAudioTracks()[0]
    if (audioTrack) audioTrack.contentHint = 'music'
    this.applyQuality()
    this.syncTracks()
    this.startAdaptiveMonitor()
    this.signal.send({ type: 'share-start', name: this.name || 'Alguém' })
    this.broadcastState()
    this.emitPeers()
    this.emitStreams()
    return stream
  }

  stopSharing() {
    if (!this.localStream) return
    this.stopAdaptiveMonitor()
    this.localStream.getTracks().forEach((track) => track.stop())
    this.localStream = null
    this.syncTracks()
    this.signal.send({ type: 'share-stop' })
    this.broadcastState()
    this.emitPeers()
    this.emitStreams()
  }

  setQuality(quality: QualityLabel) {
    this.quality = quality
    // Um novo preset começa do zero: descarta reduções adaptativas antigas.
    this.links.forEach((link) => {
      link.scale = 1
      link.bitrateFactor = 1
      link.cpuHits = 0
      link.bandwidthHits = 0
      link.stableHits = 0
    })
    this.applyQuality()
  }

  setLocked(locked: boolean, password: string) {
    this.locked = locked
    this.password = password.trim()
    if (locked && this.password) {
      window.localStorage.setItem(passwordKey(this.code), this.password)
    } else {
      window.localStorage.removeItem(passwordKey(this.code))
    }
    this.signal.send({ type: 'lock-state', locked })
    this.callbacks.onLocked(locked)
  }

  async requestUnlock(password: string) {
    const expected = this.password || window.localStorage.getItem(passwordKey(this.code)) || ''
    if (expected && expected === password.trim()) return true

    const requestId = `${this.id}-${Date.now().toString(36)}`
    return new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => {
        this.pendingUnlock.delete(requestId)
        resolve(false)
      }, 1800)
      this.pendingUnlock.set(requestId, { resolve, timer })
      this.signal.send({ type: 'unlock-request', password: password.trim(), requestId })
    })
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stopAdaptiveMonitor()
    this.signal.send({ type: 'leave' })
    this.signal.close()
    this.pendingUnlock.forEach(({ resolve, timer }) => {
      window.clearTimeout(timer)
      resolve(false)
    })
    this.pendingUnlock.clear()
    this.localStream?.getTracks().forEach((track) => track.stop())
    this.localStream = null
    this.links.forEach((link) => link.pc.close())
    this.links.clear()
    this.remoteStreams.clear()
  }

  private send(message: Record<string, unknown>) {
    if (!this.disposed) this.signal.send(message)
  }

  private broadcastState() {
    this.send({ type: 'state', name: this.name || 'Alguém', sharing: Boolean(this.localStream) })
  }

  private remember(id: string, info: Partial<ClientInfo>) {
    if (!id || id === this.id) return
    const previous = this.clients.get(id) ?? { name: 'Alguém', sharing: false }
    this.clients.set(id, { ...previous, ...info })
    const entry = this.remoteStreams.get(id)
    if (entry && info.name) entry.name = info.name
    if (info.sharing === false && entry) this.closeLink(id)
    this.emitPeers()
    this.emitStreams()
  }

  private forget(id: string) {
    this.clients.delete(id)
    this.closeLink(id)
    this.emitPeers()
  }

  private emitPeers() {
    const list: RoomPeer[] = [
      { id: this.id, name: this.name || 'Você', sharing: Boolean(this.localStream) },
    ]
    this.clients.forEach((info, id) => {
      list.push({ id, name: info.name || 'Alguém', sharing: info.sharing })
    })
    this.callbacks.onPeers(list)
  }

  private emitStreams() {
    const list: SharedStream[] = []
    if (this.localStream && hasLiveVideo(this.localStream)) {
      list.push({ id: this.id, name: this.name || 'Você', stream: this.localStream, local: true })
    }
    this.remoteStreams.forEach((entry, id) => {
      if (this.clients.get(id)?.sharing === false || !hasLiveVideo(entry.stream)) return
      list.push({ id, name: entry.name, stream: entry.stream, local: false })
    })
    this.callbacks.onStreams(list.slice(0, MAX_SCREENS))
  }

  private handle(message: SignalMessage) {
    if (this.disposed) return
    const from = String(message.from ?? '')
    if (from === this.id) return
    if (!from && message.type !== 'peers' && message.type !== 'lock-state') return
    // O servidor replica para todos: cada mensagem WebRTC só vale para o destinatário.
    if (
      (message.type === 'description' || message.type === 'candidate') &&
      message.to !== this.id
    ) return

    switch (message.type) {
      case 'peers': {
        const peers = Array.isArray(message.peers) ? message.peers : []
        peers.forEach((peer) => {
          if (peer && typeof peer === 'object') {
            const item = peer as { id?: unknown; name?: unknown; sharing?: unknown }
            if (typeof item.id === 'string') {
              this.remember(item.id, {
                name: String(item.name ?? 'Alguém'),
                sharing: typeof item.sharing === 'boolean' ? item.sharing : undefined,
              })
            }
          }
        })
        break
      }
      case 'join':
      case 'rename':
      case 'state': {
        this.remember(from, {
          name: typeof message.name === 'string' ? message.name : undefined,
          sharing: typeof message.sharing === 'boolean' ? message.sharing : undefined,
        })
        if (message.type === 'join') this.broadcastState()
        if (this.localStream) this.syncTracks()
        break
      }
      case 'leave':
        this.forget(from)
        break
      case 'share-start': {
        this.remember(from, { sharing: true })
        if (this.screenCount >= MAX_SCREENS && !this.remoteStreams.has(from)) {
          this.callbacks.onError('Limite de 4 telas na sala.')
        }
        break
      }
      case 'share-stop':
        this.remember(from, { sharing: false })
        if (this.remoteStreams.delete(from)) this.emitStreams()
        break
      case 'description':
        void this.enqueue(from, () =>
          this.handleDescription(from, message.description as RTCSessionDescriptionInit))
        break
      case 'candidate':
        void this.enqueue(from, () =>
          this.handleCandidate(from, message.candidate as RTCIceCandidateInit))
        break
      case 'lock-state':
        this.locked = Boolean(message.locked)
        this.callbacks.onLocked(this.locked)
        break
      case 'unlock-request': {
        const valid =
          this.locked &&
          this.password &&
          this.password === String(message.password ?? '').trim()
        this.send({
          type: 'unlock-result',
          to: from,
          requestId: message.requestId,
          ok: Boolean(valid),
        })
        break
      }
      case 'unlock-result': {
        if (message.to !== this.id) return
        const pending = this.pendingUnlock.get(String(message.requestId ?? ''))
        if (!pending) return
        window.clearTimeout(pending.timer)
        this.pendingUnlock.delete(String(message.requestId))
        pending.resolve(Boolean(message.ok))
        break
      }
    }
  }

  private enqueue(id: string, task: () => Promise<void>) {
    const link = this.getLink(id)
    link.queue = link.queue.then(task, task)
    return link.queue
  }

  private getLink(id: string) {
    const existing = this.links.get(id)
    if (existing) return existing

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      iceCandidatePoolSize: 2,
      bundlePolicy: 'max-bundle',
    })
    const link: PeerLink = {
      pc,
      polite: this.id.localeCompare(id) < 0,
      makingOffer: false,
      ignoreOffer: false,
      settingRemoteAnswer: false,
      pendingIce: [],
      queue: Promise.resolve(),
      scale: 1,
      bitrateFactor: 1,
      cpuHits: 0,
      bandwidthHits: 0,
      stableHits: 0,
    }
    this.links.set(id, link)

    pc.onnegotiationneeded = async () => {
      if (this.disposed || this.links.get(id) !== link) return
      try {
        link.makingOffer = true
        await pc.setLocalDescription()
        if (this.disposed || this.links.get(id) !== link || !pc.localDescription) return
        this.send({ type: 'description', to: id, description: pc.localDescription.toJSON() })
      } catch {
        // Renegociação será tentada novamente pelo navegador.
      } finally {
        link.makingOffer = false
      }
    }

    pc.onicecandidate = (event) => {
      if (!event.candidate || this.disposed || this.links.get(id) !== link) return
      this.send({ type: 'candidate', to: id, candidate: event.candidate.toJSON() })
    }

    pc.ontrack = (event) => {
      let entry = this.remoteStreams.get(id)
      if (!entry) {
        entry = {
          stream: new MediaStream(),
          name: this.clients.get(id)?.name || 'Alguém',
        }
        this.remoteStreams.set(id, entry)
      }
      const current = entry
      const addTrack = (track: MediaStreamTrack) => {
        current.stream.getTracks()
          .filter((old) => old.kind === track.kind && old !== track)
          .forEach((old) => current.stream.removeTrack(old))
        if (!current.stream.getTracks().includes(track)) current.stream.addTrack(track)
      }
      const incoming = event.streams[0]
      if (incoming) {
        incoming.getTracks().forEach(addTrack)
      } else {
        addTrack(event.track)
      }
      this.emitPeers()
      this.emitStreams()
    }

    if (this.localStream) {
      this.addLocalTracks(pc)
      this.applyQualityToPeer(pc, link)
    }
    return link
  }

  private addLocalTracks(pc: RTCPeerConnection) {
    if (!this.localStream) return
    const senders = pc.getSenders()
    const video = this.localStream.getVideoTracks()[0]
    const audio = this.localStream.getAudioTracks()[0]
    if (video && !senders.some((sender) => sender.track?.kind === 'video')) {
      pc.addTrack(video, this.localStream)
    }
    if (audio && !senders.some((sender) => sender.track?.kind === 'audio')) {
      pc.addTrack(audio, this.localStream)
    }
  }

  private syncTracks() {
    if (this.localStream) {
      this.clients.forEach((_info, id) => this.getLink(id))
    }
    this.links.forEach((link) => {
      let changed = false
      if (this.localStream) {
        if (!link.pc.getSenders().length) {
          this.addLocalTracks(link.pc)
          changed = true
        }
        const senders = link.pc.getSenders()
        const video = this.localStream.getVideoTracks()[0]
        const audio = this.localStream.getAudioTracks()[0]
        const videoSender = senders.find((sender) => sender.track?.kind === 'video')
        const audioSender = senders.find((sender) => sender.track?.kind === 'audio')
        if (video && !videoSender) {
          link.pc.addTrack(video, this.localStream)
          changed = true
        }
        if (audio && !audioSender) {
          link.pc.addTrack(audio, this.localStream)
          changed = true
        }
        if (!video && videoSender) {
          link.pc.removeTrack(videoSender)
          changed = true
        }
        if (!audio && audioSender) {
          link.pc.removeTrack(audioSender)
          changed = true
        }
      } else {
        link.pc.getSenders().forEach((sender) => {
          if (sender.track) {
            link.pc.removeTrack(sender)
            changed = true
          }
        })
      }
      // Só reconfigura o encoder quando as tracks mudaram; evita engasgos durante o jogo.
      if (changed) this.applyQualityToPeer(link.pc, link)
    })
  }

  private async handleDescription(id: string, description?: RTCSessionDescriptionInit) {
    if (!description?.type || !description.sdp || this.disposed) return
    const link = this.getLink(id)
    link.ignoreOffer = false
    const isAnswer = description.type === 'answer'
    const readyForOffer =
      !link.makingOffer && (link.pc.signalingState === 'stable' || link.settingRemoteAnswer)
    const collision = description.type === 'offer' && !readyForOffer
    if (!link.polite && collision) {
      link.ignoreOffer = true
      return
    }

    try {
      if (isAnswer) link.settingRemoteAnswer = true
      await link.pc.setRemoteDescription(description)
      if (this.disposed || this.links.get(id) !== link) return
      if (description.type === 'offer') {
        await link.pc.setLocalDescription()
        if (this.disposed || this.links.get(id) !== link || !link.pc.localDescription) return
        this.send({
          type: 'description',
          to: id,
          description: link.pc.localDescription.toJSON(),
        })
      }
      await this.flushIce(link)
    } catch {
      // Descarta só esta descrição: fechar o link deixaria um tile preto.
    } finally {
      if (isAnswer) link.settingRemoteAnswer = false
    }
  }

  private async handleCandidate(id: string, candidate?: RTCIceCandidateInit) {
    if (!candidate || this.disposed) return
    const link = this.getLink(id)
    if (link.ignoreOffer) return
    const ufrag = link.pc.remoteDescription?.sdp?.match(/a=ice-ufrag:(.+)/)?.[1]
    if (candidate.usernameFragment && ufrag && candidate.usernameFragment !== ufrag) return
    if (!link.pc.remoteDescription) {
      link.pendingIce.push(candidate)
      return
    }
    try {
      await link.pc.addIceCandidate(candidate)
    } catch {
      // Candidato inválido ou de geração antiga: descarta sem derrubar o link.
    }
  }

  private async flushIce(link: PeerLink) {
    const queue = link.pendingIce.splice(0)
    for (const candidate of queue) {
      try {
        await link.pc.addIceCandidate(candidate)
      } catch {
        // Candidato descartado.
      }
    }
  }

  private applyQuality() {
    const settings = QUALITY[this.quality] ?? QUALITY.Equilibrada
    const video = this.localStream?.getVideoTracks()[0]
    if (video) {
      video.contentHint = settings.contentHint
      void video
        .applyConstraints({
          frameRate: { ideal: settings.frameRate, max: settings.frameRate },
        })
        .catch(() => {})
    }
    this.links.forEach((link) => this.applyQualityToPeer(link.pc, link))
  }

  private applyQualityToPeer(pc: RTCPeerConnection, link?: PeerLink) {
    const settings = QUALITY[this.quality] ?? QUALITY.Equilibrada
    const sourceHeight = this.localStream?.getVideoTracks()[0]?.getSettings().height ?? 0
    const baseScale =
      sourceHeight > settings.maxHeight
        ? Math.min(4, sourceHeight / settings.maxHeight)
        : 1
    const scale = Math.min(4, baseScale * (link?.scale ?? 1))
    const bitrate = Math.round(settings.bitrate * (link?.bitrateFactor ?? 1))
    pc.getSenders().forEach((sender) => {
      if (sender.track?.kind !== 'video') return
      try {
        const params = sender.getParameters()
        if (!params.encodings?.length) params.encodings = [{}]
        params.degradationPreference = settings.degradation
        params.encodings.forEach((encoding) => {
          encoding.maxBitrate = bitrate
          encoding.maxFramerate = settings.frameRate
          encoding.scaleResolutionDownBy = scale
          encoding.priority = settings.priority
        })
        void sender.setParameters(params).catch(() => {})
      } catch {
        // Ajuste fino: não interrompe a transmissão se falhar.
      }
    })
  }

  private startAdaptiveMonitor() {
    this.stopAdaptiveMonitor()
    this.adaptiveTimer = window.setInterval(() => {
      void this.sampleAdaptive()
    }, 4000)
  }

  private stopAdaptiveMonitor() {
    if (this.adaptiveTimer === null) return
    window.clearInterval(this.adaptiveTimer)
    this.adaptiveTimer = null
  }

  /**
   * Ajusta resolução/bitrate conforme o motivo real de limitação reportado pelo encoder.
   * Evita que a máquina ou a rede engasguem durante jogos, sem trocar de preset.
   */
  private async sampleAdaptive() {
    if (this.disposed || !this.localStream) return
    for (const link of this.links.values()) {
      if (link.pc.connectionState === 'closed') continue
      let reason: string | undefined
      try {
        const stats = await link.pc.getStats()
        stats.forEach((report) => {
          const entry = report as RTCStats & {
            kind?: string
            qualityLimitationReason?: string
          }
          if (entry.type === 'outbound-rtp' && entry.kind === 'video') {
            reason = entry.qualityLimitationReason
          }
        })
      } catch {
        continue
      }
      if (!reason) continue

      let changed = false
      if (reason === 'cpu') {
        link.cpuHits += 1
        link.bandwidthHits = 0
        link.stableHits = 0
        if (link.cpuHits >= 2 && link.scale < 2) {
          link.scale = Math.min(2, link.scale * 1.25)
          link.cpuHits = 0
          changed = true
        }
      } else if (reason === 'bandwidth') {
        link.bandwidthHits += 1
        link.cpuHits = 0
        link.stableHits = 0
        if (link.bandwidthHits >= 2 && link.bitrateFactor > 0.45) {
          link.bitrateFactor = Math.max(0.45, link.bitrateFactor * 0.75)
          link.bandwidthHits = 0
          changed = true
        }
      } else {
        link.cpuHits = 0
        link.bandwidthHits = 0
        link.stableHits += 1
        // Só recupera depois de 3 leituras boas seguidas, para não oscilar.
        if (link.stableHits >= 3 && (link.scale > 1 || link.bitrateFactor < 1)) {
          link.scale = Math.max(1, link.scale / 1.12)
          link.bitrateFactor = Math.min(1, link.bitrateFactor / 0.92)
          link.stableHits = 0
          changed = true
        }
      }
      if (changed) this.applyQualityToPeer(link.pc, link)
    }
  }

  private closeLink(id: string) {
    this.links.get(id)?.pc.close()
    this.links.delete(id)
    if (this.remoteStreams.delete(id)) this.emitStreams()
  }
}
