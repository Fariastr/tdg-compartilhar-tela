import { loadSettings, saveSettings } from '../settings'

export type AdminSession = {
  token: string
  role: 'admin'
  expiresAt: number | null
}

/**
 * Contrato único de autenticação.
 * Hoje existe a implementação local; quando a API existir, basta
 * implementar estes quatro métodos e trocar a exportação `auth` no final.
 */
export interface AuthService {
  login(password: string): Promise<AdminSession>
  logout(): Promise<void>
  getSession(): Promise<AdminSession | null>
  changePassword(currentPassword: string, newPassword: string): Promise<void>
}

const SESSION_KEY = 'tdg-admin-session-v1'

function isSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<AdminSession>
  return typeof item.token === 'string' && item.role === 'admin'
}

/** Implementação usada em desenvolvimento: tudo fica neste navegador. */
export class LocalAuth implements AuthService {
  async login(password: string): Promise<AdminSession> {
    const settings = loadSettings()
    if (password !== settings.password) {
      throw new Error('Senha incorreta.')
    }

    const session: AdminSession = {
      token: `local-${Date.now().toString(36)}`,
      role: 'admin',
      expiresAt: null,
    }
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    return session
  }

  async logout(): Promise<void> {
    window.localStorage.removeItem(SESSION_KEY)
  }

  async getSession(): Promise<AdminSession | null> {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY)
      const parsed = raw ? JSON.parse(raw) : null
      if (!isSession(parsed)) return null
      if (parsed.expiresAt && parsed.expiresAt < Date.now()) {
        window.localStorage.removeItem(SESSION_KEY)
        return null
      }
      return parsed
    } catch {
      return null
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const settings = loadSettings()
    if (currentPassword !== settings.password) {
      throw new Error('Senha atual incorreta.')
    }
    if (!newPassword.trim()) {
      throw new Error('Digite a nova senha.')
    }
    saveSettings({ ...settings, password: newPassword.trim() })
  }
}

/**
 * Implementação para API. Endpoints esperados:
 *   POST   /auth/login        { password } -> { token, role, expiresAt? }
 *   POST   /auth/logout
 *   GET    /auth/session      -> { token, role, expiresAt? } | 401
 *   PATCH  /auth/password     { currentPassword, newPassword }
 *
 * O token é guardado no localStorage para manter a sessão entre recarregamentos.
 */
export class ApiAuth implements AuthService {
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private get url() {
    return this.baseUrl.replace(/\/$/, '')
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${this.url}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
      })
    } catch {
      throw new Error('Não foi possível falar com o servidor.')
    }

    if (!response.ok) {
      let message = 'Não foi possível entrar.'
      try {
        const body = (await response.json()) as { message?: string; error?: string }
        message = body.message || body.error || message
      } catch {
        // mantém a mensagem padrão
      }
      throw new Error(message)
    }

    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  private get authHeaders(): Record<string, string> {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return {}
    try {
      const session = JSON.parse(raw) as AdminSession
      return { Authorization: `Bearer ${session.token}` }
    } catch {
      return {}
    }
  }

  async login(password: string): Promise<AdminSession> {
    const data = await this.request<Partial<AdminSession>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    })
    const session: AdminSession = {
      token: String(data.token ?? ''),
      role: 'admin',
      expiresAt: data.expiresAt ?? null,
    }
    if (!session.token) throw new Error('Resposta de login inválida.')
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    return session
  }

  async logout(): Promise<void> {
    try {
      await this.request<void>('/auth/logout', {
        method: 'POST',
        headers: this.authHeaders,
      })
    } finally {
      window.localStorage.removeItem(SESSION_KEY)
    }
  }

  async getSession(): Promise<AdminSession | null> {
    // Sem token salvo não há sessão a validar: evita um 401 no console do visitante.
    if (!Object.keys(this.authHeaders).length) {
      window.localStorage.removeItem(SESSION_KEY)
      return null
    }
    try {
      const data = await this.request<Partial<AdminSession>>('/auth/session', {
        headers: this.authHeaders,
      })
      const session: AdminSession = {
        token: data.token ?? JSON.parse(window.localStorage.getItem(SESSION_KEY) || '{}').token,
        role: 'admin',
        expiresAt: data.expiresAt ?? null,
      }
      if (!session.token) return null
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      return session
    } catch {
      window.localStorage.removeItem(SESSION_KEY)
      return null
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.request<void>('/auth/password', {
      method: 'PATCH',
      headers: this.authHeaders,
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  }
}

const apiUrl = import.meta.env.VITE_API_URL?.trim()

export const authMode: 'local' | 'api' = apiUrl ? 'api' : 'local'
export const auth: AuthService = apiUrl ? new ApiAuth(apiUrl) : new LocalAuth()
