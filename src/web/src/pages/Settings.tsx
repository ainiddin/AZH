import { useEffect, useState } from 'react'
import { Loader2, LogOut, Smartphone } from 'lucide-react'
import type { Me } from '@shared/api'
import { fmtKzt } from '@shared/util'
import { save, useApp, useData } from '@/store/app'
import { api } from '@/lib/api'
import { num } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { PageTitle } from '@/components/common'

export function Settings() {
  const data = useData()
  const me = useApp((s) => s.me)!
  const toast = useApp((s) => s.toast)
  const signOut = useApp((s) => s.signOut)

  const [target, setTarget] = useState(String(data.config.targetPrice))
  const [min, setMin] = useState(String(data.config.minPrice))
  useEffect(() => {
    setTarget(String(data.config.targetPrice))
    setMin(String(data.config.minPrice))
  }, [data.config.targetPrice, data.config.minPrice])

  const [name, setName] = useState(me.name)
  const [busy, setBusy] = useState(false)

  const t = num(target)
  const m = num(min)
  const pricesValid = t > 0 && m > 0 && m <= t
  const pricesChanged = t !== data.config.targetPrice || m !== data.config.minPrice

  const saveName = async () => {
    setBusy(true)
    try {
      const next = await api<Me>('PUT', '/me', { name: name.trim() })
      useApp.setState({ me: next })
      toast('ok', 'Имя сохранено')
    } catch (e) {
      toast('err', (e as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="max-w-[760px]">
      <PageTitle>Настройки</PageTitle>

      <div className="flex flex-col gap-4 sm:gap-5">
        <Card>
          <CardTitle>Профиль</CardTitle>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label="Ваше имя" hint="Его видят в продажах, расходах и истории">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            </Field>
            <Button onClick={saveName} disabled={busy || !name.trim() || name.trim() === me.name} className="sm:mb-[22px]">
              {busy && <Loader2 className="animate-spin" />} Сохранить
            </Button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px]">
            <span className="min-w-0 truncate text-muted">Вход: {me.email}</span>
            <Button variant="danger" size="sm" onClick={signOut}>
              <LogOut /> Выйти
            </Button>
          </div>
        </Card>

        <Card>
          <CardTitle>Цены (общие для всех)</CardTitle>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Целевая цена, ₸" hint="Для сценариев и безубыточности">
              <Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
            </Field>
            <Field label="Минимальная, ₸" hint="Ниже — предупреждение">
              <Input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={() => save('PUT', '/config', { targetPrice: t, minPrice: m }, 'Цены сохранены')}
              disabled={!pricesValid || !pricesChanged}
            >
              Сохранить цены
            </Button>
            {!pricesValid ? (
              <span className="text-[13px] text-neg">Минимальная цена не может быть больше целевой</span>
            ) : (
              <span className="text-[13px] text-muted">
                сейчас: {fmtKzt(data.config.targetPrice)} / {fmtKzt(data.config.minPrice)}
              </span>
            )}
          </div>
        </Card>

        <Card>
          <CardTitle>
            <span className="inline-flex items-center gap-2">
              <Smartphone className="size-4" /> Как значок на телефоне
            </span>
          </CardTitle>
          <div className="grid gap-3 text-[14px] leading-relaxed sm:grid-cols-2 md:text-[13px]">
            <div>
              <b>iPhone (Safari):</b> кнопка «Поделиться» → «На экран „Домой“».
            </div>
            <div>
              <b>Android (Chrome):</b> меню ⋮ → «Добавить на главный экран».
            </div>
          </div>
          <p className="mt-2 text-[13px] text-muted">AZH откроется как обычное приложение — без адресной строки.</p>
        </Card>
      </div>
    </div>
  )
}
