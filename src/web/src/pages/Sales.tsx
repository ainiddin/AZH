import { useMemo, useState } from 'react'
import { Check, Pencil, Search, ShoppingBag, Trash2 } from 'lucide-react'
import { availableFor, colorsOf, saleWarnings } from '@shared/calc'
import { CHANNELS, STATUS_LABEL } from '@shared/constants'
import type { Channel, Sale } from '@shared/types'
import { fmtDate, fmtKzt, newId, plural, todayIso } from '@shared/util'
import { save, useApp, useData } from '@/store/app'
import { cn, num } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Segmented, Select } from '@/components/ui/input'
import { ColorDot, ColorName, Empty, Money, PageTitle, TableWrap, Warnings } from '@/components/common'

type Filter = 'all' | Sale['status']

export function Sales() {
  const data = useData()
  const ask = useApp((s) => s.ask)
  const [open, setOpen] = useState<Sale | 'new' | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const rows = [...data.sales]
    .filter((s) => filter === 'all' || s.status === filter)
    .filter((s) => !q || [s.color, s.buyer, s.channel, s.note].some((x) => x.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const totalQty = rows.reduce((s, r) => s + r.qty, 0)
  const totalSum = rows.reduce((s, r) => s + r.qty * r.price, 0)
  const reservedCount = data.sales.filter((s) => s.status === 'reserved').length

  const remove = async (s: Sale) => {
    const yes = await ask({
      title: 'Удалить продажу?',
      message: `${fmtDate(s.date)} · ${s.color} × ${s.qty} · ${fmtKzt(s.qty * s.price)}${s.buyer ? ' · ' + s.buyer : ''}`,
      confirmLabel: 'Удалить',
      danger: true
    })
    if (yes) return save('DELETE', `/sales/${s.id}`, undefined, 'Продажа удалена')
    return false
  }

  const markPaid = (s: Sale) => save('PUT', `/sales/${s.id}`, { ...s, status: 'paid' }, `Оплачено: ${s.color} × ${s.qty}`)

  return (
    <div>
      <PageTitle
        sub={`${rows.length} ${plural(rows.length, 'продажа', 'продажи', 'продаж')} · ${totalQty} шт · ${fmtKzt(totalSum)}`}
        add={{ label: 'Новая продажа', onClick: () => setOpen('new') }}
      >
        Продажи
      </PageTitle>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          className="sm:w-[320px]"
          options={[
            { value: 'all', label: 'Все' },
            { value: 'paid', label: STATUS_LABEL.paid },
            { value: 'reserved', label: `${STATUS_LABEL.reserved}${reservedCount ? ` · ${reservedCount}` : ''}` }
          ]}
        />
        <div className="relative sm:ml-auto sm:w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Поиск: покупатель, цвет…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <Empty icon={<ShoppingBag />}>{data.sales.length ? 'Ничего не найдено' : 'Продаж пока нет — добавьте первую'}</Empty>
        </Card>
      ) : (
        <>
          {/* телефон: карточки */}
          <div className="flex flex-col gap-2 md:hidden">
            {rows.map((s) => (
              <Card key={s.id} className="px-4 py-3 active:bg-soft/50" onClick={() => setOpen(s)}>
                <div className="flex items-start gap-3">
                  <ColorDot color={s.color} className="mt-1 size-4" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="truncate font-medium">
                        {s.color} <span className="text-muted">× {s.qty}</span>
                      </div>
                      <Money value={s.qty * s.price} className="font-semibold" />
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[13px] text-muted">
                      <span className="truncate">
                        {fmtDate(s.date).slice(0, 5)} · {s.channel}
                        {s.buyer && ` · ${s.buyer}`}
                      </span>
                      {s.status === 'reserved' ? (
                        <button
                          className="shrink-0 rounded-full bg-gold/15 px-2.5 py-1 text-[12px] font-medium text-[#7d6237] active:bg-gold/25"
                          onClick={(e) => {
                            e.stopPropagation()
                            markPaid(s)
                          }}
                        >
                          Бронь → оплачено
                        </button>
                      ) : (
                        <Badge tone="pos">{STATUS_LABEL.paid}</Badge>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* компьютер: таблица */}
          <Card className="hidden md:block">
            <TableWrap>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Цвет</th>
                    <th className="num">Шт</th>
                    <th className="num">Цена</th>
                    <th className="num">Сумма</th>
                    <th>Канал</th>
                    <th>Статус</th>
                    <th>Покупатель</th>
                    <th>Доставка</th>
                    <th>Кто</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td className="tabular-nums">{fmtDate(s.date)}</td>
                      <td className="whitespace-nowrap">
                        <ColorName color={s.color} />
                      </td>
                      <td className="num">{s.qty}</td>
                      <td className={s.price < data.config.minPrice ? 'num text-neg' : 'num'}>
                        <Money value={s.price} />
                      </td>
                      <td className="num font-medium">
                        <Money value={s.qty * s.price} />
                      </td>
                      <td>{s.channel}</td>
                      <td>
                        {s.status === 'reserved' ? (
                          <button onClick={() => markPaid(s)} title="Отметить как оплаченную" className="group">
                            <Badge tone="gold" className="group-hover:bg-pos/10 group-hover:text-pos">
                              <span className="group-hover:hidden">{STATUS_LABEL.reserved}</span>
                              <span className="hidden items-center gap-1 group-hover:inline-flex">
                                <Check className="size-3" /> Оплачено
                              </span>
                            </Badge>
                          </button>
                        ) : (
                          <Badge tone="pos">{STATUS_LABEL.paid}</Badge>
                        )}
                      </td>
                      <td className="max-w-[160px] truncate" title={s.note || undefined}>
                        {s.buyer || <span className="text-muted">—</span>}
                      </td>
                      <td className="whitespace-nowrap text-muted">{s.delivery === 'us' ? `мы · ${fmtKzt(s.deliveryCost)}` : 'покупатель'}</td>
                      <td className="text-muted">{s.by}</td>
                      <td className="whitespace-nowrap text-right">
                        <Button size="icon" variant="ghost" onClick={() => setOpen(s)} aria-label="Изменить">
                          <Pencil />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(s)} aria-label="Удалить">
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  <tr className="total bg-soft/50 font-semibold">
                    <td colSpan={2}>Итого</td>
                    <td className="num">{totalQty}</td>
                    <td />
                    <td className="num">
                      <Money value={totalSum} />
                    </td>
                    <td colSpan={6} />
                  </tr>
                </tbody>
              </table>
            </TableWrap>
          </Card>
        </>
      )}

      {open && <SaleDialog sale={open === 'new' ? null : open} onClose={() => setOpen(null)} onDelete={remove} />}
    </div>
  )
}

interface Form {
  date: string
  color: string
  qty: string
  price: string
  channel: Channel
  status: Sale['status']
  buyer: string
  delivery: Sale['delivery']
  deliveryCost: string
  note: string
}

const LAST_CHANNEL = 'azh-last-channel'

function lastChannel(): Channel {
  try {
    const c = localStorage.getItem(LAST_CHANNEL) as Channel | null
    if (c && (CHANNELS as readonly string[]).includes(c)) return c
  } catch {
    // нет доступа к хранилищу — не страшно
  }
  return 'Instagram'
}

function SaleDialog({ sale, onClose, onDelete }: { sale: Sale | null; onClose: () => void; onDelete: (s: Sale) => Promise<boolean> }) {
  const data = useData()
  const colors = useMemo(() => colorsOf(data), [data])
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<Form>(() =>
    sale
      ? {
          date: sale.date,
          color: sale.color,
          qty: String(sale.qty),
          price: String(sale.price),
          channel: sale.channel,
          status: sale.status,
          buyer: sale.buyer,
          delivery: sale.delivery,
          deliveryCost: String(sale.deliveryCost),
          note: sale.note
        }
      : {
          date: todayIso(),
          color: colors.find((c) => availableFor(data, c) > 0) ?? colors[0] ?? '',
          qty: '1',
          price: String(data.config.targetPrice),
          channel: lastChannel(),
          status: 'paid',
          buyer: '',
          delivery: 'buyer',
          deliveryCost: '0',
          note: ''
        }
  )
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const qty = num(form.qty)
  const price = num(form.price)
  const deliveryCost = form.delivery === 'us' ? num(form.deliveryCost) : 0
  const errors: string[] = []
  if (!form.date) errors.push('Укажите дату')
  if (!form.color.trim()) errors.push('Выберите цвет')
  if (!Number.isInteger(qty) || qty <= 0) errors.push('Количество — целое число больше 0')
  if (!(price >= 0)) errors.push('Цена — число')
  if (!(deliveryCost >= 0)) errors.push('Стоимость доставки — число')
  const warnings = errors.length === 0 ? saleWarnings(data, { id: sale?.id ?? '__new', color: form.color, qty, price }) : []

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (errors.length || busy) return
    setBusy(true)
    const id = sale?.id ?? newId('s')
    const ok = await save(
      'PUT',
      `/sales/${id}`,
      {
        date: form.date,
        color: form.color.trim(),
        qty,
        price,
        channel: form.channel,
        status: form.status,
        buyer: form.buyer.trim(),
        delivery: form.delivery,
        deliveryCost,
        note: form.note.trim()
      },
      sale ? 'Продажа изменена' : `Продажа добавлена: ${form.color} × ${qty}`
    )
    setBusy(false)
    if (!ok) return
    try {
      localStorage.setItem(LAST_CHANNEL, form.channel)
    } catch {
      // не страшно
    }
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={sale ? 'Продажа' : 'Новая продажа'}
      className="sm:w-[min(640px,94vw)]"
      footer={
        <>
          {sale && (
            <Button
              variant="ghost"
              className="mr-auto text-neg hover:text-neg"
              onClick={async () => (await onDelete(sale)) && onClose()}
            >
              <Trash2 /> Удалить
            </Button>
          )}
          <Button variant="outline" className="hidden sm:inline-flex" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="gold" className={cn(!sale && 'flex-1 sm:flex-none')} onClick={() => submit()} disabled={errors.length > 0 || busy}>
            {sale ? 'Сохранить' : `Добавить${qty > 0 && price >= 0 ? ` · ${fmtKzt(qty * price)}` : ''}`}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Цвет" hint={colors.length === 0 ? 'Цветов пока нет — сначала добавьте партию в «Закупках»' : undefined}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {colors.map((c) => {
              const left = availableFor(data, c, sale?.id)
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => set('color', c)}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition',
                    form.color === c ? 'border-gold bg-gold/10 ring-2 ring-gold/25' : 'border-line bg-white hover:border-ink/30'
                  )}
                >
                  <ColorDot color={c} className="size-5" />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[14px]">{c}</span>
                    <span className={cn('text-[12px]', left > 0 ? 'text-muted' : 'text-neg')}>{Math.max(0, left)} шт</span>
                  </span>
                </button>
              )
            })}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Кол-во">
            <Input inputMode="numeric" value={form.qty} onChange={(e) => set('qty', e.target.value)} />
          </Field>
          <Field label="Цена за шт, ₸">
            <Input inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} />
          </Field>
          <Field label="Дата" className="col-span-2 sm:col-span-1">
            <Input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Статус">
            <Segmented
              value={form.status}
              onChange={(v) => set('status', v)}
              options={[
                { value: 'paid', label: STATUS_LABEL.paid },
                { value: 'reserved', label: STATUS_LABEL.reserved }
              ]}
            />
          </Field>
          <Field label="Канал">
            <Select value={form.channel} onChange={(e) => set('channel', e.target.value as Channel)}>
              {CHANNELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Покупатель">
          <Input value={form.buyer} onChange={(e) => set('buyer', e.target.value)} placeholder="Имя, @ник или телефон" />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Доставку оплачивает">
            <Segmented
              value={form.delivery}
              onChange={(v) => set('delivery', v)}
              options={[
                { value: 'buyer', label: 'Покупатель' },
                { value: 'us', label: 'Мы' }
              ]}
            />
          </Field>
          {form.delivery === 'us' && (
            <Field label="Стоимость доставки, ₸">
              <Input inputMode="decimal" value={form.deliveryCost} onChange={(e) => set('deliveryCost', e.target.value)} />
            </Field>
          )}
        </div>

        <Field label="Комментарий">
          <Input value={form.note} onChange={(e) => set('note', e.target.value)} />
        </Field>

        {errors.length > 0 && form.qty !== '' && <div className="text-[13px] text-neg">{errors.join(' · ')}</div>}
        <Warnings items={warnings} />
        {sale && <div className="text-[12px] text-muted">Кто ввёл: {sale.by || '—'}</div>}
        {/* Enter в поле отправляет форму */}
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  )
}
