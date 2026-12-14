import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { useApp } from '@/store/app'
import { Header } from '@/components/Header'
import { ConfirmDialog, Toasts } from '@/components/Overlays'
import { Button } from '@/components/ui/button'
import { Login } from '@/pages/Login'
import { Overview } from '@/pages/Overview'
import { Sales } from '@/pages/Sales'
import { Stock } from '@/pages/Stock'
import { Purchases } from '@/pages/Purchases'
import { Expenses } from '@/pages/Expenses'
import { History } from '@/pages/History'
import { Settings } from '@/pages/Settings'
import { ImportDialog } from '@/pages/ImportDialog'

const PAGES = {
  overview: Overview,
  sales: Sales,
  stock: Stock,
  purchases: Purchases,
  expenses: Expenses,
  history: History,
  settings: Settings
}

/** Как часто подтягивать изменения партнёра, пока вкладка открыта. */
const REFRESH_MS = 30_000

export function App() {
  const auth = useApp((s) => s.auth)
  const fatal = useApp((s) => s.fatal)
  const hasData = useApp((s) => !!s.data)
  const page = useApp((s) => s.page)
  const init = useApp((s) => s.init)
  const refresh = useApp((s) => s.refresh)

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    if (auth !== 'in') return
    const tick = () => document.visibilityState === 'visible' && refresh()
    const id = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [auth, refresh])

  let body: React.ReactNode
  if (fatal)
    body = (
      <Splash>
        <div className="max-w-[320px] text-center text-[14px] text-[#e8b4a8]">{fatal}</div>
        <Button variant="dark" onClick={init}>
          Повторить
        </Button>
      </Splash>
    )
  else if (auth === 'loading' || (auth === 'in' && !hasData))
    body = (
      <Splash>
        <Loader2 className="size-5 animate-spin text-[#bdb5a6]" />
      </Splash>
    )
  else if (auth === 'out') body = <Login />
  else {
    const Page = PAGES[page]
    body = (
      <>
        <Header />
        <main className="pb-tabbar mx-auto max-w-[1220px] px-4 pt-5 sm:px-6 md:pb-16 md:pt-7">
          <Page />
        </main>
        <ImportDialog />
      </>
    )
  }

  return (
    <>
      {body}
      <Toasts />
      <ConfirmDialog />
    </>
  )
}

function Splash({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#0e0e0e] text-white">
      <div className="font-serif text-[52px] font-semibold tracking-[0.3em] [margin-right:-0.3em]">AZH</div>
      {children}
    </div>
  )
}
