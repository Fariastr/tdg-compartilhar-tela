import { publicRooms, type PublicRoom } from './data'

export type SiteNotification = {
  id: string
  title: string
  message: string
  pinned: boolean
  read: boolean
}

export type HomeTexts = {
  roomsTitle: string
  headlineStart: string
  headlineAccent: string
  description: string
  createLabel: string
  joinHint: string
  joinPlaceholder: string
  enterLabel: string
}

export type DownloadSettings = {
  label: string
  version: string
  url: string
}

export type SiteSettings = {
  password: string
  notifications: SiteNotification[]
  rooms: PublicRoom[]
  homeTexts: HomeTexts
  download: DownloadSettings
}

const STORAGE_KEY = 'tdg-site-settings-v1'

export const defaultSettings: SiteSettings = {
  password: 'admin',
  notifications: [
    {
      id: 'welcome',
      title: 'Tudo pronto',
      message: 'Sua sala está a um clique de distância.',
      pinned: true,
      read: false,
    },
    {
      id: 'tip',
      title: 'Dica rápida',
      message: 'Crie uma sala, copie o link e chame todo mundo.',
      pinned: false,
      read: true,
    },
  ],
  rooms: publicRooms,
  homeTexts: {
    roomsTitle: 'Salas Públicas',
    headlineStart: 'Compartilhe',
    headlineAccent: 'sem complicar',
    description: 'Crie uma sala, mande o link e pronto. Simples assim.',
    createLabel: 'Criar sala',
    joinHint: 'ou entre com um código',
    joinPlaceholder: 'TDG-XXXX',
    enterLabel: 'Entrar',
  },
  download: {
    label: 'Download',
    version: '1.0',
    url: 'https://tdg.gg/app',
  },
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function loadSettings(): SiteSettings {
  if (typeof window === 'undefined') return clone(defaultSettings)

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return clone(defaultSettings)

    const saved = JSON.parse(raw) as Partial<SiteSettings>
    return {
      ...clone(defaultSettings),
      ...saved,
      notifications: Array.isArray(saved.notifications)
        ? saved.notifications
        : clone(defaultSettings.notifications),
      rooms: Array.isArray(saved.rooms) ? saved.rooms : clone(defaultSettings.rooms),
      homeTexts: { ...clone(defaultSettings.homeTexts), ...saved.homeTexts },
      download: { ...clone(defaultSettings.download), ...saved.download },
    }
  } catch {
    return clone(defaultSettings)
  }
}

export function saveSettings(settings: SiteSettings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // O site continua funcionando mesmo se o navegador bloquear localStorage.
  }
}

export function unreadCount(settings: SiteSettings) {
  return settings.notifications.filter((item) => !item.read).length
}
