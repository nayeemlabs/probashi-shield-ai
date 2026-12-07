import { useState } from 'react'

export interface BarDatum {
  id: string
  label: string
  value: number
  secondaryValue?: number
  color?: string
  secondaryColor?: string
  detail?: string
}

export function InteractiveBarChart({
  title,
  subtitle,
  data,
  unit = '',
  primaryLabel = 'Primary',
  secondaryLabel = 'Secondary',
  headingAs = 'h3',
  onSelect,
  selectedId,
}: {
  title: string
  subtitle?: string
  data: BarDatum[]
  unit?: string
  primaryLabel?: string
  secondaryLabel?: string
  headingAs?: 'h2' | 'h3'
  onSelect?: (item: BarDatum) => void
  selectedId?: string
}) {
  const Heading = headingAs
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const activeItem = data.find((d) => d.id === (hoveredId ?? selectedId)) ?? data[0] ?? null
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.value, d.secondaryValue ?? 0]))
  const hasSecondary = data.some((d) => typeof d.secondaryValue === 'number')

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Heading className="text-sm font-bold text-ink">{title}</Heading>
          {subtitle && <p className="text-[11px] text-ink/60">{subtitle}</p>}
        </div>
        {activeItem && (
          <div className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-1.5 text-right text-[11px]">
            <div className="font-bold text-ink">{activeItem.label}</div>
            <div className="font-latin font-extrabold text-brand">
              {primaryLabel}: {activeItem.value.toLocaleString('en-US')}{unit ? ` ${unit}` : ''}
              {typeof activeItem.secondaryValue === 'number' && (
                <span className="ml-2 text-safe">
                  | {secondaryLabel}: {activeItem.secondaryValue.toLocaleString('en-US')}{unit ? ` ${unit}` : ''}
                </span>
              )}
            </div>
            {activeItem.detail && <div className="text-[10px] text-ink/60">{activeItem.detail}</div>}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="py-10 text-center text-xs text-ink/50">No chart data available yet.</div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {data.map((item) => {
            const pct = Math.max(3, Math.round((item.value / maxVal) * 100))
            const secPct =
              typeof item.secondaryValue === 'number' ? Math.max(2, Math.round((item.secondaryValue / maxVal) * 100)) : null
            const active = (hoveredId ?? selectedId) === item.id
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(item.id)}
                onClick={() => onSelect?.(item)}
                className={`block w-full rounded-xl border p-2.5 text-left transition ${
                  active ? 'border-brand/40 bg-brand/5' : 'border-transparent hover:bg-[var(--color-surface-2)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-ink">{item.label}</span>
                  <span className="font-latin shrink-0 font-bold text-ink/80">
                    {item.value.toLocaleString('en-US')}{unit ? ` ${unit}` : ''}
                    {typeof item.secondaryValue === 'number' && (
                      <span className="ml-1.5 text-safe">/ {item.secondaryValue.toLocaleString('en-US')}</span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: item.color ?? '#0B3D91' }}
                  />
                </div>
                {secPct !== null && (
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${secPct}%`, backgroundColor: item.secondaryColor ?? '#059669' }}
                    />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {hasSecondary && (
        <div className="mt-3 flex flex-wrap gap-4 border-t border-line pt-2.5 text-[11px] font-semibold text-ink/70">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0B3D91]" />
            {primaryLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  )
}

export interface DonutSegment {
  id: string
  label: string
  value: number
  color: string
}

export function InteractiveDonutChart({
  title,
  centerLabel,
  segments,
  activeId,
  onSelect,
}: {
  title: string
  centerLabel: string
  segments: DonutSegment[]
  activeId?: string
  onSelect?: (id: string) => void
}) {
  const [hovered, setHovered] = useState<string | null>(null)
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
  const focused = segments.find((s) => s.id === (hovered ?? activeId)) ?? null
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const arcs = segments.reduce<Array<{ seg: DonutSegment; len: number; offset: number }>>((acc, seg) => {
    const prevEnd = acc.length > 0 ? Math.abs(acc[acc.length - 1].offset) + acc[acc.length - 1].len : 0
    const len = total > 0 ? (Math.max(0, seg.value) / total) * circumference : 0
    acc.push({ seg, len, offset: -prevEnd })
    return acc
  }, [])

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="currentColor" strokeWidth="16" className="text-ink/10" />
            {total > 0 &&
              arcs.map(({ seg, len, offset }) => {
                const isActive = (hovered ?? activeId) === seg.id
                return (
                  <circle
                    key={seg.id}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? 20 : 16}
                    strokeDasharray={`${len} ${circumference}`}
                    strokeDashoffset={offset}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHovered(seg.id)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelect?.(seg.id)}
                  />
                )
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="font-latin text-2xl font-extrabold text-ink">{focused ? focused.value : total}</div>
            <div className="max-w-[82px] truncate text-[10px] font-bold text-ink/60">
              {focused ? focused.label : centerLabel}
            </div>
          </div>
        </div>

        <div className="w-full space-y-1.5">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0
            const isActive = (hovered ?? activeId) === seg.id
            return (
              <button
                key={seg.id}
                type="button"
                onMouseEnter={() => setHovered(seg.id)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelect?.(seg.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                  isActive ? 'border-brand/40 bg-brand/5' : 'border-line bg-[var(--color-surface-2)] hover:border-brand/30'
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-ink">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                  {seg.label}
                </span>
                <span className="font-latin font-bold text-ink/80">
                  {seg.value} <span className="text-ink/50">({pct}%)</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export interface TrendPoint {
  label: string
  value: number
  note?: string
}

export function InteractiveTrendChart({
  title,
  points,
  max = 100,
  unit = '',
  color = '#0B3D91',
}: {
  title: string
  points: TrendPoint[]
  max?: number
  unit?: string
  color?: string
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const w = 440
  const h = 140
  const padX = 24
  const padY = 18
  const safeMax = Math.max(1, max, ...points.map((p) => p.value))

  const coords = points.map((p, idx) => {
    const x = points.length <= 1 ? w / 2 : padX + (idx / (points.length - 1)) * (w - padX * 2)
    const y = h - padY - (Math.max(0, p.value) / safeMax) * (h - padY * 2)
    return { ...p, x, y, idx }
  })

  const activePoint = coords[activeIdx ?? coords.length - 1] ?? null
  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ')
  const area = coords.length > 0 ? `${coords[0].x},${h - padY} ${polyline} ${coords[coords.length - 1].x},${h - padY}` : ''

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">{title}</h3>
        {activePoint && (
          <div className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-1 text-[11px]">
            <span className="font-semibold text-ink/70">{activePoint.label}: </span>
            <span className="font-latin font-extrabold" style={{ color }}>
              {activePoint.value}{unit}
            </span>
            {activePoint.note && <span className="ml-1.5 text-ink/55">({activePoint.note})</span>}
          </div>
        )}
      </div>

      {coords.length === 0 ? (
        <div className="py-10 text-center text-xs text-ink/50">No trend points recorded yet.</div>
      ) : (
        <div className="mt-3">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full overflow-visible">
            <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="currentColor" className="text-line" strokeWidth="1" />
            <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke="currentColor" strokeDasharray="3 3" className="text-line" strokeWidth="1" />
            {coords.length > 1 && <polygon points={area} fill={color} fillOpacity="0.12" />}
            {coords.length > 1 && <polyline points={polyline} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            {coords.map((c) => {
              const isAct = (activeIdx ?? coords.length - 1) === c.idx
              return (
                <g key={`${c.label}-${c.idx}`} className="cursor-pointer" onMouseEnter={() => setActiveIdx(c.idx)} onClick={() => setActiveIdx(c.idx)}>
                  <circle cx={c.x} cy={c.y} r="12" fill="transparent" />
                  <circle cx={c.x} cy={c.y} r={isAct ? 6 : 4} fill={isAct ? '#FFFFFF' : color} stroke={color} strokeWidth="2.5" />
                </g>
              )
            })}
          </svg>
          <div className="mt-1 flex justify-between px-2 font-latin text-[10px] text-ink/55">
            {coords.map((c) => (
              <button key={`${c.label}-lbl-${c.idx}`} type="button" onClick={() => setActiveIdx(c.idx)} className="truncate hover:text-brand">
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
