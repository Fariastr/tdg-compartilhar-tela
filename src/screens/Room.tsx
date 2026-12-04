import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Background } from '../components/Background'
import { Icon, type IconName } from '../components/Icons'
import { Logo } from '../components/Logo'
import RippleDistortion from '../components/RippleDistortion'
import StarBorder from '../components/StarBorder'
import { qualityOptions, randomCartoonName, type Participant } from '../data'
import {
  RoomSession,
  type QualityLabel,
  type RoomPeer,
  type SharedStream,
} from '../services/roomSession'
import type { SignalStatus } from '../services/signal'

type Props = {
  code: string
  initialPassword: string
  onExit: () => void
  onIdentify?: (name: string) => void
}

type Panel = 'people' | 'lock' | 'quality' | null

const participantColors = ['#8b7cff', '#f2c94c', '#7cc576', '#f77646', '#6aa8ff', '#ff9f7a']

const QUALITY_KEY = 'tdg-quality-v1'
const QUALITY_LABELS: QualityLabel[] = ['Jogo', 'Nítida', 'Equilibrada', 'Mais leve']

function initialQuality(): QualityLabel {
  try {
    const saved = window.localStorage.getItem(QUALITY_KEY)
    return saved && QUALITY_LABELS.includes(saved as QualityLabel)
      ? (saved as QualityLabel)
      : 'Equilibrada'
  } catch {
    return 'Equilibrada'
  }
}

function ControlButton({
  icon,
  label,
  onClick,
  active = false,
  danger = false,
}: {
  icon: IconName
  label: string
  onClick: () => void
  active?: boolean
  danger?: boolean
}) {
  return (
    <div className="control-item relative">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="icon-button h-12 w-12"
        data-active={active}
        data-danger={danger}
      >
        <Icon name={icon} size={19} />
      </button>
      <span className="tooltip-label">{label}</span>
    </div>
  )
}

function PanelCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="glass pop absolute bottom-[112px] left-1/2 z-40 w-[min(92vw,340px)] -translate-x-1/2 rounded-[26px] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-white">{title}</h3>
        <span className="h-1.5 w-1.5 rounded-full bg-[#a99cff]/70" />
      </div>
      {children}
    </div>
  )
}

function StreamTile({
  item,
  big = false,
  selected = false,
  onSelect,
  volume,
  onVolume,
}: {
  item: SharedStream
  big?: boolean
  selected?: boolean
  onSelect?: () => void
  volume: number
  onVolume: (value: number) => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (video.srcObject !== item.stream) video.srcObject = item.stream
    video.volume = item.local ? 0 : volume
    video.muted = item.local || volume === 0
    const play = () => void video.play().catch(() => {})
    const recover = () => {
      if (video.srcObject) play()
    }
    play()
    // As tracks remotas podem chegar depois do elemento: tenta de novo quando houver mídia.
    video.addEventListener('loadedmetadata', play)
    video.addEventListener('canplay', play)
    // Se o vídeo engasgar ou a aba voltar ao foco, retoma a reprodução sem recarregar o stream.
    video.addEventListener('waiting', recover)
    video.addEventListener('stalled', recover)
    document.addEventListener('visibilitychange', recover)
    return () => {
      video.removeEventListener('loadedmetadata', play)
      video.removeEventListener('canplay', play)
      video.removeEventListener('waiting', recover)
      video.removeEventListener('stalled', recover)
      document.removeEventListener('visibilitychange', recover)
    }
  }, [item.stream, item.local, volume])

  const stop = (event: React.MouseEvent | React.PointerEvent) => event.stopPropagation()

  return (
    <div
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-label={onSelect ? `Destacar tela de ${item.name}` : undefined}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onSelect()
        }
      }}
      className={`group relative overflow-hidden bg-[linear-gradient(160deg,#090d1a,#04060d)] ${
        big ? 'h-full w-full rounded-[24px]' : 'aspect-video w-full shrink-0 rounded-[18px]'
      } ${onSelect ? 'cursor-pointer' : ''} ${
        selected && !big ? 'ring-2 ring-[#7fdcff]/60' : 'ring-1 ring-white/10'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="absolute inset-0 h-full w-full object-contain"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04060d]/85 via-transparent to-[#04060d]/50" />

      <div
        className={`absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/15 bg-[#0b0c17]/70 backdrop-blur-xl ${
          big ? 'px-3 py-2 md:left-5 md:top-5' : 'px-2.5 py-1.5'
        }`}
      >
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#ff7b8a]" />
        <span className={`font-semibold tracking-[0.12em] text-white/90 ${big ? 'text-[10px]' : 'text-[8px]'}`}>
          AO VIVO
        </span>
        {big && (
          <>
            <span className="h-3 w-px bg-white/20" />
            <span className="max-w-[140px] truncate text-[10.5px] font-medium text-white/60">
              Tela do {item.local ? 'Você' : item.name}
            </span>
          </>
        )}
      </div>

      {!big && (
        <span className="absolute bottom-2 left-2.5 max-w-[calc(100%-16px)] truncate text-[9.5px] font-medium text-white/80">
          {item.local ? 'Você' : item.name}
        </span>
      )}

      {!item.local && (
        <div
          className={`absolute flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0c17]/78 backdrop-blur-xl ${
            big ? 'bottom-4 right-4 px-2.5 py-1.5' : 'bottom-1.5 right-1.5 px-1.5 py-1'
          }`}
          onPointerDown={stop}
          onClick={stop}
        >
          <button
            type="button"
            aria-label={volume === 0 ? `Ativar som de ${item.name}` : `Silenciar ${item.name}`}
            onClick={() => onVolume(volume === 0 ? 0.8 : 0)}
            className="text-white/70 transition-colors hover:text-white"
          >
            <Icon name={volume === 0 ? 'mute' : 'volume'} size={big ? 15 : 12} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-label={`Volume de ${item.name}`}
            onChange={(event) => onVolume(Number(event.target.value))}
            className={`accent-[#a99cff] ${big ? 'w-20' : 'w-10'}`}
          />
        </div>
      )}
    </div>
  )
}

export function Room({ code, initialPassword, onExit, onIdentify }: Props) {
  const [showNamePicker, setShowNamePicker] = useState(true)
  const [suggestedName, setSuggestedName] = useState(() => randomCartoonName())
  const [nameDraft, setNameDraft] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [myId, setMyId] = useState('')
  const [peers, setPeers] = useState<RoomPeer[]>([])
  const [streams, setStreams] = useState<SharedStream[]>([])
  const [status, setStatus] = useState<SignalStatus>('connecting')
  const [spotlightId, setSpotlightId] = useState<string | null>(null)
  const [volumes, setVolumes] = useState<Record<string, number>>({})
  const [panel, setPanel] = useState<Panel>(null)
  const [locked, setLocked] = useState(initialPassword.length > 0)
  const [unlocked, setUnlocked] = useState(initialPassword.length === 0)
  const [passwordDraft, setPasswordDraft] = useState(initialPassword)
  const [unlockDraft, setUnlockDraft] = useState('')
  const [unlockError, setUnlockError] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [quality, setQuality] = useState<QualityLabel>(initialQuality)
  const qualityRef = useRef<QualityLabel>(quality)
  const [toast, setToast] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [cinema, setCinema] = useState(false)

  const toastTimer = useRef<number | null>(null)
  const copiedTimer = useRef<number | null>(null)
  const sessionRef = useRef<RoomSession | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const mounted = useRef(true)

  const showToast = useCallback((message: string) => {
    if (!mounted.current) return
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      if (mounted.current) setToast(null)
    }, 2600)
  }, [])

  useEffect(() => {
    mounted.current = true
    const session = new RoomSession(code, {
      onPeers: (next) => {
        if (mounted.current) setPeers(next)
      },
      onStreams: (next) => {
        if (mounted.current) setStreams(next)
      },
      onLocked: (value) => {
        if (!mounted.current) return
        setLocked(value)
        if (!value) setUnlocked(true)
        else if (!session.isSharing) setUnlocked(false)
      },
      onStatus: (next) => {
        if (mounted.current) setStatus(next)
      },
      onError: showToast,
    })
    sessionRef.current = session
    session.setQuality(qualityRef.current)
    setMyId(session.id)
    if (initialPassword) {
      session.setLocked(true, initialPassword)
      setUnlocked(true)
    }

    return () => {
      mounted.current = false
      session.dispose()
      sessionRef.current = null
      setMyId('')
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
    }
  }, [code, initialPassword, showToast])

  useEffect(() => {
    if (!showNamePicker && displayName) sessionRef.current?.identify(displayName)
  }, [showNamePicker, displayName])

  useEffect(() => {
    if (!streams.length) {
      setSpotlightId(null)
      return
    }
    if (!streams.some((item) => item.id === spotlightId)) {
      setSpotlightId(streams.find((item) => item.local)?.id ?? streams[0].id)
    }
  }, [streams, spotlightId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanel(null)
        setCinema(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const onChange = () => {
      setFullscreen(document.fullscreenElement === stageRef.current)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!cinema) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [cinema])

  const participants = useMemo<Participant[]>(() => {
    return peers.map((peer, index) => {
      const isMe = peer.id === myId
      const name = isMe ? displayName || 'Você' : peer.name || 'Alguém'
      return {
        name,
        initials: name.slice(0, 2).toUpperCase(),
        color: participantColors[index % participantColors.length],
        status: isMe ? 'Você' : peer.sharing ? 'Transmitindo' : 'Assistindo',
      }
    })
  }, [peers, displayName, myId])

  const spotlight = streams.find((item) => item.id === spotlightId) ?? streams[0] ?? null
  const thumbnails = streams.filter((item) => item.id !== spotlight?.id)
  const fullscreenActive = fullscreen || cinema

  const volumeOf = (id: string) => volumes[id] ?? 0.8
  const changeVolume = (id: string, value: number) =>
    setVolumes((current) => ({ ...current, [id]: value }))

  const finishName = (chosen: string | null) => {
    const finalName = chosen?.trim() || randomCartoonName()
    setDisplayName(finalName)
    setShowNamePicker(false)
    sessionRef.current?.identify(finalName)
    onIdentify?.(finalName)
    showToast(`Você entrou como ${finalName}`)
  }

  const unlockRoom = async () => {
    const session = sessionRef.current
    if (!session || !unlockDraft.trim() || unlocking) return
    setUnlocking(true)
    setUnlockError(false)
    try {
      const ok = await session.requestUnlock(unlockDraft)
      if (!mounted.current) return
      if (ok) {
        setUnlocked(true)
        setUnlockDraft('')
        showToast('Você entrou na sala')
      } else {
        setUnlockError(true)
      }
    } finally {
      if (mounted.current) setUnlocking(false)
    }
  }

  const togglePanel = (next: Exclude<Panel, null>) => {
    setPanel((current) => (current === next ? null : next))
  }

  const copyLink = async () => {
    const origin = window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://tdg.gg'
    const link = `${origin}/sala/${code}`
    let ok = false
    try {
      await navigator.clipboard.writeText(link)
      ok = true
    } catch {
      const input = document.createElement('textarea')
      input.value = link
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      ok = document.execCommand('copy')
      input.remove()
    }
    if (!ok) {
      showToast('Não foi possível copiar o link')
      return
    }
    setCopied(true)
    showToast('Link copiado!')
    if (copiedTimer.current) window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => {
      if (mounted.current) setCopied(false)
    }, 1800)
  }

  const toggleFullscreen = async () => {
    const stage = stageRef.current
    if (!stage) return
    if (fullscreenActive) {
      setCinema(false)
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen().catch(() => {})
      }
      return
    }
    // Ativa o modo imersivo na hora; a tela cheia nativa é um bônus quando disponível.
    setCinema(true)
    if (stage.requestFullscreen && document.fullscreenEnabled) {
      try {
        await stage.requestFullscreen()
      } catch {
        // O modo imersivo já está ativo.
      }
    }
  }

  const toggleTransmit = async () => {
    const session = sessionRef.current
    if (!session) return
    if (session.isSharing) {
      session.stopSharing()
      showToast('Transmissão encerrada')
      return
    }
    try {
      const stream = await session.startSharing()
      setSpotlightId(session.id)
      const surface = stream?.getVideoTracks()[0]?.getSettings().displaySurface
      showToast(
        surface === 'monitor'
          ? 'Compartilhando. Para jogos, compartilhe a janela do jogo'
          : 'Sua tela está sendo compartilhada',
      )
    } catch (error) {
      const message = error instanceof Error && error.name === 'NotAllowedError'
        ? 'Compartilhamento cancelado'
        : error instanceof Error
          ? error.message
          : 'Não foi possível compartilhar a tela'
      showToast(message)
    }
  }

  const saveLock = () => {
    const session = sessionRef.current
    if (!session) return
    if (locked && !passwordDraft.trim()) {
      showToast('Digite uma senha para trancar')
      return
    }
    session.setLocked(locked, passwordDraft)
    setUnlocked(true)
    showToast(locked ? 'Sala trancada' : 'Sala aberta')
    setPanel(null)
  }

  return (
    <div className="app-shell">
      {streams.length === 0 ? (
        <Background compact />
      ) : (
        <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(76,110,255,0.10),transparent_62%)]" />
      )}

      <div className="relative z-10 flex h-full flex-col">
        {/* Barra superior */}
        <header className="flex shrink-0 items-center justify-between gap-4 px-5 pt-5 md:px-9 md:pt-7">
          <div className="enter flex min-w-0 items-center gap-4">
            <Logo compact />
            <div className="glass-soft hidden items-center gap-2 rounded-full px-3 py-1.5 sm:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status === 'online' ? 'bg-[#7cc576]' : status === 'offline' ? 'bg-[#ff7b8a]' : 'bg-white/35'
                }`}
                title={status === 'online' ? 'Conectado' : status === 'offline' ? 'Reconectando' : 'Conectando'}
              />
              <span className="text-[11px] font-medium tracking-[0.12em] text-white/75">{code}</span>
              <button
                type="button"
                aria-label="Copiar link"
                onClick={() => void copyLink()}
                className="text-white/45 transition-colors hover:text-white"
              >
                <Icon name="copy" size={13} />
              </button>
            </div>
          </div>

          <div className="enter delay-1 flex items-center gap-3">
            <div className="flex -space-x-2">
              {participants.slice(0, 4).map((person, index) => (
                <span
                  key={`${person.name}-${index}`}
                  title={person.name}
                  className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#0b0c17] text-[9px] font-bold text-[#151622]"
                  style={{ background: `linear-gradient(140deg, ${person.color}, rgba(255,255,255,0.7))` }}
                >
                  {person.initials}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => togglePanel('people')}
              className="glass-soft flex h-9 items-center gap-2 rounded-full px-3.5 text-[11px] font-medium text-white/70 transition-colors hover:text-white"
            >
              <Icon name="users" size={14} />
              {participants.length} na sala
            </button>
          </div>
        </header>

        {/* Palco com tela principal + faixa inferior de miniaturas */}
        <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 pb-24 pt-6 md:px-8">
          <div
            ref={stageRef}
            className={`stage-frame stage-screen ${cinema ? 'stage-screen--cinema' : ''} enter delay-2 flex h-full min-h-[min(60dvh,460px)] max-h-[calc(100dvh-245px)] w-full max-w-[1180px] flex-col gap-3 min-[980px]:min-h-0`}
          >
            <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-[24px] bg-[linear-gradient(160deg,#090d1a,#04060d)] ring-1 ring-inset ring-white/15">
              {spotlight ? (
                <StreamTile
                  key={spotlight.id}
                  item={spotlight}
                  big
                  volume={volumeOf(spotlight.id)}
                  onVolume={(value) => changeVolume(spotlight.id, value)}
                />
              ) : (
                <>
                  <RippleDistortion
                    src="/screen-mock.svg"
                    className="absolute inset-0 h-full w-full rounded-[24px]"
                    strength={0.3}
                    swirl={0.22}
                    rings={2}
                    spread={2.4}
                    fade={3}
                    spacing={18}
                    glint={0.1}
                    tint="#7fdcff"
                    tintAmount={0.1}
                    grayscale={false}
                    trigger="both"
                    clickStrength={0.7}
                    quality="medium"
                  />
                  <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/15 bg-[#0b0c17]/70 px-3 py-2 backdrop-blur-xl">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/35" />
                    <span className="text-[10px] font-semibold tracking-[0.12em] text-white/90">PRONTO</span>
                    <span className="h-3 w-px bg-white/20" />
                    <span className="text-[10.5px] font-medium text-white/60">Aguardando tela</span>
                  </div>
                </>
              )}

              {spotlight && (
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={fullscreenActive ? 'Sair da tela cheia' : 'Ver em tela cheia'}
                  title={fullscreenActive ? 'Sair da tela cheia' : 'Ver em tela cheia'}
                  className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0b0c17]/70 text-white/80 backdrop-blur-xl transition-colors hover:text-white md:right-4 md:top-4"
                >
                  <Icon name={fullscreenActive ? 'minimize' : 'maximize'} size={15} />
                </button>
              )}
            </div>

            {thumbnails.length > 0 && (
              <div className="flex shrink-0 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {thumbnails.map((item) => (
                  <div key={item.id} className="w-[150px] shrink-0 snap-start sm:w-[172px]">
                    <StreamTile
                      item={item}
                      onSelect={() => setSpotlightId(item.id)}
                      volume={volumeOf(item.id)}
                      onVolume={(value) => changeVolume(item.id, value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* Painéis */}
        {panel === 'people' && (
          <PanelCard title="Na sala">
            <div className="flex flex-col gap-1">
              {participants.map((person, index) => (
                <div key={`${person.name}-${index}`} className="flex items-center gap-3 rounded-2xl px-2 py-2">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[10px] font-bold text-[#151622]"
                    style={{ background: `linear-gradient(140deg, ${person.color}, rgba(255,255,255,0.7))` }}
                  >
                    {person.initials}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-white/90">
                    {person.name}
                  </span>
                  <span
                    className={`text-[10px] font-medium ${person.status === 'Transmitindo' ? 'text-[#ff9aa5]' : 'text-white/40'}`}
                  >
                    {person.status}
                  </span>
                </div>
              ))}
            </div>
          </PanelCard>
        )}

        {panel === 'lock' && (
          <PanelCard title="Trancar sala">
            <p className="mb-4 text-[11.5px] leading-relaxed text-white/45">
              Só entra quem souber a senha.
            </p>
            <div className="mb-3 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
              <span className="flex items-center gap-2 text-[12px] text-white/85">
                <Icon name={locked ? 'lock' : 'unlock'} size={16} className="text-[#bcb0ff]" />
                {locked ? 'Sala trancada' : 'Sala aberta'}
              </span>
              <button
                type="button"
                aria-label="Alternar tranca"
                onClick={() => setLocked((value) => !value)}
                className="switch-track"
                data-on={locked}
              >
                <span className="switch-thumb block" />
              </button>
            </div>
            {locked && (
              <input
                value={passwordDraft}
                onChange={(event) => setPasswordDraft(event.target.value)}
                placeholder="Senha da sala"
                className="field h-11 px-4 text-[12.5px]"
              />
            )}
            <button
              type="button"
              onClick={saveLock}
              className="accent-gradient accent-glow mt-4 h-11 w-full rounded-[15px] text-[12.5px] font-semibold text-white"
            >
              Salvar
            </button>
          </PanelCard>
        )}

        {panel === 'quality' && (
          <PanelCard title="Qualidade">
            <div className="flex flex-col gap-2">
              {qualityOptions.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => {
                    const next = option.label as QualityLabel
                    qualityRef.current = next
                    setQuality(next)
                    sessionRef.current?.setQuality(next)
                    try {
                      window.localStorage.setItem(QUALITY_KEY, next)
                    } catch {
                      // Sem armazenamento: a escolha vale só nesta sessão.
                    }
                    showToast(`Qualidade: ${option.label}`)
                    setPanel(null)
                  }}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                    quality === option.label
                      ? 'border-[#8b7cff]/50 bg-[#8b7cff]/15'
                      : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <span>
                    <span className="block text-[12.5px] font-medium text-white/90">{option.label}</span>
                    <span className="mt-0.5 block text-[10.5px] text-white/40">{option.detail}</span>
                  </span>
                  {quality === option.label && <Icon name="check" size={16} className="text-[#c5bcff]" />}
                </button>
              ))}
            </div>
          </PanelCard>
        )}

        {/* Controles flutuantes */}
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-30 -translate-x-1/2">
          <div className="glass pointer-events-auto enter delay-3 flex items-center gap-2 rounded-[26px] p-2.5 shadow-[0_24px_70px_rgba(0,0,0,0.6)]">
            <div className="control-item relative">
              <StarBorder
                as="button"
                type="button"
                onClick={() => void toggleTransmit()}
                className={`flex h-12 w-[132px] !px-0 !py-0 text-[12px] font-semibold transition-transform duration-300 hover:-translate-y-0.5 ${streams.some((item) => item.local) ? '' : 'accent-glow'}`}
                color="#dcd6ff"
                trailColor="#8d7cff"
                duration={3.6}
                thickness={1}
                radius={17}
                trailLength={0.4}
                stars={1}
                glow={0.68}
                sparkle
                hover="brighten"
                backgroundColor={streams.some((item) => item.local) ? 'rgba(255,255,255,0.1)' : 'linear-gradient(115deg, #8b7cff, #6aa8ff)'}
                textColor="#ffffff"
                borderColor="rgba(255,255,255,0.36)"
              >
                <span className="flex items-center justify-center gap-2">
                  <Icon name={streams.some((item) => item.local) ? 'stop' : 'play'} size={14} />
                  {streams.some((item) => item.local) ? 'Parar' : 'Transmitir'}
                </span>
              </StarBorder>
              <span className="tooltip-label">
                {streams.some((item) => item.local) ? 'Parar transmissão' : 'Compartilhar sua tela'}
              </span>
            </div>

            <ControlButton icon="copy" label="Copiar link" onClick={() => void copyLink()} active={copied} />
            <ControlButton
              icon="users"
              label="Participantes"
              onClick={() => togglePanel('people')}
              active={panel === 'people'}
            />
            <ControlButton
              icon={locked ? 'lock' : 'unlock'}
              label="Trancar sala"
              onClick={() => togglePanel('lock')}
              active={panel === 'lock' || locked}
            />
            <ControlButton
              icon="sliders"
              label="Qualidade"
              onClick={() => togglePanel('quality')}
              active={panel === 'quality'}
            />
            <span className="mx-0.5 h-7 w-px bg-white/10" />
            <ControlButton icon="exit" label="Sair da sala" onClick={onExit} danger />
          </div>
        </div>

        {/* Aviso */}
        {toast && (
          <div className="pop pointer-events-none absolute bottom-[112px] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/12 bg-[#10111f]/92 px-4 py-2.5 text-[11.5px] font-medium text-white/90 shadow-[0_14px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl">
            <span className="flex items-center gap-2">
              <Icon name="check" size={14} className="text-[#a99cff]" />
              {toast}
            </span>
          </div>
        )}

        {/* Senha da sala */}
        {locked && !unlocked && !streams.some((item) => item.local) && (
          <div className="pop absolute left-1/2 top-[92px] z-50 w-[min(92vw,390px)] -translate-x-1/2">
            <div className="glass rounded-[28px] p-6 shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
              <h3 className="text-[21px] font-semibold tracking-[-0.035em] text-white">Senha da sala</h3>
              <p className="mt-1.5 text-[11.5px] text-white/45">Digite a senha para entrar.</p>
              <input
                autoFocus
                type="password"
                value={unlockDraft}
                onChange={(event) => {
                  setUnlockDraft(event.target.value)
                  setUnlockError(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void unlockRoom()
                }}
                placeholder="Senha da sala"
                className={`field mt-5 h-12 px-4 text-[13px] ${unlockError ? '!border-[#ff7b8a]/60' : ''}`}
              />
              {unlockError && <p className="mt-2 text-[11px] text-[#ff9aa5]">Senha incorreta.</p>}
              <button
                type="button"
                onClick={() => void unlockRoom()}
                disabled={unlocking || !unlockDraft.trim()}
                className="accent-gradient accent-glow mt-4 h-11 w-full rounded-[15px] text-[12.5px] font-semibold text-white disabled:opacity-60"
              >
                {unlocking ? 'Entrando...' : 'Entrar'}
              </button>
            </div>
          </div>
        )}

        {/* Nome opcional */}
        {showNamePicker && unlocked && (
          <div className="pop absolute left-1/2 top-[92px] z-50 w-[min(92vw,390px)] -translate-x-1/2">
            <div className="glass rounded-[28px] p-6 shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
              <h3 className="text-[21px] font-semibold tracking-[-0.035em] text-white">Nome</h3>

              <input
                autoFocus
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') finishName(nameDraft)
                }}
                placeholder="Seu nome (opcional)"
                className="field mt-5 h-12 px-4 text-[13px]"
              />

              <button
                type="button"
                onClick={() => {
                  const next = randomCartoonName()
                  setSuggestedName(next)
                  setNameDraft(next)
                }}
                className="mt-3 flex w-full items-center justify-between rounded-[16px] border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-left transition-colors hover:bg-white/[0.07]"
              >
                <span className="flex items-center gap-2.5">
                  <Icon name="dice" size={16} className="text-[#b9adff]" />
                  <span className="text-[11.5px] text-white/55">Surpreenda-me</span>
                </span>
                <span className="text-[11.5px] font-semibold text-white/85">{suggestedName}</span>
              </button>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => finishName(null)}
                  className="glass-soft h-11 rounded-[15px] text-[12.5px] font-semibold text-white/70 transition-all duration-300 hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                >
                  Pular
                </button>
                <button
                  type="button"
                  onClick={() => finishName(nameDraft)}
                  className="accent-gradient accent-glow h-11 rounded-[15px] text-[12.5px] font-semibold text-white"
                >
                  Entrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
