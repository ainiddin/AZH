import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** На телефоне — шторка снизу на всю ширину, на компьютере — окно по центру. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  className?: string
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
        <D.Content
          aria-describedby={undefined}
          // без автофокуса: на телефоне не выскакивает клавиатура и нет рамки на крестике
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[22px] bg-white shadow-2xl outline-none data-[state=open]:animate-sheet-up',
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88vh] sm:w-[min(560px,92vw)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-line sm:data-[state=open]:animate-pop-in',
            className
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-3 sm:px-6 sm:py-4">
            <div>
              <D.Title className="font-serif text-[24px] font-semibold leading-tight">{title}</D.Title>
              {description && <D.Description className="mt-1 text-[13px] text-muted">{description}</D.Description>}
            </div>
            <D.Close
              className="-mr-1 rounded-lg p-1.5 text-muted outline-none hover:bg-soft hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/40"
              aria-label="Закрыть"
            >
              <X className="size-5" />
            </D.Close>
          </div>
          {children && <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-5 py-4 sm:px-6">{children}</div>}
          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-3">
              {footer}
            </div>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
