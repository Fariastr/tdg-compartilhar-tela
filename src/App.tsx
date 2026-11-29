import { useEffect, useState } from 'react'
import { Admin } from './screens/Admin'
import { Home } from './screens/Home'
import { Room } from './screens/Room'
import { randomCode, type PublicRoom } from './data'
import {
  fetchLiveRooms,
  fetchSettings,
  persistSettings,
  registerLiveRoom,
} from './services/siteData'
import { loadSettings, type SiteSettings } from './settings'

type ActiveRoom = {
  code: string
  password: string
  isNew: boolean
}

function roomFromPath(pathname: string): ActiveRoom | null {
  const match = pathname.match(/^\/sala\/([A-Za-z0-9-]+)$/)
  if (!match) return null
  const code = decodeURIComponent(match[1])
  let password = ''
  try {
    password = window.localStorage.getItem(`tdg-room-password:${code}`) ?? ''
  } catch {
    // Sala aberta se o navegador bloquear armazenamento.
  }
  return { code, password, isNew: false }
}

// `/admin` é a rota principal; `?admin=1` e `#/admin` funcionam em hospedagem estática.
function isAdminLocation() {
  return (
    window.location.pathname === '/admin' ||
    window.location.hash === '#/admin' ||
    new URLSearchParams(window.location.search).has('admin')
  )
}

function currentPath() {
  return isAdminLocation() ? '/admin' : window.location.pathname
}

export default function App() {
  const [path, setPath] = useState(currentPath)
  const [settings, setSettings] = useState<SiteSettings>(loadSettings)
  const [liveRooms, setLiveRooms] = useState<PublicRoom[]>([])
  const [room, setRoom] = useState<ActiveRoom | null>(() =>
    isAdminLocation() ? null : roomFromPath(window.location.pathname),
  )

  useEffect(() => {
    let active = true
    void fetchSettings().then((remote) => {
      if (active) setSettings(remote)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const refresh = () => {
      void fetchLiveRooms().then((rooms) => {
        if (active) setLiveRooms(rooms)
      })
    }
    refresh()
    const timer = window.setInterval(refresh, 12000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const onLocationChange = () => {
      const nextPath = currentPath()
      setPath(nextPath)
      setRoom(isAdminLocation() ? null : roomFromPath(window.location.pathname))
    }
    window.addEventListener('popstate', onLocationChange)
    window.addEventListener('hashchange', onLocationChange)
    return () => {
      window.removeEventListener('popstate', onLocationChange)
      window.removeEventListener('hashchange', onLocationChange)
    }
  }, [])

  const navigate = (to: string) => {
    if (window.location.pathname !== to) window.history.pushState({}, '', to)
    setPath(to)
  }

  const updateSettings = (next: SiteSettings) => {
    setSettings(next)
    void persistSettings(next)
  }

  const openRoom = (next: ActiveRoom) => {
    setRoom(next)
    navigate(`/sala/${next.code}`)
  }

  const createRoom = (password: string) => {
    const code = randomCode()
    if (password.trim()) {
      try {
        window.localStorage.setItem(`tdg-room-password:${code}`, password.trim())
      } catch {
        // A sala ainda funciona; a senha apenas não persiste.
      }
    }
    openRoom({ code, password: password.trim(), isNew: true })
  }

  const joinRoom = (code: string) => {
    const normalized = code.startsWith('TDG-') ? code : `TDG-${code}`
    const existing = roomFromPath(`/sala/${normalized}`)
    openRoom({ code: normalized, password: existing?.password ?? '', isNew: false })
  }

  const identifyRoom = (name: string) => {
    if (!room?.isNew || room.password) return
    const hash = Array.from(room.code).reduce((sum, char) => sum + char.charCodeAt(0), 0)
    const colors = ['#f2c94c', '#7cc576', '#f77646', '#8b7cff', '#6aa8ff', '#ff9f7a']
    void registerLiveRoom({
      code: room.code,
      name: `Sala de ${name}`,
      owner: name,
      initials: name.slice(0, 2).toUpperCase(),
      color: colors[hash % colors.length],
      people: 1,
      live: true,
    }).then(() => {
      void fetchLiveRooms().then(setLiveRooms)
    })
  }

  const exitRoom = () => {
    setRoom(null)
    navigate('/')
  }

  if (path === '/admin') {
    return (
      <Admin
        settings={settings}
        onChange={updateSettings}
        onExit={() => {
          setRoom(null)
          navigate('/')
        }}
      />
    )
  }

  if (room) {
    return (
      <Room
        key={room.code}
        code={room.code}
        initialPassword={room.password}
        onExit={exitRoom}
        onIdentify={room.isNew ? identifyRoom : undefined}
      />
    )
  }

  const seen = new Set<string>()
  const rooms = [...liveRooms, ...settings.rooms].filter((item) => {
    if (seen.has(item.code)) return false
    seen.add(item.code)
    return true
  })

  return (
    <Home
      settings={settings}
      rooms={rooms}
      onCreate={createRoom}
      onJoin={joinRoom}
      onSettingsChange={updateSettings}
    />
  )
}
