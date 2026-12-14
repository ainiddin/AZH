import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { breakeven, byChannel, costByColor, finance, scenarios, stockByColor } from '@shared/calc'
import { COLOR_SWATCH } from '@shared/constants'
import { fmtKzt, fmtPct } from '@shared/util'
import { useApp, useData } from '@/store/app'
import { Card, CardTitle } from '@/components/ui/card'
import { ColorName, Empty, Kpi, Money, TableWrap } from '@/components/common'
import { cn } from '@/lib/utils'

const axis = { fontSize: 12, fill: '#7a766e' }
const short = (n: number) => (Math.abs(n) >= 1000 ? `${Math.round(n / 1000)} тыс` : String(n))
const tooltipStyle = { borderRadius: 12, border: '1px solid #e6e1d6', fontSize: 12 }

function greeting(): string {
  const h = new Date().getHours()
  return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'
}

export function Overview() {
  const data = useData()
  const name = useApp((s) => s.me?.name)
  const f = useMemo(() => finance(data), [data])
  const sc = useMemo(() => scenarios(data), [data])
  const channels = useMemo(() => byChannel(data), [data])
  const stock = useMemo(() => stockByColor(data), [data])
  const unit = useMemo(() => costByColor(data.purchases), [data])
  const beT = breakeven(data, data.config.targetPrice)
  const beM = breakeven(data, data.config.minPrice)
  const progress = Math.min(1, f.payback)

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div>
        <div className="text-[13px] text-muted">
          {greeting()}
          {name ? `, ${name}` : ''}
        </div>
        <h1 className="mt-1 text-[32px] leading-none sm:text-[36px]">Обзор</h1>
      </div>

      {/* главное: деньги на руках и окупаемость */}
      <Card className="overflow-hidden border-0 bg-[#141414] text-white">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#bdb5a6]">Деньги на руках</div>
            <div className={cn('mt-1 font-serif text-[38px] font-semibold leading-none tabular-nums sm:text-[44px]', f.cashOnHand >= 0 ? 'text-[#8fdcae]' : 'text-[#ff9c8a]')}>
              {fmtKzt(f.cashOnHand)}
            </div>
            <div className="mt-1.5 text-[12px] text-[#9d978b]">выручка {fmtKzt(f.revenue)} − вложено {fmtKzt(f.invested)}</div>
          </div>
          <div className="sm:text-right">
            <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#bdb5a6]">Окупаемость</div>
            <div className="font-serif text-[30px] font-semibold leading-none text-gold">{fmtPct(f.payback)}</div>
          </div>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10">
          <div className={cn('h-full rounded-full transition-all', progress >= 1 ? 'bg-[#4fbf7f]' : 'bg-gold')} style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="mt-3 grid gap-1.5 text-[13px] text-[#bdb5a6] sm:grid-cols-2 sm:gap-4">
          {[
            { label: 'целевой', b: beT },
            { label: 'минимальной', b: beM }
          ].map(({ label, b }) => (
            <div key={label}>
              Безубыточность при {label} {fmtKzt(b.price)}:{' '}
              {b.remainingUnits === 0 ? <b className="text-[#8fdcae]">уже достигнута</b> : <b className="text-white">ещё {b.remainingUnits} шт</b>}
              {!b.reachable && <span className="text-[#ff9c8a]"> — не хватает остатка</span>}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
        <Kpi label="Выручка" value={fmtKzt(f.revenue)} sub={`${f.paidQty} шт · средняя ${fmtKzt(f.avgPrice)}`} />
        <Kpi
          label="Чистая прибыль"
          value={fmtKzt(f.netProfit)}
          tone={f.netProfit > 0 ? 'pos' : f.netProfit < 0 ? 'neg' : null}
          sub={`себестоимость ${fmtKzt(f.cogs)}`}
        />
        <Kpi label="Вложено" value={fmtKzt(f.invested)} sub={`закупки ${fmtKzt(f.purchaseCost)} · расходы ${fmtKzt(f.opex + f.ourDelivery)}`} />
        <Kpi label="Остаток" value={`${f.freeQty} шт`} sub={`из ${f.purchasedQty} · в брони ${f.reservedQty} (${fmtKzt(f.reservedRevenue)})`} />
      </div>

      <div>
        <h2 className="mb-3 text-[24px] leading-tight">Если продать остаток {f.freeQty} шт…</h2>
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3.5 sm:overflow-visible sm:px-0">
          {sc.map((s) => (
            <Card key={s.key} className={cn('w-[78%] shrink-0 snap-start sm:w-auto', s.key === 'target' && 'border-gold/60')}>
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted">{s.label}</div>
              <div className="mt-1 text-[13px] text-muted">{fmtKzt(s.price)} за шт</div>
              <div className={cn('mt-2 font-serif text-[28px] font-semibold tabular-nums', s.profit >= 0 ? 'text-pos' : 'text-neg')}>{fmtKzt(s.profit)}</div>
              <div className="mt-1 grid grid-cols-3 gap-2 text-[12px] text-muted">
                <div>
                  Выручка
                  <div className="text-ink">{fmtKzt(s.revenue)}</div>
                </div>
                <div>
                  ROI
                  <div className="text-ink">{fmtPct(s.roi)}</div>
                </div>
                <div>
                  Маржа
                  <div className="text-ink">{fmtPct(s.margin)}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-3.5">
        <Card>
          <CardTitle>По каналам</CardTitle>
          {channels.length ? (
            <>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channels} margin={{ left: -10, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="#e6e1d6" />
                    <XAxis dataKey="channel" tick={axis} axisLine={false} tickLine={false} interval={0} />
                    <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={short} />
                    <Tooltip formatter={(v) => [fmtKzt(Number(v)), 'Выручка']} cursor={{ fill: '#efebe2' }} contentStyle={tooltipStyle} />
                    <Bar dataKey="revenue" fill="#b08d57" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <TableWrap>
                <table className="tbl mt-2">
                  <thead>
                    <tr>
                      <th>Канал</th>
                      <th className="num">Продаж</th>
                      <th className="num">Шт</th>
                      <th className="num">Выручка</th>
                      <th className="num">Доля</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channels.map((c) => (
                      <tr key={c.channel}>
                        <td>{c.channel}</td>
                        <td className="num">{c.count}</td>
                        <td className="num">{c.qty}</td>
                        <td className="num">
                          <Money value={c.revenue} />
                        </td>
                        <td className="num text-muted">{fmtPct(f.revenue ? c.revenue / f.revenue : 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </>
          ) : (
            <Empty>Оплаченных продаж пока нет</Empty>
          )}
        </Card>

        <Card>
          <CardTitle>Остаток по цветам</CardTitle>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stock} margin={{ left: -24, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke="#e6e1d6" />
                <XAxis dataKey="color" tick={axis} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  formatter={(v, n) => [`${v} шт`, n === 'available' ? 'Остаток' : n === 'paid' ? 'Продано' : 'Бронь']}
                  cursor={{ fill: '#efebe2' }}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="available" stackId="a" maxBarSize={42}>
                  {stock.map((s) => (
                    <Cell key={s.color} fill={COLOR_SWATCH[s.color] ?? '#9a968e'} />
                  ))}
                </Bar>
                <Bar dataKey="reserved" stackId="a" fill="#d8c8ab" fillOpacity={0.5} maxBarSize={42} />
                <Bar dataKey="paid" stackId="a" fill="#e6e1d6" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <TableWrap>
            <table className="tbl mt-2">
              <thead>
                <tr>
                  <th>Цвет</th>
                  <th className="num">Закуп.</th>
                  <th className="num">Продано</th>
                  <th className="num">Бронь</th>
                  <th className="num">Остаток</th>
                  <th className="num">Себест.</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((s) => (
                  <tr key={s.color}>
                    <td className="whitespace-nowrap">
                      <ColorName color={s.color} />
                    </td>
                    <td className="num">{s.purchased}</td>
                    <td className="num">{s.paid}</td>
                    <td className="num">{s.reserved}</td>
                    <td className={cn('num font-semibold', s.available < 0 && 'text-neg')}>{s.available}</td>
                    <td className="num text-muted">
                      <Money value={unit[s.color]?.unit ?? 0} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      </div>
    </div>
  )
}
