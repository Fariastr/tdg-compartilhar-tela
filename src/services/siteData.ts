import { loadSettings, saveSettings, type SiteSettings } from '../settings'

const apiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '')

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
