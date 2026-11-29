import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Background } from '../components/Background'
import { Icon, type IconName } from '../components/Icons'
import { Logo } from '../components/Logo'
import { randomCode, type PublicRoom } from '../data'
import { auth, authMode, type AdminSession } from '../services/auth'
import { loadSettings, type SiteSettings, type SiteNotification } from '../settings'

type Props = {
  settings: SiteSettings
  onChange: (settings: SiteSettings) => void
  onExit: () => void
}

type Tab = 'overview' | 'notifications' | 'rooms' | 'texts' | 'download' | 'security'

const tabs: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Visão geral', icon: 'sparkles' },
  { id: 'notifications', label: 'Notificações', icon: 'bell' },
  { id: 'rooms', label: 'Salas públicas', icon: 'users' },
  { id: 'texts', label: 'Textos da home', icon: 'cards' },
  { id: 'download', label: 'Download', icon: 'download' },
  { id: 'security', label: 'Segurança', icon: 'lock' },
]

const roomColors = ['#8b7cff', '#f2c94c', '#7cc576', '#f77646', '#6aa8ff', '#ff9f7a']

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.12em] text-white/35">
        {label}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="field h-11 px-3.5 text-[12.5px]"
      />
    </label>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" onClick={onChange} className="flex items-center gap-2.5 text-left">
      <span className="switch-track shrink-0" data-on={checked}>
        <span className="switch-thumb block" />
      </span>
      <span className="text-[11.5px] text-white/65">{label}</span>
    </button>
  )
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="glass-soft rounded-[24px] p-5">
      <div className="mb-4">
        <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-[11px] text-white/40">{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}

export function Admin({ settings, onChange, onExit }: Props) {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [passwordDraft, setPasswordDraft] = useState('')
  const [loginError, setLoginError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<Tab>('overview')
  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeMessage, setNoticeMessage] = useState('')
  const [noticePinned, setNoticePinned] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordChanged, setPasswordChanged] = useState(false)
  const [saved, setSaved] = useState(false)
  const [restoreArmed, setRestoreArmed] = useState(false)
  const savedTimer = useRef<number | null>(null)
  const restoreTimer = useRef<number | null>(null)
  const passwordTimer = useRef<number | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    auth.getSession().then((found) => {
      if (!mounted.current) return
      setSession(found)
      setCheckingSession(false)
    })
    return () => {
      mounted.current = false
      if (savedTimer.current) window.clearTimeout(savedTimer.current)
      if (restoreTimer.current) window.clearTimeout(restoreTimer.current)
      if (passwordTimer.current) window.clearTimeout(passwordTimer.current)
    }
  }, [])

  const commit = (next: SiteSettings) => {
    onChange(next)
    setSaved(true)
    if (savedTimer.current) window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSaved(false), 1600)
  }

  const tryLogin = async () => {
    if (busy || !passwordDraft) return
    setBusy(true)
    setLoginError('')
    try {
      const found = await auth.login(passwordDraft)
      if (mounted.current) {
        setSession(found)
        setPasswordDraft('')
      }
    } catch (error) {
      if (mounted.current) {
        setLoginError(error instanceof Error ? error.message : 'Não foi possível entrar.')
      }
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const logout = async () => {
    try {
      await auth.logout()
    } catch {
      // Mesmo se o servidor falhar, a sessão local é encerrada.
    } finally {
      if (mounted.current) setSession(null)
    }
  }

  const savePassword = async () => {
    setPasswordError('')
    setPasswordChanged(false)
    try {
      await auth.changePassword(currentPassword, newPassword)
      if (authMode === 'local') onChange(loadSettings())
      if (!mounted.current) return
      setCurrentPassword('')
      setNewPassword('')
      setPasswordChanged(true)
      if (passwordTimer.current) window.clearTimeout(passwordTimer.current)
      passwordTimer.current = window.setTimeout(() => setPasswordChanged(false), 2200)
    } catch (error) {
      if (mounted.current) {
        setPasswordError(error instanceof Error ? error.message : 'Não foi possível salvar.')
      }
    }
  }

  if (!session) {
    return (
      <div className="app-shell">
        <Background compact />
        <div className="relative z-10 flex h-full items-center justify-center px-5">
          <div className="glass w-[min(92vw,390px)] rounded-[30px] p-7">
            <Logo compact />
            <h1 className="mt-7 text-[26px] font-semibold tracking-[-0.04em] text-white">
              Área admin
            </h1>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/45">
              {authMode === 'api'
                ? 'Entre com a senha do painel.'
                : 'Acesso local deste navegador. Nada é enviado para lugar nenhum.'}
            </p>

            <input
              autoFocus
              type="password"
              value={passwordDraft}
              disabled={checkingSession || busy}
              onChange={(event) => {
                setPasswordDraft(event.target.value)
                setLoginError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void tryLogin()
              }}
              placeholder="Senha do painel"
              className={`field mt-6 h-12 px-4 text-[13px] disabled:opacity-50 ${loginError ? '!border-[#ff7b8a]/60' : ''}`}
            />
            {loginError && <p className="mt-2 text-[11px] text-[#ff9aa5]">{loginError}</p>}

            <button
              type="button"
              onClick={() => void tryLogin()}
              disabled={checkingSession || busy}
              className="accent-gradient accent-glow mt-4 h-12 w-full rounded-[15px] text-[12.5px] font-semibold text-white disabled:opacity-60"
            >
              {checkingSession ? 'Verificando...' : busy ? 'Entrando...' : 'Entrar no painel'}
            </button>

            {authMode === 'local' && settings.password === 'admin' && (
              <p className="mt-3 text-center text-[10px] text-white/30">
                Senha inicial: <span className="text-white/55">admin</span>
              </p>
            )}

            <button
              type="button"
              onClick={onExit}
              className="mt-5 w-full text-center text-[11px] text-white/40 transition-colors hover:text-white/80"
            >
              Voltar ao site
            </button>
          </div>
        </div>
      </div>
    )
  }

  const updateTexts = (patch: Partial<SiteSettings['homeTexts']>) =>
    commit({ ...settings, homeTexts: { ...settings.homeTexts, ...patch } })

  const updateDownload = (patch: Partial<SiteSettings['download']>) =>
    commit({ ...settings, download: { ...settings.download, ...patch } })

  const addNotification = () => {
    if (!noticeTitle.trim()) return
    const item: SiteNotification = {
      id: `notice-${Date.now().toString(36)}`,
      title: noticeTitle.trim(),
      message: noticeMessage.trim(),
      pinned: noticePinned,
      read: false,
    }
    commit({ ...settings, notifications: [item, ...settings.notifications] })
    setNoticeTitle('')
    setNoticeMessage('')
    setNoticePinned(false)
  }

  const patchNotification = (id: string, patch: Partial<SiteNotification>) =>
    commit({
      ...settings,
      notifications: settings.notifications.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    })

  const patchRoom = (index: number, patch: Partial<PublicRoom>) =>
    commit({
      ...settings,
      rooms: settings.rooms.map((room, i) => (i === index ? { ...room, ...patch } : room)),
    })

  return (
    <div className="app-shell">
      <Background compact />

      <div className="relative z-10 flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 px-5 pt-5 md:px-9 md:pt-7">
          <div className="flex items-center gap-4">
            <Logo compact />
            <span className="glass-soft hidden rounded-full px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#c7bdff] sm:block">
              ADMIN · {authMode === 'api' ? 'API' : 'LOCAL'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {saved && (
              <span className="text-[10.5px] font-medium text-[#9ce2bb]">Salvo</span>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="glass-soft flex h-9 items-center gap-2 rounded-full px-3.5 text-[11px] font-medium text-white/70 transition-colors hover:text-white"
            >
              <Icon name="lock" size={14} />
              Sair
            </button>
            <button
              type="button"
              onClick={onExit}
              className="glass-soft flex h-9 items-center gap-2 rounded-full px-3.5 text-[11px] font-medium text-white/70 transition-colors hover:text-white"
            >
              <Icon name="exit" size={14} />
              Voltar ao site
            </button>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-6 pt-5 md:flex-row md:px-9">
          <aside className="glass flex shrink-0 gap-1 overflow-x-auto rounded-[24px] p-2 md:w-[206px] md:flex-col md:overflow-visible">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-[16px] px-3.5 py-2.5 text-[11.5px] font-medium transition-all duration-300 ${
                  tab === item.id
                    ? 'bg-[#8b7cff]/18 text-white'
                    : 'text-white/50 hover:bg-white/[0.06] hover:text-white/85'
                }`}
              >
                <Icon name={item.icon} size={15} className={tab === item.id ? 'text-[#c5bcff]' : ''} />
                {item.label}
              </button>
            ))}
          </aside>

          <section className="glass min-h-0 flex-1 overflow-y-auto rounded-[28px] p-5 md:p-7">
            {tab === 'overview' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Card title="Visão geral" subtitle="Tudo o que aparece para quem visita o site.">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Avisos', value: settings.notifications.length, icon: 'bell' as IconName },
                      { label: 'Salas', value: settings.rooms.length, icon: 'users' as IconName },
                      { label: 'Versão', value: settings.download.version, icon: 'download' as IconName },
                    ].map((item) => (
                      <div key={item.label} className="rounded-[18px] border border-white/[0.07] bg-white/[0.03] p-3">
                        <Icon name={item.icon} size={16} className="text-[#bdb2ff]" />
                        <div className="mt-2 text-[19px] font-semibold text-white">{item.value}</div>
                        <div className="text-[10px] text-white/40">{item.label}</div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card title="Atalhos" subtitle="Vá direto para o que quer mudar.">
                  <div className="grid gap-2">
                    {tabs.slice(1, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className="flex items-center justify-between rounded-[16px] border border-white/[0.06] bg-white/[0.025] px-4 py-3 text-left transition-colors hover:bg-white/[0.07]"
                      >
                        <span className="flex items-center gap-2.5 text-[12px] text-white/80">
                          <Icon name={item.icon} size={15} className="text-[#b9adff]" />
                          {item.label}
                        </span>
                        <Icon name="arrow" size={14} className="text-white/30" />
                      </button>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="grid gap-4">
                <Card title="Novo aviso" subtitle="Aparece no sino ao lado do Download.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Título" value={noticeTitle} onChange={setNoticeTitle} placeholder="Novidade" />
                    <Field label="Mensagem" value={noticeMessage} onChange={setNoticeMessage} placeholder="O que mudou?" />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <Toggle
                      checked={noticePinned}
                      onChange={() => setNoticePinned((value) => !value)}
                      label="Fixar no topo"
                    />
                    <button
                      type="button"
                      onClick={addNotification}
                      className="accent-gradient accent-glow h-10 rounded-[14px] px-5 text-[12px] font-semibold text-white"
                    >
                      Adicionar aviso
                    </button>
                  </div>
                </Card>

                <Card title={`Avisos (${settings.notifications.length})`}>
                  <div className="grid gap-2">
                    {settings.notifications.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 rounded-[18px] border border-white/[0.07] bg-white/[0.025] p-3.5"
                      >
                        <span
                          className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.read ? 'bg-white/25' : 'bg-[#a99cff]'}`}
                        />
                        <div className="min-w-0 flex-1">
                          <input
                            value={item.title}
                            onChange={(event) => patchNotification(item.id, { title: event.target.value })}
                            className="w-full bg-transparent text-[12.5px] font-semibold text-white/90 outline-none"
                          />
                          <input
                            value={item.message}
                            onChange={(event) => patchNotification(item.id, { message: event.target.value })}
                            className="mt-1 w-full bg-transparent text-[11px] text-white/45 outline-none"
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            title="Fixar"
                            onClick={() => patchNotification(item.id, { pinned: !item.pinned })}
                            className={`grid h-8 w-8 place-items-center rounded-[11px] transition-colors ${item.pinned ? 'bg-[#8b7cff]/20 text-[#c7bdff]' : 'bg-white/[0.05] text-white/40 hover:text-white'}`}
                          >
                            <Icon name="sparkles" size={14} />
                          </button>
                          <button
                            type="button"
                            title="Marcar como lido"
                            onClick={() => patchNotification(item.id, { read: !item.read })}
                            className={`grid h-8 w-8 place-items-center rounded-[11px] transition-colors ${item.read ? 'bg-white/[0.05] text-white/35' : 'bg-[#8b7cff]/20 text-[#c7bdff]'}`}
                          >
                            <Icon name="check" size={14} />
                          </button>
                          <button
                            type="button"
                            title="Excluir"
                            onClick={() =>
                              commit({
                                ...settings,
                                notifications: settings.notifications.filter((n) => n.id !== item.id),
                              })
                            }
                            className="grid h-8 w-8 place-items-center rounded-[11px] bg-white/[0.05] text-white/40 transition-colors hover:text-[#ff9aa5]"
                          >
                            <Icon name="close" size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {settings.notifications.length === 0 && (
                      <p className="py-6 text-center text-[11.5px] text-white/35">Nenhum aviso por aqui.</p>
                    )}
                  </div>
                </Card>
              </div>
            )}

            {tab === 'rooms' && (
              <Card title="Salas públicas" subtitle="A lista que aparece na home.">
                <div className="grid gap-3">
                  {settings.rooms.map((room, index) => (
                    <div key={`${room.code}-${index}`} className="rounded-[18px] border border-white/[0.07] bg-white/[0.025] p-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="Nome" value={room.name} onChange={(value) => patchRoom(index, { name: value })} />
                        <Field label="Código" value={room.code} onChange={(value) => patchRoom(index, { code: value.toUpperCase() })} />
                        <Field label="Dono" value={room.owner} onChange={(value) => patchRoom(index, { owner: value })} />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 text-[10.5px] text-white/40">
                            Pessoas
                            <input
                              type="number"
                              min={0}
                              value={room.people}
                              onChange={(event) => patchRoom(index, { people: Number(event.target.value) })}
                              className="field h-9 w-16 px-2 text-center text-[12px]"
                            />
                          </label>
                          <Toggle
                            checked={room.live}
                            onChange={() => patchRoom(index, { live: !room.live })}
                            label="Ao vivo"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            commit({ ...settings, rooms: settings.rooms.filter((_, i) => i !== index) })
                          }
                          className="text-[11px] text-white/40 transition-colors hover:text-[#ff9aa5]"
                        >
                          Remover sala
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      commit({
                        ...settings,
                        rooms: [
                          ...settings.rooms,
                          {
                            code: randomCode(),
                            name: 'Nova sala',
                            owner: 'Você',
                            initials: 'NS',
                            color: roomColors[settings.rooms.length % roomColors.length],
                            people: 1,
                            live: false,
                          },
                        ],
                      })
                    }
                    className="glass-soft h-11 rounded-[15px] text-[12px] font-semibold text-white/75 transition-colors hover:text-white"
                  >
                    + Adicionar sala
                  </button>
                </div>
              </Card>
            )}

            {tab === 'texts' && (
              <Card title="Textos da home" subtitle="Mude as palavras sem mexer no código.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Título das salas" value={settings.homeTexts.roomsTitle} onChange={(value) => updateTexts({ roomsTitle: value })} />
                  <Field label="Início do título" value={settings.homeTexts.headlineStart} onChange={(value) => updateTexts({ headlineStart: value })} />
                  <Field label="Destaque do título" value={settings.homeTexts.headlineAccent} onChange={(value) => updateTexts({ headlineAccent: value })} />
                  <Field label="Descrição" value={settings.homeTexts.description} onChange={(value) => updateTexts({ description: value })} />
                  <Field label="Botão criar" value={settings.homeTexts.createLabel} onChange={(value) => updateTexts({ createLabel: value })} />
                  <Field label="Texto do código" value={settings.homeTexts.joinHint} onChange={(value) => updateTexts({ joinHint: value })} />
                  <Field label="Placeholder do código" value={settings.homeTexts.joinPlaceholder} onChange={(value) => updateTexts({ joinPlaceholder: value })} />
                  <Field label="Botão entrar" value={settings.homeTexts.enterLabel} onChange={(value) => updateTexts({ enterLabel: value })} />
                </div>
              </Card>
            )}

            {tab === 'download' && (
              <Card title="Download e versão" subtitle="O botão continua apenas visual.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Texto do botão" value={settings.download.label} onChange={(value) => updateDownload({ label: value })} />
                  <Field label="Versão" value={settings.download.version} onChange={(value) => updateDownload({ version: value })} />
                  <div className="sm:col-span-2">
                    <Field label="Link (guardado para depois)" value={settings.download.url} onChange={(value) => updateDownload({ url: value })} />
                  </div>
                </div>
              </Card>
            )}

            {tab === 'security' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Card
                  title={authMode === 'api' ? 'Senha da conta' : 'Senha local'}
                  subtitle={authMode === 'api' ? 'Alterada no servidor.' : 'Fica salva apenas neste navegador.'}
                >
                  <div className="grid gap-4">
                    <Field
                      label="Senha atual"
                      type="password"
                      value={currentPassword}
                      onChange={(value) => {
                        setCurrentPassword(value)
                        setPasswordError('')
                      }}
                      placeholder="Senha atual"
                    />
                    <Field
                      label="Nova senha"
                      type="password"
                      value={newPassword}
                      onChange={(value) => {
                        setNewPassword(value)
                        setPasswordError('')
                      }}
                      placeholder="Digite uma nova senha"
                    />
                  </div>
                  {passwordError && <p className="mt-3 text-[11px] text-[#ff9aa5]">{passwordError}</p>}
                  {passwordChanged && <p className="mt-3 text-[11px] text-[#9ce2bb]">Senha alterada.</p>}
                  <button
                    type="button"
                    onClick={() => void savePassword()}
                    disabled={!currentPassword || !newPassword}
                    className="accent-gradient accent-glow mt-4 h-11 w-full rounded-[15px] text-[12px] font-semibold text-white disabled:opacity-60"
                  >
                    Salvar senha
                  </button>
                </Card>

                {authMode === 'local' && (
                  <Card title="Restaurar padrões" subtitle="Volta avisos, salas, textos e senha ao original.">
                    <button
                      type="button"
                      onClick={() => {
                        if (!restoreArmed) {
                          setRestoreArmed(true)
                          if (restoreTimer.current) window.clearTimeout(restoreTimer.current)
                          restoreTimer.current = window.setTimeout(() => setRestoreArmed(false), 3000)
                          return
                        }
                        window.localStorage.removeItem('tdg-site-settings-v1')
                        window.localStorage.removeItem('tdg-admin-session-v1')
                        window.location.reload()
                      }}
                      className={`h-11 w-full rounded-[15px] text-[12px] font-semibold transition-colors ${
                        restoreArmed
                          ? 'bg-[#ff7b8a]/20 text-[#ff9aa5]'
                          : 'glass-soft text-white/60 hover:text-white'
                      }`}
                    >
                      {restoreArmed ? 'Clique de novo para confirmar' : 'Restaurar tudo'}
                    </button>
                  </Card>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  )
}
