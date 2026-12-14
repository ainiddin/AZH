import type { MiddlewareHandler } from 'hono'
import type { User } from '@supabase/supabase-js'
import { supabase } from './db'
import { env } from './env'

export interface AuthUser {
  id: string
  email: string
  name: string
}

export type AppEnv = { Variables: { user: AuthUser } }

export function displayName(u: User): string {
  const name = typeof u.user_metadata?.name === 'string' ? u.user_metadata.name.trim() : ''
  return name || (u.email ?? '').split('@')[0]
}

/** Проверенные токены — чтобы не ходить в Supabase на каждый запрос. */
const cache = new Map<string, { user: AuthUser; until: number }>()
const CACHE_MS = 60_000

export function forgetUser(id: string) {
  for (const [token, hit] of cache) if (hit.user.id === id) cache.delete(token)
}

/** Bearer-токен сессии Supabase → пользователь (c.get('user')). */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = c.req.header('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return c.json({ error: 'Нужно войти' }, 401)

  let hit = cache.get(token)
  if (!hit || hit.until < Date.now()) {
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data.user) return c.json({ error: 'Сессия истекла — войдите снова' }, 401)
    const email = data.user.email ?? ''
    if (env.allowedEmails.length && !env.allowedEmails.includes(email.toLowerCase()))
      return c.json({ error: 'У этого аккаунта нет доступа к AZH' }, 403)
    hit = { user: { id: data.user.id, email, name: displayName(data.user) }, until: Date.now() + CACHE_MS }
    if (cache.size > 500) cache.clear()
    cache.set(token, hit)
  }
  c.set('user', hit.user)
  await next()
}
