import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { compress } from 'hono/compress'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import type { ImportPayload, Me, PublicConfig } from '@shared/api'
import { colorsOf } from '@shared/calc'
import { DEFAULT_COLORS } from '@shared/constants'
import type { Collection } from '@shared/types'
import { todayIso } from '@shared/util'
import { displayName, forgetUser, requireAuth, type AppEnv } from './auth'
import {
  actionText,
  countText,
  deleteRecord,
  HttpError,
  isCollection,
  listActivity,
  loadData,
  logActivity,
  saveConfig,
  saveRecords,
  supabase
} from './db'
import { env } from './env'
import { exportReport } from './excel/export'
import { readWorkbook } from './excel/read'
import { writeTemplate } from './excel/template'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function xlsx(buf: Buffer, fileName: string): Response {
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': XLSX_TYPE,
      'Content-Disposition': `attachment; filename="azh.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'Cache-Control': 'no-store'
    }
  })
}

const api = new Hono<AppEnv>()

api.get('/health', (c) => c.json({ ok: true }))

api.get('/public-config', (c) =>
  c.json<PublicConfig>({ supabaseUrl: env.supabaseUrl, supabaseAnonKey: env.supabaseAnonKey })
)

api.use('*', requireAuth)

api.get('/me', (c) => {
  const u = c.get('user')
  return c.json<Me>({ email: u.email, name: u.name })
})

api.put('/me', async (c) => {
  const { name } = z.object({ name: z.string().trim().min(1, 'Укажите имя').max(40) }).parse(await c.req.json())
  const u = c.get('user')
  const { data, error } = await supabase.auth.admin.updateUserById(u.id, { user_metadata: { name } })
  if (error) throw new Error(error.message)
  forgetUser(u.id)
  return c.json<Me>({ email: u.email, name: displayName(data.user) })
})

api.get('/data', async (c) => c.json(await loadData()))

api.put('/config', async (c) => {
  const cfg = await saveConfig(await c.req.json())
  await logActivity(c.get('user').name, 'Изменены цены', `целевая ${cfg.targetPrice} ₸, минимальная ${cfg.minPrice} ₸`)
  return c.json(await loadData())
})

api.put('/:kind/:id', async (c) => {
  const kind = c.req.param('kind')
  if (!isCollection(kind)) throw new HttpError(404, 'Неизвестный раздел')
  const body = { ...(await c.req.json<object>()), id: c.req.param('id') }
  const user = c.get('user').name
  const r = await saveRecords(kind, [body], user)
  await logActivity(user, actionText(kind, r.created ? 'create' : 'update'), r.described[0])
  return c.json(await loadData())
})

api.delete('/:kind/:id', async (c) => {
  const kind = c.req.param('kind')
  if (!isCollection(kind)) throw new HttpError(404, 'Неизвестный раздел')
  const details = await deleteRecord(kind, c.req.param('id'))
  await logActivity(c.get('user').name, actionText(kind, 'delete'), details)
  return c.json(await loadData())
})

api.post('/import', async (c) => {
  const body = (await c.req.json()) as ImportPayload
  const user = c.get('user').name
  const created: string[] = []
  const updated: string[] = []
  // сначала партии: от них зависят остатки и себестоимость
  for (const kind of ['purchases', 'sales', 'expenses'] as Collection[]) {
    const list = Array.isArray(body[kind]) ? body[kind] : []
    const r = await saveRecords(kind, list, user, true)
    if (r.created) created.push(countText(kind, r.created))
    if (r.updated) updated.push(countText(kind, r.updated))
  }
  const details = [created.length && `добавлено ${created.join(', ')}`, updated.length && `обновлено ${updated.join(', ')}`]
    .filter(Boolean)
    .join('; ')
  await logActivity(user, 'Импорт из Excel', `${body.fileName ?? 'файл'}: ${details || 'без изменений'}`)
  return c.json(await loadData())
})

api.get('/activity', async (c) => {
  const limit = Math.min(500, Math.max(1, Number(c.req.query('limit')) || 200))
  return c.json(await listActivity(limit))
})

api.get('/excel/report', async (c) => {
  const buf = await exportReport(await loadData(), c.get('user').name)
  return xlsx(buf, `AZH отчёт ${todayIso()}.xlsx`)
})

api.get('/excel/template', async () => {
  const data = await loadData()
  return xlsx(await writeTemplate([...new Set([...colorsOf(data), ...DEFAULT_COLORS])]), 'AZH шаблон.xlsx')
})

/** Файл Excel/CSV → таблицы ячеек. План импорта строит браузер (общий код с тестами). */
api.post(
  '/excel/parse',
  bodyLimit({ maxSize: 10 * 1024 * 1024, onError: (c) => c.json({ error: 'Файл больше 10 МБ' }, 413) }),
  async (c) => {
    const name = c.req.query('name') ?? 'file.xlsx'
    const buf = Buffer.from(await c.req.arrayBuffer())
    try {
      return c.json(await readWorkbook(buf, name))
    } catch (e) {
      throw new HttpError(400, `Не удалось прочитать файл: ${(e as Error).message}`)
    }
  }
)

const app = new Hono()

app.use(
  '*',
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", env.supabaseUrl],
      imgSrc: ["'self'", 'data:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", 'data:'],
      frameAncestors: ["'none'"]
    }
  })
)
app.use('*', compress())

app.route('/api', api)
app.all('/api/*', (c) => c.json({ error: 'Не найдено' }, 404))

// фронтенд: файлы сборки, остальное — index.html (одностраничное приложение)
app.use('*', async (c, next) => {
  await next()
  // файлы в /assets с хешем в имени — навсегда; index.html — всегда свежий
  if (c.req.path.startsWith('/assets/')) c.header('Cache-Control', 'public, max-age=31536000, immutable')
  else if (c.res.headers.get('Content-Type')?.includes('text/html')) c.header('Cache-Control', 'no-cache')
})
app.use('*', serveStatic({ root: env.webDir }))
app.get('*', serveStatic({ path: `${env.webDir}/index.html` }))

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status)
  if (err instanceof z.ZodError) return c.json({ error: err.issues[0]?.message ?? 'Неверные данные' }, 400)
  if (err instanceof SyntaxError) return c.json({ error: 'Неверный формат запроса' }, 400)
  console.error(err)
  return c.json({ error: `Ошибка сервера: ${err.message}` }, 500)
})

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`AZH: http://localhost:${info.port}`)
})
