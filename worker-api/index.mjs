/** API do painel ADMIN: autenticação e configurações compartilhadas em D1. */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}

const TOKEN_MS = 7 * 24 * 60 * 60 * 1000
const ITERATIONS = 100_000
const ROOM_TTL_MS = 12 * 60 * 60 * 1000
const ROOM_COLORS = ['#f2c94c', '#7cc576', '#f77646', '#8b7cff', '#6aa8ff', '#ff9f7a']

function cleanText(value, max) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function empty(status = 204) {
  return new Response(null, { status, headers: CORS })
}

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function base64url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input)
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromHex(saltHex), iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  )
  return toHex(bits)
}

async function newPasswordHash(password) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  return { salt, hash: await hashPassword(password, salt) }
}

async function sign(payload, hashHex) {
  const key = await crypto.subtle.importKey(
    'raw',
    fromHex(hashHex),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return `${payload}.${base64url(signature)}`
}

async function verify(token, auth) {
  if (!auth.hash || typeof token !== 'string') return false
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return false
  try {
    const expected = await sign(payload, auth.hash)
    if (expected !== token) return false
    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload)))
    return data.v === auth.version && typeof data.exp === 'number' && data.exp > Date.now()
  } catch {
    return false
  }
}

async function readAuth(db) {
  const row = await db.prepare('SELECT salt, hash, version FROM auth WHERE id = 1').first()
  return {
    salt: String(row?.salt ?? ''),
    hash: String(row?.hash ?? ''),
    version: Number(row?.version ?? 1),
  }
}

async function bearer(request) {
  const header = request.headers.get('Authorization') ?? ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

async function body(request) {
  try {
    const value = await request.json()
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (request.method === 'OPTIONS') return empty()
    if (url.pathname === '/health') return json({ ok: true })
    if (url.pathname === '/') return json({ name: 'TDG API' })

    const db = env.DB

    if (url.pathname === '/auth/login' && request.method === 'POST') {
      const input = await body(request)
      const password = String(input.password ?? '')
      let auth = await readAuth(db)

      let valid = false
      if (!auth.hash) {
        valid = password === 'admin'
        if (valid) {
          const next = await newPasswordHash(password)
          await db
            .prepare('UPDATE auth SET salt = ?, hash = ?, version = version + 1 WHERE id = 1')
            .bind(next.salt, next.hash)
            .run()
          auth = await readAuth(db)
        }
      } else {
        valid = (await hashPassword(password, auth.salt)) === auth.hash
      }

      if (!valid) return json({ message: 'Senha incorreta.' }, 401)

      const expiresAt = Date.now() + TOKEN_MS
      const payload = base64url(
        JSON.stringify({ v: auth.version, exp: expiresAt, iat: Date.now() }),
      )
      return json({ token: await sign(payload, auth.hash), role: 'admin', expiresAt })
    }

    if (url.pathname === '/auth/session' && request.method === 'GET') {
      const token = await bearer(request)
      const auth = await readAuth(db)
      if (!(await verify(token, auth))) return json({ message: 'Sessão expirada.' }, 401)
      const data = JSON.parse(new TextDecoder().decode(fromBase64url(token.split('.')[0])))
      return json({ token, role: 'admin', expiresAt: data.exp })
    }

    if (url.pathname === '/auth/logout' && request.method === 'POST') return empty()

    if (url.pathname === '/auth/password' && request.method === 'PATCH') {
      const auth = await readAuth(db)
      if (!(await verify(await bearer(request), auth))) {
        return json({ message: 'Sessão expirada.' }, 401)
      }
      const input = await body(request)
      if (auth.hash && (await hashPassword(String(input.currentPassword ?? ''), auth.salt)) !== auth.hash) {
        return json({ message: 'Senha atual incorreta.' }, 401)
      }
      const nextPassword = String(input.newPassword ?? '').trim()
      if (!nextPassword) return json({ message: 'Digite a nova senha.' }, 400)
      const next = await newPasswordHash(nextPassword)
      await db
        .prepare('UPDATE auth SET salt = ?, hash = ?, version = version + 1 WHERE id = 1')
        .bind(next.salt, next.hash)
        .run()
      return empty()
    }

    if (url.pathname === '/settings' && request.method === 'GET') {
      const row = await db.prepare('SELECT data FROM settings WHERE id = 1').first()
      let data = {}
      try {
        data = JSON.parse(String(row?.data ?? '{}'))
      } catch {
        data = {}
      }
      return json({
        notifications: data.notifications ?? [],
        rooms: data.rooms ?? [],
        homeTexts: data.homeTexts ?? {},
        download: data.download ?? {},
      })
    }

    if (url.pathname === '/settings' && request.method === 'PUT') {
      const auth = await readAuth(db)
      if (!(await verify(await bearer(request), auth))) {
        return json({ message: 'Sessão expirada.' }, 401)
      }
      const input = await body(request)
      const data = {
        notifications: input.notifications ?? [],
        rooms: input.rooms ?? [],
        homeTexts: input.homeTexts ?? {},
        download: input.download ?? {},
      }
      await db
        .prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data')
        .bind(JSON.stringify(data))
        .run()
      return empty()
    }

    if (url.pathname === '/rooms/presence' && request.method === 'POST') {
      const secret = String(env.ROOMS_SYNC_TOKEN ?? '')
      if (!secret || (await bearer(request)) !== secret) {
        return json({ message: 'Não autorizado.' }, 401)
      }
      const input = await body(request)
      const code = cleanText(input.code, 40).toUpperCase()
      if (!/^TDG-[A-Z0-9-]{1,40}$/.test(code)) return json({ message: 'Código inválido.' }, 400)

      const people = Math.max(0, Math.min(20, Number(input.people) || 0))
      if (people === 0) {
        await db.prepare('DELETE FROM live_rooms WHERE code = ?').bind(code).run()
        return empty()
      }
      await db
        .prepare('UPDATE live_rooms SET people = ?, live = 1 WHERE code = ?')
        .bind(people, code)
        .run()
      return empty()
    }

    if (url.pathname === '/rooms' && request.method === 'GET') {
      const cutoff = Date.now() - ROOM_TTL_MS
      const rows = await db
        .prepare(
          'SELECT code, name, owner, initials, color, people, live FROM live_rooms WHERE created_at >= ? ORDER BY created_at DESC LIMIT 12',
        )
        .bind(cutoff)
        .all()
      return json({
        rooms: (rows.results ?? []).map((row) => ({
          code: String(row.code),
          name: String(row.name),
          owner: String(row.owner),
          initials: String(row.initials),
          color: String(row.color),
          people: Number(row.people) || 1,
          live: Boolean(row.live),
        })),
      })
    }

    if (url.pathname === '/rooms' && request.method === 'POST') {
      const input = await body(request)
      const code = cleanText(input.code, 16).toUpperCase()
      if (!/^TDG-[A-Z2-9]{4}$/.test(code)) return json({ message: 'Código de sala inválido.' }, 400)

      const owner = cleanText(input.owner, 40) || 'Alguém'
      const name = cleanText(input.name, 60) || 'Sala nova'
      const initials =
        owner
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0])
          .join('')
          .toUpperCase() || 'TD'
      const hash = Array.from(code).reduce((sum, char) => sum + char.charCodeAt(0), 0)
      const color = ROOM_COLORS[hash % ROOM_COLORS.length]

      await db
        .prepare(
          'INSERT INTO live_rooms (code, name, owner, initials, color, people, live, created_at) VALUES (?, ?, ?, ?, ?, 1, 1, ?) ON CONFLICT(code) DO UPDATE SET name = excluded.name, owner = excluded.owner, initials = excluded.initials, color = excluded.color, live = 1, created_at = excluded.created_at',
        )
        .bind(code, name, owner, initials, color, Date.now())
        .run()

      return json({ code, name, owner, initials, color, people: 1, live: true })
    }

    return json({ message: 'Não encontrado.' }, 404)
  },
}
