import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useApp } from '@/store/app'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const dismiss = useApp((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-5 md:right-5 md:w-[380px]">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            'pointer-events-auto flex w-full animate-toast-in items-start gap-3 rounded-2xl px-4 py-3 text-[14px] shadow-xl md:text-[13px]',
            t.kind === 'err' ? 'bg-[#2a1512] text-[#ffd9d2]' : 'bg-ink text-white'
          )}
        >
          {t.kind === 'ok' && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6fd39a]" />}
          {t.kind === 'err' && <XCircle className="mt-0.5 size-4 shrink-0 text-[#ff8d7a]" />}
          {t.kind === 'info' && <Info className="mt-0.5 size-4 shrink-0 text-gold" />}
          <div className="flex-1">{t.text}</div>
          <button className="opacity-60 hover:opacity-100" onClick={() => dismiss(t.id)} aria-label="Закрыть">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

export function ConfirmDialog() {
  const confirm = useApp((s) => s.confirm)
  const answer = useApp((s) => s.answer)
  return (
    <Dialog
      open={!!confirm}
      onOpenChange={(v) => !v && answer(false)}
      title={confirm?.title ?? ''}
      footer={
        <>
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => answer(false)}>
            Отмена
          </Button>
          <Button variant={confirm?.danger ? 'danger' : 'default'} className="flex-1 sm:flex-none" onClick={() => answer(true)} autoFocus>
            {confirm?.confirmLabel ?? 'OK'}
          </Button>
        </>
      }
    >
      <p className="text-[15px] leading-relaxed md:text-[14px]">{confirm?.message}</p>
    </Dialog>
  )
}
