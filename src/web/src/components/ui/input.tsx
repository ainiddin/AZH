import * as React from 'react'
import { cn } from '@/lib/utils'

// 16px на телефоне — иначе iOS увеличивает страницу при фокусе
const base =
  'h-11 w-full rounded-xl border border-line bg-white px-3 text-[16px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-gold focus:ring-2 focus:ring-gold/20 disabled:cursor-not-allowed disabled:bg-soft/60 disabled:text-muted md:h-9 md:rounded-lg md:text-[14px]'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(base, className)} {...props} />
)
Input.displayName = 'Input'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => <select ref={ref} className={cn(base, 'pr-8', className)} {...props} />
)
Select.displayName = 'Select'

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('mb-1.5 block text-[12px] font-medium text-muted', className)} {...props} />
}

export function Field({
  label,
  hint,
  className,
  children
}: {
  label: string
  hint?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      {children}
      {hint && <div className="mt-1 text-[12px] text-muted">{hint}</div>}
    </div>
  )
}

/** Переключатель из 2–4 вариантов: на телефоне удобнее выпадающего списка. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: React.ReactNode }[]
  className?: string
}) {
  return (
    <div className={cn('flex rounded-xl border border-line bg-soft/60 p-1 md:rounded-lg', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'h-9 flex-1 whitespace-nowrap rounded-lg px-3 text-[14px] transition md:h-7 md:rounded-md md:text-[13px]',
            value === o.value ? 'bg-white font-medium text-ink shadow-sm' : 'text-muted hover:text-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
