/**
 * Перенос данных из старого GitHub-репозитория (data/*.json) в Supabase.
 *
 *   git clone https://github.com/<владелец>/jacquemus-data
 *   npm run migrate -- ../jacquemus-data
 *
 * Повторный запуск безопасен: записи с теми же ID обновляются, дублей не будет.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { DataSetSchema } from '@shared/schemas'
import type { Collection } from '@shared/types'
import { ENTITIES, logActivity, saveConfig, supabase } from '../src/server/db'

const dir = process.argv[2]
if (!dir) {
  console.error('Укажите папку с клоном репозитория данных: npm run migrate -- <папка>')
  process.exit(1)
}

const read = (name: string) => JSON.parse(readFileSync(join(dir, 'data', `${name}.json`), 'utf8'))
const data = DataSetSchema.parse({
  purchases: read('purchases'),
  sales: read('sales'),
  expenses: read('expenses'),
  config: read('config')
})

for (const kind of ['purchases', 'sales', 'expenses'] as Collection[]) {
  const e = ENTITIES[kind]
  const rows = (data[kind] as { id: string; by?: string; createdAt?: string }[]).map((r) => ({
    ...e.toRow(r as never),
    created_by: r.by || 'GitHub',
    // время создания из старых данных — чтобы порядок продаж в списке не поменялся
    ...(r.createdAt ? { created_at: r.createdAt } : {})
  }))
  if (!rows.length) continue
  const { error } = await supabase.from(e.table).upsert(rows, { onConflict: 'id' })
  if (error) throw new Error(`${kind}: ${error.message}`)
  console.log(`${kind}: ${rows.length}`)
}

await saveConfig(data.config)
console.log(`цены: ${data.config.targetPrice} / ${data.config.minPrice}`)
await logActivity('AZH', 'Перенос данных из GitHub', `${data.purchases.length} партий, ${data.sales.length} продаж, ${data.expenses.length} расходов`)
console.log('Готово')
