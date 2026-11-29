import { useEffect, useRef, useState } from 'react'
import { Background } from '../components/Background'
import { Icon } from '../components/Icons'
import { Logo } from '../components/Logo'
import StarBorder from '../components/StarBorder'
import { unreadCount, type SiteSettings } from '../settings'

type Props = {
  settings: SiteSettings
  onCreate: (code: string) => void
  onJoin: (code: string) => void
  onSettingsChange: (settings: SiteSettings) => void
  onAdmin: () => void
}

export function Home({ settings, onCreate, onJoin, onSettingsChange, onAdmin }: Props) {
  const [joinCode, setJoinCode] = useState('')
  const [privado, setPrivado] = useState(false)
  const [password, setPassword] = useState('')
  const [downloadNote, setDownloadNote] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const downloadTimer = useRef<number | null>(null)
  const notificationRef = useRef<HTMLDivElement | null>(null)

  const showDownloadNote = () => {
    setDownloadNote(true)
    if (downloadTimer.current) window.clearTimeout(downloadTimer.current)
    downloadTimer.current = window.setTimeout(() => setDownloadNote(false), 2600)
  }

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      if (downloadTimer.current) window.clearTimeout(downloadTimer.current)
    }
  }, [])

  const unread = unreadCount(settings)
  const notifications = [...settings.notifications].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  )

  const markRead = (id: string) =>
    onSettingsChange({
      ...settings,
      notifications: settings.notifications.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      ),
    })

  const markAllRead = () =>
    onSettingsChange({
      ...settings,
      notifications: settings.notifications.map((item) => ({ ...item, read: true })),
    })

  return (
    <div className="app-shell">
      <Background />

      <div className="relative z-10 flex h-full flex-col">
        <header className="relative z-50 flex shrink-0 items-center justify-between px-6 pt-6 md:px-12 md:pt-9">
          <div className="enter delay-1">
            <Logo />
          </div>

          <div className="enter-soft delay-4 flex items-center gap-2">
            <div ref={notificationRef} className="relative">
              <button
                type="button"
                aria-label="Notificações"
                aria-expanded={notificationOpen}
                onClick={() => setNotificationOpen((value) => !value)}
                className="glass-soft relative grid h-9 w-9 place-items-center rounded-full text-white/70 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
              >
                <Icon name="bell" size={15} />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#a99cff] ring-2 ring-[#0d0e1a]" />
                )}
              </button>

              {notificationOpen && (
                <div className="pop absolute right-0 top-[calc(100%+12px)] z-50 w-[min(86vw,300px)] rounded-[18px] border border-white/[0.12] bg-[#111220]/96 p-2 shadow-[0_18px_45px_rgba(0,0,0,0.55)] backdrop-blur-xl">
                  <div className="flex items-center justify-between px-2 pb-2 pt-1">
                    <span className="text-[11px] font-semibold text-white">Notificações</span>
                    {unread > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[10px] font-medium text-[#c3b9ff] transition-colors hover:text-white"
                      >
                        Marcar lidas
                      </button>
                    )}
                  </div>

                  <div className="max-h-[260px] overflow-y-auto">
                    {notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => markRead(item.id)}
                        className="flex w-full items-start gap-2.5 rounded-[13px] px-2 py-2 text-left transition-colors hover:bg-white/[0.06]"
                      >
                        <span
                          className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.read ? 'bg-white/20' : 'bg-[#a99cff]'}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-medium text-white/85">
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] leading-snug text-white/45">
                            {item.message}
                          </span>
                        </span>
                        {item.pinned && (
                          <Icon name="sparkles" size={11} className="mt-0.5 shrink-0 text-[#bdb2ff]/70" />
                        )}
                      </button>
                    ))}
                    {notifications.length === 0 && (
                      <p className="px-2 py-5 text-center text-[11px] text-white/35">
                        Nenhuma novidade agora.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label={settings.download.label}
                onClick={showDownloadNote}
                className="glass-soft flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-medium tracking-[0.01em] text-white/75 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
              >
                <Icon name="download" size={14} className="text-[#bdb2ff]" />
                <span className="hidden sm:inline">{settings.download.label}</span>
              </button>

              {downloadNote && (
                <div className="pop absolute right-0 top-[calc(100%+12px)] z-50 w-max rounded-[12px] border border-white/[0.12] bg-[#111220]/95 px-3 py-2 text-[10.5px] font-medium text-white/75 shadow-[0_14px_35px_rgba(0,0,0,0.5)] backdrop-blur-xl">
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#a99cff]" />
                    Em Desenvolvimento · v{settings.download.version}
                  </span>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 pb-8 md:px-10">
          <div className="flex w-full max-w-[1120px] flex-col items-center justify-center gap-5 lg:flex-row lg:items-center lg:gap-7">
            {/* Salas públicas */}
            <section className="glass glass-hover enter delay-2 flex w-full max-w-[520px] flex-col rounded-[30px] p-6 lg:h-[500px] lg:w-[356px] lg:shrink-0 lg:p-7">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Icon name="live" size={15} className="text-[#a99cff]" />
                    <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-white">
                      {settings.homeTexts.roomsTitle}
                    </h2>
                  </div>
                </div>
                <span className="glass-soft rounded-full px-2.5 py-1 text-[10px] font-medium text-white/65">
                  {settings.rooms.length} salas
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {settings.rooms.map((room, index) => (
                  <button
                    key={`${room.code}-${index}`}
                    type="button"
                    onClick={() => onJoin(room.code)}
                    className={`enter ${['delay-2', 'delay-3', 'delay-4', 'delay-5'][index] ?? 'delay-5'} group flex w-full items-center gap-3 rounded-[19px] border border-white/[0.06] bg-white/[0.025] p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.075] hover:shadow-[0_14px_30px_rgba(0,0,0,0.3)]`}
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] text-[11px] font-bold text-[#14151f]"
                      style={{
                        background: `linear-gradient(140deg, ${room.color}, rgba(255,255,255,0.65))`,
                      }}
                    >
                      {room.initials}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold tracking-[-0.01em] text-white/95">
                        {room.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-white/40">
                        {room.code} · por {room.owner}
                      </span>
                    </span>

                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-white/55">
                        <Icon name="users" size={13} />
                        {room.people}
                      </span>
                      {room.live ? (
                        <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.1em] text-[#77e0ad]">
                          <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#77e0ad]" />
                          AO VIVO
                        </span>
                      ) : (
                        <span className="text-[9px] font-medium tracking-[0.06em] text-white/30">
                          ABERTA
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-auto flex items-center gap-2 pt-5 text-[10.5px] text-white/35">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#a99cff]" />
                Atualizando agora
              </div>
            </section>

            {/* Criar / entrar */}
            <section className="glass glass-hover enter delay-3 relative flex w-full max-w-[548px] flex-col overflow-hidden rounded-[32px] p-7 lg:p-10">
              <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#7a69ff]/20 blur-[80px]" />

              <div className="relative">
                <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.045em] text-white md:text-[40px]">
                  {settings.homeTexts.headlineStart}{' '}
                  <span className="text-gradient">{settings.homeTexts.headlineAccent}</span>
                </h1>
                <p className="mt-3 max-w-[390px] text-[13px] leading-[1.6] text-white/55">
                  {settings.homeTexts.description}
                </p>
              </div>

              <div className="relative mt-7 flex items-center gap-3 rounded-[18px] border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <div
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] transition-colors duration-300 ${privado ? 'bg-[#8b7cff]/20 text-[#cbc2ff]' : 'bg-white/[0.06] text-white/55'}`}
                >
                  <Icon name={privado ? 'lock' : 'unlock'} size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-white/90">Privar</div>
                  <div className="mt-0.5 text-[10.5px] text-white/40">
                    Só entra quem tiver a senha
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Privar sala"
                  aria-pressed={privado}
                  onClick={() => setPrivado((value) => !value)}
                  className="switch-track shrink-0"
                  data-on={privado}
                >
                  <span className="switch-thumb block" />
                </button>
              </div>

              {privado && (
                <div className="pop mt-3">
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Senha da sala"
                    className="field h-12 px-4 text-[13px]"
                  />
                </div>
              )}

              <div className="relative mt-6">
                <StarBorder
                  as="button"
                  type="button"
                  onClick={() => onCreate(privado ? password : '')}
                  className="relative flex h-[54px] w-full !px-0 !py-0 text-[14px] font-semibold tracking-[-0.01em] transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0"
                  color="#d9d3ff"
                  trailColor="#8d7cff"
                  duration={4.2}
                  thickness={1.1}
                  radius={17}
                  trailLength={0.36}
                  stars={1}
                  glow={0.72}
                  sparkle
                  hover="brighten"
                  clickPulse
                  backgroundColor="linear-gradient(115deg, #8b7cff 0%, #6aa8ff 100%)"
                  textColor="#ffffff"
                  borderColor="rgba(255,255,255,0.42)"
                >
                  <span className="flex items-center justify-center gap-2">
                    {settings.homeTexts.createLabel}
                    <Icon name="arrow" size={17} />
                  </span>
                </StarBorder>

                <div className="pill-divider my-5 text-center text-[10px] font-medium tracking-[0.1em] text-white/30">
                  {settings.homeTexts.joinHint}
                </div>

                <div className="flex gap-2.5">
                  <input
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && joinCode.trim()) onJoin(joinCode.trim())
                    }}
                    placeholder={settings.homeTexts.joinPlaceholder}
                    maxLength={8}
                    className="field h-12 min-w-0 flex-1 px-4 text-[13px] font-medium tracking-[0.14em]"
                  />
                  <button
                    type="button"
                    onClick={() => onJoin(joinCode.trim() || 'TDG-NOVA')}
                    className="glass-soft h-12 shrink-0 rounded-[16px] px-5 text-[12.5px] font-semibold text-white/90 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.1]"
                  >
                    {settings.homeTexts.enterLabel}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </main>

        <footer className="shrink-0 pb-5 text-center text-[9px] font-medium tracking-[0.24em] text-white/35">
          TDG · COMPARTILHAR TELA
          <button
            type="button"
            onClick={onAdmin}
            title="Abrir área admin (/admin)"
            className="glass-soft ml-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 align-middle text-[9px] tracking-[0.12em] text-white/70 transition-colors hover:border-white/25 hover:text-white"
          >
            <Icon name="lock" size={10} />
            ADMIN
          </button>
        </footer>
      </div>
    </div>
  )
}
