import { useCallback, useEffect, useState } from 'react'
import { History as HistoryIcon, Loader2, RefreshCw } from 'lucide-react'
import type { ActivityEntry } from '@shared/api'
import { useApp } from '@/store/app'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, PageTitle } from '@/components/common'

function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (same(d, today)) return 'Сегодня'
  if (same(d, yesterday)) return 'Вчера'
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

const tone = (action: string) =>
  action.startsWith('Удал') ? 'bg-neg' : action.startsWith('Добав') || action.startsWith('Импорт') ? 'bg-pos' : 'bg-gold'

/** История — кто, когда и что изменил. */
export function History() {
  // данные изменились (своя правка или партнёра) — перечитать журнал
  const data = useApp((s) => s.data)
  const [items, setItems] = useState<ActivityEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    try {
      setItems(await api<ActivityEntry[]>('GET', '/activity?limit=300'))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
  }, [load, data])

  const groups: { day: string; items: ActivityEntry[] }[] = []
  for (const it of items ?? []) {
    const day = dayLabel(it.at)
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] })
    groups.at(-1)!.items.push(it)
  }

  return (
    <div className="max-w-[820px]">
      <PageTitle
        sub="Кто, когда и что изменил"
        actions={
          <Button variant="outline" size="sm" onClick={load} disabled={busy}>
            <RefreshCw className={cn(busy && 'animate-spin')} /> Обновить
          </Button>
        }
      >
        История
      </PageTitle>

      {error && <div className="mb-4 rounded-xl border border-neg/30 bg-neg/5 px-4 py-3 text-[13px] text-neg">{error}</div>}

      {items === null ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-muted" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <Empty icon={<HistoryIcon />}>Изменений пока нет</Empty>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <div key={g.day}>
              <div className="section-title mb-2">{g.day}</div>
              <Card className="px-0 py-1 sm:px-0">
                {g.items.map((it) => (
                  <div key={it.id} className="flex gap-3 border-b border-line px-4 py-3 last:border-b-0 sm:px-5">
                    <span className={cn('mt-[7px] size-2 shrink-0 rounded-full', tone(it.action))} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="font-medium">{it.action}</div>
                        <div className="shrink-0 text-[12px] tabular-nums text-muted">
                          {new Date(it.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      {it.details && <div className="mt-0.5 break-words text-[13px] text-muted">{it.details}</div>}
                      <div className="mt-0.5 text-[12px] text-muted/80">{it.user}</div>
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
