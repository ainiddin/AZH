import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { PublicConfig } from '@shared/api'

let client: Promise<SupabaseClient> | null = null

/** Supabase в браузере — только для входа; данные идут через наш сервер. */
export function supabase(): Promise<SupabaseClient> {
  client ??= fetch('/api/public-config')
    .then((r) => {
      if (!r.ok) throw new Error('Сервер AZH недоступен')
      return r.json() as Promise<PublicConfig>
    })
    .then((cfg) =>
      createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'azh-auth' }
      })
    )
    .catch((e) => {
      client = null
      throw e
    })
  return client
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await (await supabase()).auth.getSession()
  const token = data.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function send(method: string, path: string, body?: BodyInit, type?: string): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      body,
      headers: { ...(await authHeader()), ...(type ? { 'Content-Type': type } : {}) }
    })
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверьте интернет')
  }
  if (!res.ok) {
    const msg = await res
      .json()
      .then((j: { error?: string }) => j.error)
      .catch(() => null)
    throw new ApiError(res.status, msg || `Ошибка сервера (${res.status})`)
  }
  return res
}

export async function api<T>(method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const res = await send(method, path, body === undefined ? undefined : JSON.stringify(body), body === undefined ? undefined : 'application/json')
  return res.json() as Promise<T>
}

export async function upload<T>(path: string, file: File): Promise<T> {
  const res = await send('POST', `${path}?name=${encodeURIComponent(file.name)}`, file, 'application/octet-stream')
  return res.json() as Promise<T>
}

/** Скачать файл с сервера (с токеном) и сохранить через браузер. */
export async function download(path: string): Promise<void> {
  const res = await send('GET', path)
  const cd = res.headers.get('Content-Disposition') ?? ''
  const m = /filename\*=UTF-8''([^;]+)/i.exec(cd)
  const name = m ? decodeURIComponent(m[1]) : 'azh.xlsx'
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
