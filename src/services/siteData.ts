import type { PublicRoom } from '../data'
import { loadSettings, saveSettings, type SiteSettings } from '../settings'

const apiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '')
const ROOMS_KEY = 'tdg-live-rooms-v1'

function localRooms(): PublicRoom[] {
  try {
    const raw = window.localStorage.getItem(ROOMS_KEY)
    const value = raw ? JSON.parse(raw) : []
    return Array.isArray(value) ? (value as PublicRoom[]) : []
  } catch {
    return []
  }
}

function saveLocalRooms(rooms: PublicRoom[]) {
  try {
    window.localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms))
  } catch {
    // O cache local é opcional.
  }
}

/** Salas criadas por visitantes, compartilhadas pela API. */
export async function fetchLiveRooms(): Promise<PublicRoom[]> {
  if (!apiUrl) return localRooms()

  try {
    const response = await fetch(`${apiUrl}/rooms`)
    if (!response.ok) return localRooms()
    const data = (await response.json()) as { rooms?: unknown }
    const rooms = Array.isArray(data.rooms) ? (data.rooms as PublicRoom[]) : []
    saveLocalRooms(rooms)
    return rooms
  } catch {
    return localRooms()
  }
}

/** Registra a sala recém-criada para que apareça no card de todos. */
export async function registerLiveRoom(room: PublicRoom): Promise<void> {
  const next = [room, ...localRooms().filter((item) => item.code !== room.code)].slice(0, 12)
  saveLocalRooms(next)
  if (!apiUrl) return

  try {
    await fetch(`${apiUrl}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: room.code, name: room.name, owner: room.owner }),
    })
  } catch {
    // O registro local continua disponível se a API estiver fora.
  }
}

function currentToken(): string {
  try {
    const raw = window.localStorage.getItem('tdg-admin-session-v1')
    const session = raw ? (JSON.parse(raw) as { token?: unknown }) : null
    return typeof session?.token === 'string' ? session.token : ''
  } catch {
    return ''
  }
}

/** Carrega as configurações da API quando ela existe; mantém o local como fallback. */
export async function fetchSettings(): Promise<SiteSettings> {
  const local = loadSettings()
  if (!apiUrl) return local

  try {
    const response = await fetch(`${apiUrl}/settings`)
    if (!response.ok) return local
    const remote = (await response.json()) as Partial<SiteSettings>

    return {
      ...local,
      notifications:
        Array.isArray(remote.notifications) && remote.notifications.length
          ? remote.notifications
          : local.notifications,
      rooms: Array.isArray(remote.rooms) && remote.rooms.length ? remote.rooms : local.rooms,
      homeTexts: { ...local.homeTexts, ...(remote.homeTexts ?? {}) },
      download: { ...local.download, ...(remote.download ?? {}) },
    }
  } catch {
    return local
  }
}

/** Salva no navegador e replica na API quando há sessão de admin. */
export async function persistSettings(settings: SiteSettings): Promise<void> {
  saveSettings(settings)
  if (!apiUrl) return

  const token = currentToken()
  if (!token) return

  try {
    await fetch(`${apiUrl}/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        notifications: settings.notifications,
        rooms: settings.rooms,
        homeTexts: settings.homeTexts,
        download: settings.download,
      }),
    })
  } catch {
    // O cache local continua funcionando se a API estiver fora.
  }
}
