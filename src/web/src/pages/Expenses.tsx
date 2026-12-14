import { useState } from 'react'
import { Pencil, Trash2, Wallet } from 'lucide-react'
import { EXPENSE_CATEGORIES } from '@shared/constants'
import type { Expense, ExpenseCategory } from '@shared/types'
import { fmtDate, fmtKzt, newId, todayIso } from '@shared/util'
import { save, useApp, useData } from '@/store/app'
import { cn, num } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { Empty, Money, PageTitle, TableWrap } from '@/components/common'

export function Expenses() {
  const data = useData()
  const ask = useApp((s) => s.ask)
  const [open, setOpen] = useState<Expense | 'new' | null>(null)

  const remove = async (x: Expense) => {
    const yes = await ask({
      title: 'Удалить расход?',
      message: `${fmtDate(x.date)} · ${x.category} · ${fmtKzt(x.amount)}${x.note ? ' · ' + x.note : ''}`,
      confirmLabel: 'Удалить',
      danger: true
    })
    if (yes) return save('DELETE', `/expenses/${x.id}`, undefined, 'Расход удалён')
    return false
  }

  const rows = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date))
  const byCat = EXPENSE_CATEGORIES.map((c) => ({ c, sum: data.expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) })).filter(
    (x) => x.sum > 0
  )
  const total = rows.reduce((s, e) => s + e.amount, 0)

  return (
    <div>
      <PageTitle sub={`Всего ${fmtKzt(total)}`} add={{ label: 'Новый расход', onClick: () => setOpen('new') }}>
        Расходы
      </PageTitle>

      {byCat.length > 0 && (
        <div className="-mx-4 mb-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-5 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:gap-3 sm:px-0">
          {byCat.map(({ c, sum }) => (
            <Card key={c} className="shrink-0 px-4 py-3">
              <div className="whitespace-nowrap text-[11px] uppercase tracking-[0.06em] text-muted">{c}</div>
              <div className="mt-1 whitespace-nowrap font-serif text-[22px] font-semibold tabular-nums">{fmtKzt(sum)}</div>
            </Card>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <Card>
          <Empty icon={<Wallet />}>Расходов пока нет</Empty>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-2 md:hidden">
            {rows.map((x) => (
              <Card key={x.id} className="px-4 py-3 active:bg-soft/50" onClick={() => setOpen(x)}>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-medium">{x.category}</div>
                  <Money value={x.amount} className="font-semibold" />
                </div>
                <div className="mt-0.5 truncate text-[13px] text-muted">
                  {fmtDate(x.date)}
                  {x.note && ` · ${x.note}`}
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden md:block">
            <TableWrap>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Категория</th>
                    <th className="num">Сумма</th>
                    <th>Комментарий</th>
                    <th>Кто</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.id}>
                      <td className="tabular-nums">{fmtDate(x.date)}</td>
                      <td>{x.category}</td>
                      <td className="num font-medium">
                        <Money value={x.amount} />
                      </td>
                      <td className="text-muted">{x.note}</td>
                      <td className="text-muted">{x.by}</td>
                      <td className="whitespace-nowrap text-right">
                        <Button size="icon" variant="ghost" aria-label="Изменить" onClick={() => setOpen(x)}>
                          <Pencil />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(x)} aria-label="Удалить">
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  <tr className="total bg-soft/50 font-semibold">
                    <td colSpan={2}>Итого</td>
                    <td className="num">
                      <Money value={total} />
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tbody>
              </table>
            </TableWrap>
          </Card>
        </>
      )}

      {open && <ExpenseDialog expense={open === 'new' ? null : open} onClose={() => setOpen(null)} onDelete={remove} />}
    </div>
  )
}

function ExpenseDialog({
  expense,
  onClose,
  onDelete
}: {
  expense: Expense | null
  onClose: () => void
  onDelete: (x: Expense) => Promise<boolean>
}) {
  const [form, setForm] = useState({
    date: expense?.date ?? todayIso(),
    category: (expense?.category ?? 'Реклама') as ExpenseCategory,
    amount: expense ? String(expense.amount) : '',
    note: expense?.note ?? ''
  })
  const [busy, setBusy] = useState(false)
  const amount = num(form.amount)
  const valid = !!form.date && amount >= 0 && form.amount.trim() !== ''

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    const ok = await save(
      'PUT',
      `/expenses/${expense?.id ?? newId('e')}`,
      { date: form.date, category: form.category, amount, note: form.note.trim() },
      expense ? 'Расход изменён' : `Расход добавлен: ${form.category} · ${fmtKzt(amount)}`
    )
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={expense ? 'Расход' : 'Новый расход'}
      footer={
        <>
          {expense && (
            <Button variant="ghost" className="mr-auto text-neg hover:text-neg" onClick={async () => (await onDelete(expense)) && onClose()}>
              <Trash2 /> Удалить
            </Button>
          )}
          <Button variant="outline" className="hidden sm:inline-flex" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="gold" className={cn(!expense && 'flex-1 sm:flex-none')} onClick={() => submit()} disabled={!valid || busy}>
            {expense ? 'Сохранить' : 'Добавить'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Категория">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {EXPENSE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, category: c })}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left text-[14px] transition',
                  form.category === c ? 'border-gold bg-gold/10 ring-2 ring-gold/25' : 'border-line bg-white hover:border-ink/30'
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Сумма, ₸">
            <Input inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} autoFocus={!expense} />
          </Field>
          <Field label="Дата">
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
        </div>
        <Field label="Комментарий">
          <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Например, таргет в Instagram" />
        </Field>
        {expense && <div className="text-[12px] text-muted">Кто ввёл: {expense.by || '—'}</div>}
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  )
}
