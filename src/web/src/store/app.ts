import { create } from 'zustand'
import type { Me } from '@shared/api'
import type { DataSet } from '@shared/types'
import { api, ApiError, supabase } from '@/lib/api'

export type Page = 'overview' | 'sales' | 'stock' | 'purchases' | 'expenses' | 'history' | 'settings'
const PAGES: Page[] = ['overview', 'sales', 'stock', 'purchases', 'expenses', 'history', 'settings']

export interface Toast {
  id: number
  kind: 'ok' | 'err' | 'info'
  text: string
}

interface ConfirmReq {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  resolve: (v: boolean) => void
}

interface AppStore {
  /** loading — проверяем сессию; out — нужен вход; in — вошли */
  auth: 'loading' | 'out' | 'in'
  /** ошибка запуска: сервер недоступен и т. п. */
  fatal: string | null
  me: Me | null
  data: DataSet | null
  page: Page
  toasts: Toast[]
  confirm: ConfirmReq | null
  importOpen: boolean
  setPage: (p: Page) => void
  setImportOpen: (v: boolean) => void
  toast: (kind: Toast['kind'], text: string) => void
  dismiss: (id: number) => void
  ask: (req: Omit<ConfirmReq, 'resolve'>) => Promise<boolean>
  answer: (v: boolean) => void
  init: () => Promise<void>
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

let toastId = 0
const pageFromHash = (): Page => {
  const p = location.hash.replace(/^#\/?/, '') as Page
  return PAGES.includes(p) ? p : 'overview'
}

export const useApp = create<AppStore>((set, get) => ({
  auth: 'loading',
  fatal: null,
  me: null,
  data: null,
  page: pageFromHash(),
  toasts: [],
  confirm: null,
  importOpen: false,
  setPage: (page) => {
    if (page !== get().page) location.hash = `/${page}`
    set({ page })
    window.scrollTo({ top: 0 })
  },
  setImportOpen: (importOpen) => set({ importOpen }),
  toast: (kind, text) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, kind, text }] }))
    setTimeout(() => get().dismiss(id), kind === 'err' ? 8000 : 3500)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  ask: (req) => new Promise<boolean>((resolve) => set({ confirm: { ...req, resolve } })),
  answer: (v) => {
    get().confirm?.resolve(v)
    set({ confirm: null })
  },

  init: async () => {
    set({ fatal: null })
    let sb
    try {
      sb = await supabase()
    } catch (e) {
      return set({ fatal: (e as Error).message })
    }
    const load = async () => {
      try {
        const [me, data] = await Promise.all([api<Me>('GET', '/me'), api<DataSet>('GET', '/data')])
        set({ me, data, auth: 'in' })
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          await sb.auth.signOut()
          set({ auth: 'out', me: null, data: null })
          if (e.status === 403) get().toast('err', e.message)
        } else set({ fatal: (e as Error).message })
      }
    }
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) return set({ auth: 'out', me: null, data: null })
      // обновление токена не требует перезагрузки данных
      if (event === 'SIGNED_IN' && get().auth !== 'in') setTimeout(load)
    })
    const { data } = await sb.auth.getSession()
    if (data.session) await load()
    else set({ auth: 'out' })
  },

  refresh: async () => {
    if (get().auth !== 'in') return
    try {
      set({ data: await api<DataSet>('GET', '/data') })
    } catch {
      // тихо: следующая попытка через 30 секунд
    }
  },

  signOut: async () => {
    await (await supabase()).auth.signOut()
    set({ auth: 'out', me: null, data: null })
  }
}))

window.addEventListener('hashchange', () => useApp.setState({ page: pageFromHash() }))

/** Данные на экране (после входа всегда есть). */
export function useData(): DataSet {
  return useApp((s) => s.data)!
}

/**
 * Изменение на сервере: сервер сохраняет и возвращает свежие данные.
 * Ошибку показывает уведомлением; возвращает true при успехе.
 */
export async function save(
  method: 'PUT' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
  okText?: string
): Promise<boolean> {
  const { toast } = useApp.getState()
  try {
    const data = await api<DataSet>(method, path, body)
    useApp.setState({ data })
    if (okText) toast('ok', okText)
    return true
  } catch (e) {
    toast('err', (e as Error).message)
    return false
  }
}
