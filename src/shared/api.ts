import type { Expense, Purchase, Sale } from './types'

/** Ключи Supabase для входа из браузера — отдаёт сервер, чтобы не зашивать их в сборку. */
export interface PublicConfig {
  supabaseUrl: string
  supabaseAnonKey: string
}

export interface Me {
  email: string
  /** имя, которое видят другие: «Кто ввёл», «История» */
  name: string
}

export interface ActivityEntry {
  id: number
  at: string
  user: string
  action: string
  details: string
}

/** Записи из Excel, отобранные в предпросмотре импорта. */
export interface ImportPayload {
  fileName: string
  sales: Sale[]
  expenses: Expense[]
  purchases: Purchase[]
}

/** Ответ сервера с ошибкой: { error: 'текст для пользователя' } */
export interface ApiError {
  error: string
}
