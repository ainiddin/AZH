import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { ActivityEntry } from '@shared/api'
import { purchaseBreakdown } from '@shared/calc'
import { ConfigSchema, ExpenseSchema, PurchaseSchema, SaleSchema } from '@shared/schemas'
import type { Collection, Config, DataSet, Expense, Purchase, Sale } from '@shared/types'
import { fmtKzt, plural } from '@shared/util'
import { env } from './env'

/** service_role: сервер обходит RLS; ключ никогда не уходит в браузер. */
export const supabase = createClient(env.supabaseUrl, env.supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
})

export class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 413,
    message: string
  ) {
    super(message)
  }
}

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(`База данных: ${r.error.message}`)
  return r.data as T
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value)
  if (r.success) return r.data
  const issue = r.error.issues[0]
  const where = issue?.path.length ? ` (${issue.path.join('.')})` : ''
  throw new HttpError(400, `${issue?.message ?? 'Неверные данные'}${where}`)
}

type Row = Record<string, any>

interface Entity<T extends { id: string }> {
  table: Collection
  schema: z.ZodType<T>
  toRow(rec: T): Row
  fromRow(row: Row): T
  /** продажа / продажи / продаж */
  noun: [string, string, string]
  /** род: «Добавлена продажа» / «Добавлен расход» */
  feminine: boolean
  describe(rec: T): string
}

const sale: Entity<Sale> = {
  table: 'sales',
  // «Кто ввёл» и время создания ставит сервер
  schema: SaleSchema.extend({ by: z.string().default(''), createdAt: z.string().default('') }),
  toRow: (s) => ({
    id: s.id,
    date: s.date,
    color: s.color,
    qty: s.qty,
    price: s.price,
    channel: s.channel,
    status: s.status,
    buyer: s.buyer,
    delivery: s.delivery,
    delivery_cost: s.delivery === 'us' ? s.deliveryCost : 0,
    note: s.note
  }),
  fromRow: (r) => ({
    id: r.id,
    date: r.date,
    color: r.color,
    qty: Number(r.qty),
    price: Number(r.price),
    channel: r.channel,
    status: r.status,
    buyer: r.buyer,
    delivery: r.delivery,
    deliveryCost: Number(r.delivery_cost),
    note: r.note,
    by: r.created_by,
    createdAt: r.created_at
  }),
  noun: ['продажа', 'продажи', 'продаж'],
  feminine: true,
  describe: (s) =>
    [`${s.color} × ${s.qty}`, fmtKzt(s.qty * s.price), s.status === 'reserved' && 'бронь', s.buyer]
      .filter(Boolean)
      .join(' · ')
}

const expense: Entity<Expense> = {
  table: 'expenses',
  schema: ExpenseSchema.extend({ by: z.string().default('') }),
  toRow: (e) => ({ id: e.id, date: e.date, category: e.category, amount: e.amount, note: e.note }),
  fromRow: (r) => ({
    id: r.id,
    date: r.date,
    category: r.category,
    amount: Number(r.amount),
    note: r.note,
    by: r.created_by
  }),
  noun: ['расход', 'расхода', 'расходов'],
  feminine: false,
  describe: (e) => [e.category, fmtKzt(e.amount), e.note].filter(Boolean).join(' · ')
}

const purchase: Entity<Purchase> = {
  table: 'purchases',
  schema: PurchaseSchema,
  toRow: (p) => ({ id: p.id, date: p.date, title: p.title, items: p.items, costs: p.costs }),
  fromRow: (r) => ({
    id: r.id,
    date: r.date,
    title: r.title,
    items: (r.items as Purchase['items']).map((i) => ({ ...i, qty: Number(i.qty), unitCny: Number(i.unitCny) })),
    costs: (r.costs as Purchase['costs']).map((c) => ({ ...c, kzt: Number(c.kzt) }))
  }),
  noun: ['партия', 'партии', 'партий'],
  feminine: true,
  describe: (p) => {
    const b = purchaseBreakdown(p)
    return `${p.title} · ${b.totalQty} шт · ${fmtKzt(b.totalKzt)}`
  }
}

export const ENTITIES = { sales: sale, expenses: expense, purchases: purchase } as const

export function isCollection(s: string): s is Collection {
  return s in ENTITIES
}

/* ---------------- чтение ---------------- */

export async function loadData(): Promise<DataSet> {
  const [p, s, e, c] = await Promise.all([
    supabase.from('purchases').select('*').order('date').order('created_at'),
    supabase.from('sales').select('*').order('date').order('created_at'),
    supabase.from('expenses').select('*').order('date').order('created_at'),
    supabase.from('settings').select('*').eq('id', 1).maybeSingle()
  ])
  const cfg = check(c) as Row | null
  return {
    purchases: check(p).map(purchase.fromRow),
    sales: check(s).map(sale.fromRow),
    expenses: check(e).map(expense.fromRow),
    config: {
      targetPrice: Number(cfg?.target_price ?? 20000),
      minPrice: Number(cfg?.min_price ?? 17000)
    }
  }
}

/* ---------------- запись ---------------- */

export interface SaveResult {
  created: number
  updated: number
}

/**
 * Добавить или обновить записи. «Кто ввёл» у существующих не меняется;
 * у новых — текущий пользователь (при импорте — значение из файла, если есть).
 */
export async function saveRecords(
  kind: Collection,
  input: unknown[],
  userName: string,
  fromImport = false
): Promise<SaveResult & { described: string[] }> {
  const e = ENTITIES[kind] as unknown as Entity<{ id: string; by?: string }>
  const records = input.map((x) => parse(e.schema, x))
  if (!records.length) return { created: 0, updated: 0, described: [] }
  const existing = check(
    await supabase.from(e.table).select('id, created_by').in('id', records.map((r) => r.id))
  ) as Row[]
  const authorOf = new Map(existing.map((r) => [r.id as string, r.created_by as string]))
  const now = new Date().toISOString()
  const rows = records.map((r) => ({
    ...e.toRow(r),
    created_by: authorOf.get(r.id) ?? ((fromImport && r.by?.trim()) || userName),
    updated_at: now
  }))
  check(await supabase.from(e.table).upsert(rows, { onConflict: 'id' }))
  const updated = records.filter((r) => authorOf.has(r.id)).length
  return { created: records.length - updated, updated, described: records.map((r) => e.describe(r)) }
}

export async function deleteRecord(kind: Collection, id: string): Promise<string> {
  const e = ENTITIES[kind] as unknown as Entity<{ id: string }>
  const rows = check(await supabase.from(e.table).delete().eq('id', id).select()) as Row[]
  if (!rows.length) throw new HttpError(404, 'Запись не найдена — возможно, её уже удалили')
  return e.describe(e.fromRow(rows[0]))
}

export async function saveConfig(input: unknown): Promise<Config> {
  const cfg = parse(ConfigSchema, input)
  if (cfg.minPrice > cfg.targetPrice) throw new HttpError(400, 'Минимальная цена не может быть больше целевой')
  check(
    await supabase.from('settings').upsert({ id: 1, target_price: cfg.targetPrice, min_price: cfg.minPrice })
  )
  return cfg
}

/* ---------------- журнал ---------------- */

/** «Добавлена продажа» / «Изменён расход» / «Удалена партия» */
export function actionText(kind: Collection, action: 'create' | 'update' | 'delete'): string {
  const e = ENTITIES[kind]
  const verb = { create: ['Добавлен', 'Добавлена'], update: ['Изменён', 'Изменена'], delete: ['Удалён', 'Удалена'] }[action]
  return `${verb[e.feminine ? 1 : 0]} ${e.noun[0]}`
}

/** «3 продажи, 1 расход» */
export function countText(kind: Collection, n: number): string {
  const [one, few, many] = ENTITIES[kind].noun
  return `${n} ${plural(n, one, few, many)}`
}

export async function logActivity(user: string, action: string, details = ''): Promise<void> {
  const r = await supabase.from('activity').insert({ user_name: user, action, details })
  // журнал не должен ломать сохранение данных
  if (r.error) console.error('activity:', r.error.message)
}

export async function listActivity(limit: number): Promise<ActivityEntry[]> {
  const rows = check(
    await supabase.from('activity').select('*').order('at', { ascending: false }).limit(limit)
  ) as Row[]
  return rows.map((r) => ({ id: Number(r.id), at: r.at, user: r.user_name, action: r.action, details: r.details }))
}
