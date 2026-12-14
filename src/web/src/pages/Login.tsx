import { useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/api'
import { Button } from '@/components/ui/button'

function errorText(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Неверный email или пароль'
  if (/email not confirmed/i.test(message)) return 'Email не подтверждён — попросите администратора подтвердить аккаунт'
  if (/fetch|network/i.test(message)) return 'Нет связи с сервером. Проверьте интернет'
  return message
}

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const sb = await supabase()
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setError(errorText(error.message))
    } catch (err) {
      setError(errorText((err as Error).message))
    }
    setBusy(false)
  }

  const field =
    'h-12 w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 text-[16px] text-white outline-none transition placeholder:text-white/35 focus:border-gold/70 focus:bg-white/[0.09]'

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#0e0e0e] px-5 py-10 text-white">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[560px] -translate-x-1/2 rounded-full bg-gold/20 blur-[120px]" />
      <div className="relative w-full max-w-[380px]">
        <div className="mb-10 text-center">
          <div className="font-serif text-[64px] font-semibold leading-none tracking-[0.3em] [margin-right:-0.3em]">AZH</div>
          <div className="mt-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#bdb5a6]">Jacquemus · учёт шарфов</div>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            className={field}
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <div className="relative">
            <input
              className={`${field} pr-12`}
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-white/50 hover:text-white"
              aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          {error && <div className="rounded-xl bg-neg/15 px-4 py-2.5 text-[14px] text-[#ffb4a6]">{error}</div>}
          <Button type="submit" variant="gold" className="mt-2 h-12 text-[16px] md:h-12" disabled={busy || !email || !password}>
            {busy && <Loader2 className="animate-spin" />} Войти
          </Button>
        </form>
        <p className="mt-8 text-center text-[12px] leading-relaxed text-white/35">
          Нет доступа или забыли пароль — напишите администратору
        </p>
      </div>
    </div>
  )
}
