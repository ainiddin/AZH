import * as React from 'react'
import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-ink text-white border-ink hover:bg-black',
  gold: 'bg-gold text-white border-gold hover:brightness-95 shadow-[0_6px_18px_-8px_rgba(176,141,87,.8)]',
  outline: 'bg-white text-ink border-line hover:border-ink/40',
  ghost: 'bg-transparent border-transparent text-muted hover:text-ink hover:bg-soft/70',
  danger: 'bg-white text-neg border-line hover:border-neg/50',
  dark: 'bg-white/5 text-white border-white/15 hover:bg-white/10'
} as const

const sizes = {
  default: 'h-11 px-5 md:h-9 md:px-4',
  sm: 'h-9 px-3 text-[13px] md:h-8',
  icon: 'h-10 w-10 p-0 md:h-8 md:w-8'
} as const

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl border font-medium transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  )
)
Button.displayName = 'Button'
