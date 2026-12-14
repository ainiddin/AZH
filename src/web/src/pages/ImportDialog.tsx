import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, Copy, Download, FileSpreadsheet, Loader2, XCircle } from 'lucide-react'
import type { ImportPayload } from '@shared/api'
import { buildImportPlan, describeSummary, summarizePlan, type ImportPlan, type ImportRow, type Workbook } from '@shared/excel/importPlan'
import type { Expense, Purchase, Sale } from '@shared/types'
import { newId } from '@shared/util'
import { save, useApp } from '@/store/app'
import { download, upload } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { TableWrap } from '@/components/common'

const ACTION: Record<ImportRow['action'], string> = { create: 'Новая', update: 'Обновление', same: 'Без изменений' }

export function ImportDialog() {
  const open = useApp((s) => s.importOpen)
  const setOpen = useApp((s) => s.setImportOpen)
  const me = useApp((s) => s.me?.name ?? '')
  const toast = useApp((s) => s.toast)
  const data = useApp((s) => s.data)
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<string | null>(null)
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [busy, setBusy] = useState(false)

  const close = () => {
    setOpen(false)
    setPlan(null)
    setFile(null)
  }

  const pick = async (f: File | undefined) => {
    if (!f || !data) return
    setBusy(true)
    try {
      const sheets = await upload<Workbook>('/excel/parse', f)
      setFile(f.name)
      setPlan(buildImportPlan(sheets, data, { by: me, nowIso: new Date().toISOString(), newId }))
    } catch (e) {
      toast('err', (e as Error).message)
    }
    setBusy(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  const template = async () => {
    try {
      await download('/excel/template')
    } catch (e) {
      toast('err', (e as Error).message)
    }
  }

  const toggle = (key: string) =>
    plan && setPlan({ ...plan, rows: plan.rows.map((r) => (r.key === key ? { ...r, include: !r.include } : r)) })

  const summary = useMemo(() => (plan ? summarizePlan(plan.rows) : null), [plan])
  const count = plan?.rows.filter((r) => r.include && r.action !== 'same').length ?? 0

  const confirm = async () => {
    if (!plan || !count) return
    const chosen = plan.rows.filter((r) => r.include && r.action !== 'same' && r.record && !r.errors.length)
    const payload: ImportPayload = {
      fileName: file ?? '',
      sales: chosen.filter((r) => r.kind === 'sale').map((r) => r.record as Sale),
      expenses: chosen.filter((r) => r.kind === 'expense').map((r) => r.record as Expense),
      purchases: chosen.filter((r) => r.kind === 'purchase').map((r) => r.record as Purchase)
    }
    setBusy(true)
    const ok = await save('POST', '/import', payload, `Импортировано: ${describeSummary(summary!).replace(/^будет /, '')}`)
    setBusy(false)
    if (ok) close()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && close()}
      title="Импорт из Excel"
      description={plan ? `Файл: ${file}` : 'Продажи, закупки и расходы из .xlsx, .xls или .csv'}
      className={plan ? 'sm:w-[min(1040px,95vw)]' : undefined}
      footer={
        plan ? (
          <>
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setPlan(null)} disabled={busy}>
              Другой файл
            </Button>
            <Button variant="gold" className="flex-1 sm:flex-none" onClick={confirm} disabled={busy || !count}>
              {busy && <Loader2 className="animate-spin" />} Импортировать {count ? `(${count})` : ''}
            </Button>
          </>
        ) : undefined
      }
    >
      {!plan ? (
        <div className="flex flex-col gap-4">
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            accept=".xlsx,.xlsm,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => fileInput.current?.click()}
              disabled={busy}
              className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-gold/50 bg-gold/5 px-4 py-8 text-center transition hover:bg-gold/10 disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-8 animate-spin text-gold" /> : <FileSpreadsheet className="size-8 text-gold" />}
              <span className="font-medium">Выбрать файл…</span>
              <span className="text-[12px] text-muted">.xlsx · .xls · .csv</span>
            </button>
            <button
              onClick={template}
              className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-4 py-8 text-center transition hover:border-ink/30"
            >
              <Download className="size-8 text-muted" />
              <span className="font-medium">Скачать шаблон</span>
              <span className="text-[12px] text-muted">с выпадающими списками</span>
            </button>
          </div>
          <ul className="list-disc pl-5 text-[13px] leading-relaxed text-muted">
            <li>Листы ищутся по названию: «Продажи», «Закупки», «Расходы»; колонки — по заголовкам, порядок не важен.</li>
            <li>Можно загрузить и выгрузку «Отчёт Excel»: строки с ID обновят записи, без ID — добавятся новые.</li>
            <li>Перед записью покажем предпросмотр с ошибками и возможными дублями.</li>
          </ul>
        </div>
      ) : (
        <Preview plan={plan} summary={summary!} toggle={toggle} />
      )}
    </Dialog>
  )
}

function Preview({
  plan,
  summary,
  toggle
}: {
  plan: ImportPlan
  summary: ReturnType<typeof summarizePlan>
  toggle: (key: string) => void
}) {
  const sheets = [...new Set(plan.rows.map((r) => r.sheet))]
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-soft/70 px-4 py-3">
        <div className="font-medium first-letter:uppercase">{describeSummary(summary)}</div>
        <div className="mt-1 flex flex-wrap gap-2 text-[12px]">
          {summary.errors > 0 && <Badge tone="neg">строк с ошибками: {summary.errors}</Badge>}
          {summary.duplicates > 0 && <Badge tone="warn">возможных дублей: {summary.duplicates}</Badge>}
          {summary.same > 0 && <Badge>без изменений: {summary.same}</Badge>}
        </div>
      </div>

      {plan.fileErrors.map((e) => (
        <div key={e} className="flex items-center gap-2 rounded-lg border border-neg/30 bg-neg/5 px-3 py-2 text-[13px] text-neg">
          <XCircle className="size-4" /> {e}
        </div>
      ))}

      {sheets.map((sheet) => (
        <div key={sheet}>
          <h3 className="section-title">{sheet}</h3>
          <TableWrap>
          <table className="tbl">
            <thead>
              <tr>
                <th className="w-8" />
                <th className="w-[70px]">Строка</th>
                <th className="w-[120px]">Действие</th>
                <th>Запись</th>
                <th>Проблемы</th>
              </tr>
            </thead>
            <tbody>
              {plan.rows
                .filter((r) => r.sheet === sheet)
                .map((r) => {
                  const bad = r.errors.length > 0
                  return (
                    <tr key={r.key} className={cn(bad && 'bg-neg/[0.04]', !r.include && !bad && 'text-muted')}>
                      <td>
                        <input
                          type="checkbox"
                          className="accent-[#b08d57]"
                          checked={r.include}
                          disabled={bad || r.action === 'same'}
                          onChange={() => toggle(r.key)}
                          aria-label="Импортировать строку"
                        />
                      </td>
                      <td className="tabular-nums">{r.rows.length > 1 ? `${r.rows[0]}–${r.rows[r.rows.length - 1]}` : r.rows[0]}</td>
                      <td>
                        {bad ? (
                          <Badge tone="neg">Ошибка</Badge>
                        ) : r.duplicate ? (
                          <Badge tone="warn">
                            <Copy className="size-3" /> Возможный дубль
                          </Badge>
                        ) : (
                          <Badge tone={r.action === 'create' ? 'pos' : r.action === 'update' ? 'gold' : 'neutral'}>{ACTION[r.action]}</Badge>
                        )}
                      </td>
                      <td>{r.label}</td>
                      <td className="text-[12px]">
                        {r.errors.map((e, i) => (
                          <div key={i} className="text-neg">
                            {sheet}, строка {e.row}
                            {e.column ? `, «${e.column}»` : ''}: {e.message}
                          </div>
                        ))}
                        {r.warnings.map((w) => (
                          <div key={w} className="flex items-center gap-1 text-warn">
                            <AlertTriangle className="size-3" /> {w}
                          </div>
                        ))}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
          </TableWrap>
        </div>
      ))}
      {plan.rows.length === 0 && !plan.fileErrors.length && <div className="text-[13px] text-muted">В файле нет строк с данными.</div>}
    </div>
  )
}
