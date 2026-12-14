import { useState } from 'react'
import {
  FileDown,
  FileUp,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Truck,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import { useApp, type Page } from '@/store/app'
import { download } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

const TABS: [Page, string, LucideIcon][] = [
  ['overview', 'Обзор', LayoutDashboard],
  ['sales', 'Продажи', ShoppingBag],
  ['stock', 'Склад', Package],
  ['purchases', 'Закупки', Truck],
  ['expenses', 'Расходы', Wallet],
  ['history', 'История', History],
  ['settings', 'Настройки', Settings]
]
const MOBILE_TABS = TABS.slice(0, 5)

function Logo({ small }: { small?: boolean }) {
  return (
    <div className="leading-none">
      <div className={cn('font-serif font-semibold tracking-[0.28em]', small ? 'text-[24px]' : 'text-[28px]')}>AZH</div>
      <div className={cn('mt-1.5 font-medium uppercase tracking-[0.16em] text-[#bdb5a6]', small ? 'text-[9px]' : 'text-[10px]')}>
        Jacquemus · учёт шарфов
      </div>
    </div>
  )
}

function useReport() {
  const toast = useApp((s) => s.toast)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await download('/excel/report')
    } catch (e) {
      toast('err', (e as Error).message)
    }
    setBusy(false)
  }
  return { busy, run }
}

export function Header() {
  const page = useApp((s) => s.page)
  const setPage = useApp((s) => s.setPage)
  const setImportOpen = useApp((s) => s.setImportOpen)
  const me = useApp((s) => s.me)
  const report = useReport()
  const [menu, setMenu] = useState(false)

  return (
    <>
      {/* компьютер и планшет */}
      <header className="sticky top-0 z-30 hidden bg-[#111] text-white md:block">
        <div className="mx-auto flex max-w-[1220px] items-center gap-6 px-6 pt-4">
          <Logo />
          <div className="flex-1" />
          <Button variant="dark" size="sm" disabled={report.busy} onClick={report.run}>
            <FileDown /> Отчёт Excel
          </Button>
          <Button variant="dark" size="sm" onClick={() => setImportOpen(true)}>
            <FileUp /> Импорт из Excel
          </Button>
          <button
            onClick={() => setPage('settings')}
            className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-3 text-[13px] text-[#d9d2c4] hover:bg-white/5"
          >
            <span className="grid size-7 place-items-center rounded-full bg-gold/90 text-[12px] font-semibold text-white">
              {me?.name.slice(0, 1).toUpperCase()}
            </span>
            {me?.name}
          </button>
        </div>
        <nav className="mx-auto flex max-w-[1220px] items-center gap-1 overflow-x-auto px-6 pt-2">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPage(key)}
              className={cn(
                'whitespace-nowrap border-b-2 px-3.5 py-3 text-[14px] transition-colors',
                page === key ? 'border-gold text-white' : 'border-transparent text-[#9d978b] hover:text-white'
              )}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* телефон: шапка */}
      <header className="sticky top-0 z-30 bg-[#111] pt-[env(safe-area-inset-top)] text-white md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo small />
          <button onClick={() => setMenu(true)} className="-mr-2 rounded-xl p-2.5 text-[#d9d2c4] active:bg-white/10" aria-label="Меню">
            <Menu className="size-6" />
          </button>
        </div>
      </header>

      {/* телефон: нижнее меню */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#111]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setPage(key)}
              className={cn('flex flex-col items-center gap-1 pb-2 pt-2.5 text-[10.5px] transition-colors', page === key ? 'text-gold' : 'text-[#8f897d]')}
            >
              <Icon className="size-[22px]" strokeWidth={page === key ? 2.2 : 1.7} />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <Dialog open={menu} onOpenChange={setMenu} title={me?.name ?? 'Меню'} description={me?.email}>
        <div className="-mx-2 flex flex-col">
          {[
            { icon: History, label: 'История изменений', onClick: () => setPage('history') },
            { icon: Settings, label: 'Настройки', onClick: () => setPage('settings') },
            { icon: FileDown, label: 'Скачать отчёт Excel', onClick: report.run },
            { icon: FileUp, label: 'Импорт из Excel', onClick: () => setImportOpen(true) },
            { icon: LogOut, label: 'Выйти', onClick: () => useApp.getState().signOut(), danger: true }
          ].map(({ icon: Icon, label, onClick, danger }) => (
            <button
              key={label}
              onClick={() => {
                setMenu(false)
                onClick()
              }}
              className={cn('flex items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[16px] active:bg-soft', danger && 'text-neg')}
            >
              <Icon className="size-5 text-muted" />
              {label}
            </button>
          ))}
        </div>
      </Dialog>
    </>
  )
}
