import * as React from 'react'
import { AlertTriangle, Plus } from 'lucide-react'
import { COLOR_SWATCH } from '@shared/constants'
import { fmtKzt } from '@shared/util'
import { cn } from '@/lib/utils'
import { Card } from './ui/card'
import { Button } from './ui/button'

export function ColorDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      className={cn('inline-block size-3 shrink-0 rounded-full border border-black/10', className)}
      style={{ background: COLOR_SWATCH[color] ?? '#c9c3b6' }}
    />
  )
}

export function ColorName({ color }: { color: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <ColorDot color={color} />
      {color}
    </span>
  )
}

export function Kpi({
  label,
  value,
  sub,
  tone,
  className
}: {
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
  tone?: 'pos' | 'neg' | null
  className?: string
}) {
  return (
    <Card className={cn('px-4 py-3.5 sm:py-4', className)}>
      <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted">{label}</div>
      <div
        className={cn(
          'mt-1 font-serif text-[23px] font-semibold leading-tight tabular-nums sm:text-[27px]',
          tone === 'pos' && 'text-pos',
          tone === 'neg' && 'text-neg'
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[12px] leading-snug text-muted">{sub}</div>}
    </Card>
  )
}

export function Money({ value, signed, className }: { value: number; signed?: boolean; className?: string }) {
  const tone = signed ? (value > 0 ? 'text-pos' : value < 0 ? 'text-neg' : '') : ''
  return <span className={cn('whitespace-nowrap tabular-nums', tone, className)}>{fmtKzt(value)}</span>
}

export function Warnings({ items }: { items: string[] }) {
  if (!items.length) return null
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-[#f0dcb0] bg-[#fff7e6] px-3 py-2 text-[13px] text-warn">
      {items.map((w) => (
        <div key={w} className="flex items-center gap-2">
          <AlertTriangle className="size-4 shrink-0" />
          {w}
        </div>
      ))}
    </div>
  )
}

/** Заголовок страницы; основное действие на телефоне — круглая кнопка над нижним меню. */
export function PageTitle({
  children,
  sub,
  actions,
  add
}: {
  children: React.ReactNode
  sub?: React.ReactNode
  actions?: React.ReactNode
  add?: { label: string; onClick: () => void }
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-none sm:text-[36px]">{children}</h1>
        {sub && <div className="mt-1.5 text-[13px] text-muted">{sub}</div>}
      </div>
      <div className="flex shrink-0 gap-2">
        {actions}
        {add && (
          <>
            <Button className="hidden md:inline-flex" variant="gold" onClick={add.onClick}>
              <Plus /> {add.label}
            </Button>
            <button
              onClick={add.onClick}
              aria-label={add.label}
              className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full bg-gold text-white shadow-[0_10px_30px_-8px_rgba(120,90,40,.7)] transition active:scale-95 md:hidden"
            >
              <Plus className="size-7" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export function Empty({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-[13px] text-muted">
      {icon && <span className="text-line [&_svg]:size-10">{icon}</span>}
      {children}
    </div>
  )
}

/** Таблица на компьютере; на узком экране прокручивается по горизонтали. */
export function TableWrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5', className)}>{children}</div>
}
