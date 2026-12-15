import { useState } from 'react'
import { usePrefs } from '../lib/prefs'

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
  const { bi, fmtNum } = usePrefs()
  const Heading = headingAs
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const activeItem = data.find((d) => d.id === (hoveredId ?? selectedId)) ?? data[0] ?? null
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.value, d.secondaryValue ?? 0]))
  const hasSecondary = data.some((d) => typeof d.secondaryValue === 'number')

  return (
    <div className="border border-rule bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Heading className="text-base font-medium text-ink">{title}</Heading>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {activeItem && (
          <div className="border border-rule bg-paper-2 px-3 py-1.5 text-right text-xs">
            <div className="font-medium text-ink">{activeItem.label}</div>
            <div className="font-mono-fig font-medium text-accent">
              {primaryLabel}: {fmtNum(activeItem.value)}{unit ? ` ${unit}` : ''}
              {typeof activeItem.secondaryValue === 'number' && (
                <span className="ml-2 text-safe">
                  | {secondaryLabel}: {fmtNum(activeItem.secondaryValue)}{unit ? ` ${unit}` : ''}
                </span>
              )}
            </div>
            {activeItem.detail && <div className="text-xs text-muted">{activeItem.detail}</div>}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted">
          {bi('এখনও কোনো চার্টের তথ্য পাওয়া যায়নি।', 'No chart data available yet.')}
        </div>
      ) : (
        <div className="mt-4 space-y-2">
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
                className={`block min-h-[44px] w-full cursor-pointer border p-2.5 text-left transition-colors ${
                  active ? 'border-ink bg-paper-2' : 'border-transparent hover:border-rule hover:bg-paper-2'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-ink">{item.label}</span>
                  <span className="font-mono-fig shrink-0 font-medium text-ink-2">
                    {fmtNum(item.value)}{unit ? ` ${unit}` : ''}
                    {typeof item.secondaryValue === 'number' && (
                      <span className="ml-1.5 text-safe">/ {fmtNum(item.secondaryValue)}</span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden bg-paper-3">
                  <div
                    className="h-full transition-opacity"
                    style={{ width: `${pct}%`, backgroundColor: item.color ?? 'var(--color-accent)' }}
                  />
                </div>
                {secPct !== null && (
                  <div className="mt-1 h-2 overflow-hidden bg-paper-3">
                    <div
                      className="h-full transition-opacity"
                      style={{ width: `${secPct}%`, backgroundColor: item.secondaryColor ?? 'var(--color-success)' }}
                    />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {hasSecondary && (
        <div className="mt-4 flex flex-wrap gap-4 border-t border-rule pt-3 text-xs font-medium text-ink-2">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-accent" />
            {primaryLabel}
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 bg-safe" />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  )
}

export interface DualAreaPoint {
  label: string
  primary: number
  secondary: number
  note?: string
}

export function InteractiveDualAreaChart({
  title,
  subtitle,
  points,
  primaryLabel = 'Series A',
  secondaryLabel = 'Series B',
  unit = '',
  primaryColor = 'var(--color-accent)',
  secondaryColor = 'var(--color-success)',
}: {
  title: string
  subtitle?: string
  points: DualAreaPoint[]
  primaryLabel?: string
  secondaryLabel?: string
  unit?: string
  primaryColor?: string
  secondaryColor?: string
}) {
  const { bi, fmtNum } = usePrefs()
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const w = 540
  const h = 155
  const padX = 24
  const padY = 18
  const maxV = Math.max(1, ...points.flatMap((p) => [p.primary, p.secondary]))

  const toCoords = (vals: number[]) =>
    vals.map((v, idx) => {
      const x = points.length <= 1 ? w / 2 : padX + (idx / (points.length - 1)) * (w - padX * 2)
      const y = h - padY - (v / maxV) * (h - padY * 2)
      return { x, y, v, idx }
    })

  const pCoords = toCoords(points.map((p) => p.primary))
  const sCoords = toCoords(points.map((p) => p.secondary))
  const active = points[activeIdx ?? points.length - 1] ?? null

  const poly = (cs: typeof pCoords) => cs.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const area = (cs: typeof pCoords) =>
    cs.length > 1
      ? `${cs[0].x.toFixed(1)},${h - padY} ${poly(cs)} ${cs[cs.length - 1].x.toFixed(1)},${h - padY}`
      : ''

  return (
    <div className="border border-rule bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {active && (
          <div className="border border-rule bg-paper-2 px-3 py-1.5 text-right text-xs">
            <div className="font-medium text-ink">{active.label}</div>
            <div className="font-mono-fig font-medium">
              <span style={{ color: primaryColor }}>{primaryLabel}: {fmtNum(active.primary)}{unit}</span>
              <span className="mx-1.5 text-muted">|</span>
              <span style={{ color: secondaryColor }}>{secondaryLabel}: {fmtNum(active.secondary)}{unit}</span>
            </div>
            {active.note && <div className="text-xs text-muted">{active.note}</div>}
          </div>
        )}
      </div>

      {points.length > 1 && (
        <div className="mt-4">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            role="img"
            aria-label={title}
            className="h-40 w-full overflow-visible"
          >
            <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="var(--color-rule)" strokeWidth="1" />
            <line x1={padX} y1={h / 2} x2={w - padX} y2={h / 2} stroke="var(--color-rule)" strokeDasharray="3 3" strokeWidth="1" />
            <polygon points={area(pCoords)} fill={primaryColor} fillOpacity="0.11" />
            <polygon points={area(sCoords)} fill={secondaryColor} fillOpacity="0.10" />
            <polyline points={poly(pCoords)} fill="none" stroke={primaryColor} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={poly(sCoords)} fill="none" stroke={secondaryColor} strokeWidth="2.5" strokeDasharray="5 3" strokeLinecap="round" strokeLinejoin="round" />
            {pCoords.map((c, idx) => {
              const sc = sCoords[idx]
              const isAct = (activeIdx ?? points.length - 1) === idx
              return (
                <g key={points[idx].label} className="cursor-pointer" onMouseEnter={() => setActiveIdx(idx)} onClick={() => setActiveIdx(idx)}>
                  {isAct && <line x1={c.x} y1={padY} x2={c.x} y2={h - padY} stroke={primaryColor} strokeOpacity="0.25" strokeDasharray="2 2" />}
                  <circle cx={c.x} cy={c.y} r="13" fill="transparent" />
                  <circle cx={c.x} cy={c.y} r={isAct ? 5.5 : 3.5} fill={isAct ? 'var(--color-paper)' : primaryColor} stroke={primaryColor} strokeWidth="2.5" />
                  <circle cx={sc.x} cy={sc.y} r={isAct ? 5 : 3} fill={isAct ? 'var(--color-paper)' : secondaryColor} stroke={secondaryColor} strokeWidth="2" />
                </g>
              )
            })}
          </svg>
          <div className="mt-2 flex flex-wrap justify-between gap-2 px-1 font-mono-fig text-xs text-muted">
            {points.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`min-h-[36px] cursor-pointer truncate px-1 font-medium transition-colors hover:text-accent ${activeIdx === idx ? 'text-accent underline' : ''}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <details className="mt-4 border-t border-rule pt-3 text-xs">
            <summary className="cursor-pointer font-medium text-ink-2">
              {bi('তথ্য সারণি দেখুন', 'View data table')}
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-rule text-muted">
                    <th className="py-1.5 pr-3 font-medium">{bi('সময় / ধাপ', 'Point')}</th>
                    <th className="py-1.5 pr-3 font-medium">{primaryLabel}</th>
                    <th className="py-1.5 font-medium">{secondaryLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {points.map((pt) => (
                    <tr key={pt.label}>
                      <td className="py-1.5 pr-3 text-ink">{pt.label}</td>
                      <td className="font-mono-fig py-1.5 pr-3 text-ink-2">{fmtNum(pt.primary)}{unit}</td>
                      <td className="font-mono-fig py-1.5 text-ink-2">{fmtNum(pt.secondary)}{unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

export interface RadarAxis {
  id: string
  label: string
  value: number
  detail?: string
}

export function InteractiveRadarChart({
  title,
  subtitle,
  axes,
  color = 'var(--color-accent)',
}: {
  title: string
  subtitle?: string
  axes: RadarAxis[]
  color?: string
}) {
  const { bi, digits } = usePrefs()
  const [activeId, setActiveId] = useState<string | null>(axes[0]?.id ?? null)
  const size = 240
  const cx = size / 2
  const cy = size / 2
  const radius = 78
  const activeAxis = axes.find((a) => a.id === activeId) ?? axes[0] ?? null

  const pt = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 * idx) / Math.max(3, axes.length) - Math.PI / 2
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    }
  }

  const polygonPoints = axes
    .map((a, idx) => {
      const p = pt(idx, Math.max(0.08, Math.min(1, a.value / 100)))
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="border border-rule bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {activeAxis && (
          <div className="border border-rule bg-paper-2 px-3 py-1.5 text-right text-xs">
            <div className="font-medium text-ink">{activeAxis.label}</div>
            <div className="font-mono-fig font-medium" style={{ color }}>
              {digits(activeAxis.value)}/{digits(100)}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
        <svg
          viewBox={`-26 -10 ${size + 52} ${size + 20}`}
          role="img"
          aria-label={title}
          className="h-56 w-56 shrink-0 overflow-visible"
        >
          {[0.33, 0.66, 1].map((r) => (
            <polygon
              key={r}
              points={axes.map((_, i) => {
                const p = pt(i, r)
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
              }).join(' ')}
              fill="none"
              stroke="var(--color-rule)"
              strokeWidth="1"
            />
          ))}
          {axes.map((a, idx) => {
            const outer = pt(idx, 1)
            const lbl = pt(idx, 1.24)
            return (
              <g key={a.id} className="cursor-pointer" onMouseEnter={() => setActiveId(a.id)} onClick={() => setActiveId(a.id)}>
                <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="var(--color-rule)" strokeWidth="1" />
                <text
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={activeId === a.id ? color : 'var(--color-ink)'}
                >
                  {a.label}
                </text>
              </g>
            )
          })}
          <polygon points={polygonPoints} fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2.5" />
          {axes.map((a, idx) => {
            const p = pt(idx, Math.max(0.08, Math.min(1, a.value / 100)))
            const isAct = activeId === a.id
            return (
              <circle
                key={`${a.id}-dot`}
                cx={p.x}
                cy={p.y}
                r={isAct ? 5.5 : 3.5}
                fill={isAct ? 'var(--color-paper)' : color}
                stroke={color}
                strokeWidth="2"
                className="cursor-pointer"
                onMouseEnter={() => setActiveId(a.id)}
                onClick={() => setActiveId(a.id)}
              />
            )
          })}
        </svg>

        <div className="w-full flex-1 space-y-2">
          {axes.map((a) => (
            <button
              key={a.id}
              type="button"
              onMouseEnter={() => setActiveId(a.id)}
              onClick={() => setActiveId(a.id)}
              className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-left text-xs transition-colors ${
                activeId === a.id ? 'border-ink bg-paper-2' : 'border-rule bg-paper hover:bg-paper-2'
              }`}
            >
              <div className="min-w-0">
                <div className="font-medium text-ink">{a.label}</div>
                {a.detail && <div className="text-xs text-muted">{a.detail}</div>}
              </div>
              <span className="font-mono-fig shrink-0 font-medium" style={{ color }}>{digits(a.value)}%</span>
            </button>
          ))}
        </div>
      </div>

      <details className="mt-4 border-t border-rule pt-3 text-xs">
        <summary className="cursor-pointer font-medium text-ink-2">
          {bi('তথ্য সারণি দেখুন', 'View data table')}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-muted">
                <th className="py-1.5 pr-3 font-medium">{bi('মানদণ্ড', 'Metric')}</th>
                <th className="py-1.5 font-medium">{bi('স্কোর', 'Score')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {axes.map((a) => (
                <tr key={a.id}>
                  <td className="py-1.5 pr-3 text-ink">{a.label}</td>
                  <td className="font-mono-fig py-1.5 text-ink-2">{digits(a.value)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export interface HeatmapCell {
  row: string
  col: string
  value: number
  note?: string
}

export function InteractiveHeatmapMatrix({
  title,
  subtitle,
  rows,
  cols,
  cells,
  unit = '',
}: {
  title: string
  subtitle?: string
  rows: string[]
  cols: string[]
  cells: HeatmapCell[]
  unit?: string
}) {
  const { bi, fmtNum } = usePrefs()
  const [selected, setSelected] = useState<HeatmapCell | null>(cells[0] ?? null)
  const maxVal = Math.max(1, ...cells.map((c) => c.value))

  return (
    <div className="border border-rule bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {selected && (
          <div className="border border-rule bg-paper-2 px-3 py-1.5 text-right text-xs">
            <div className="font-medium text-ink">{selected.row}, {selected.col}</div>
            <div className="font-mono-fig font-medium text-accent">{fmtNum(selected.value)}{unit}</div>
            {selected.note && <div className="text-xs text-muted">{selected.note}</div>}
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[460px] border-separate border-spacing-1.5 text-xs">
          <thead>
            <tr>
              <th className="text-left text-xs font-medium text-muted">
                {bi('করিডোর / মানদণ্ড', 'Corridor / Metric')}
              </th>
              {cols.map((c) => (
                <th key={c} className="text-xs font-medium text-ink-2">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r}>
                <td className="font-medium text-ink">{r}</td>
                {cols.map((c) => {
                  const cell = cells.find((item) => item.row === r && item.col === c) ?? { row: r, col: c, value: 0 }
                  const intensity = cell.value / maxVal
                  const tone =
                    intensity >= 0.72
                      ? 'border-danger text-danger bg-paper-2'
                      : intensity >= 0.42
                        ? 'border-warn text-warn bg-paper-2'
                        : 'border-safe text-safe bg-paper-2'
                  const isSel = selected?.row === r && selected?.col === c
                  return (
                    <td key={`${r}-${c}`}>
                      <button
                        type="button"
                        onMouseEnter={() => setSelected(cell)}
                        onClick={() => setSelected(cell)}
                        className={`min-h-[44px] w-full cursor-pointer border py-2 font-mono-fig text-xs font-medium transition-colors ${tone} ${
                          isSel ? 'outline-2 outline-focus' : 'hover:border-ink'
                        }`}
                      >
                        {fmtNum(cell.value)}{unit}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const { bi, digits, fmtNum } = usePrefs()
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
    <div className="border border-rule bg-paper p-5">
      <h3 className="text-base font-medium text-ink">{title}</h3>
      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg
            viewBox="0 0 140 140"
            role="img"
            aria-label={title}
            className="h-full w-full -rotate-90"
          >
            <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-rule)" strokeWidth="16" />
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
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHovered(seg.id)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelect?.(seg.id)}
                  />
                )
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="font-mono-fig text-2xl font-medium text-ink">{fmtNum(focused ? focused.value : total)}</div>
            <div className="max-w-[82px] truncate text-xs font-medium text-muted">
              {focused ? focused.label : centerLabel}
            </div>
          </div>
        </div>

        <div className="w-full space-y-2">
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
                className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 border px-3 py-2 text-xs transition-colors ${
                  isActive ? 'border-ink bg-paper-2' : 'border-rule bg-paper hover:bg-paper-2'
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-ink">
                  <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0" style={{ backgroundColor: seg.color }} />
                  {seg.label}
                </span>
                <span className="font-mono-fig font-medium text-ink-2">
                  {fmtNum(seg.value)} <span className="text-muted">({digits(pct)}%)</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <details className="mt-4 border-t border-rule pt-3 text-xs">
        <summary className="cursor-pointer font-medium text-ink-2">
          {bi('তথ্য সারণি দেখুন', 'View data table')}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-muted">
                <th className="py-1.5 pr-3 font-medium">{bi('বিভাগ', 'Category')}</th>
                <th className="py-1.5 pr-3 font-medium">{bi('সংখ্যা', 'Count')}</th>
                <th className="py-1.5 font-medium">{bi('হার', 'Share')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {segments.map((seg) => {
                const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0
                return (
                  <tr key={seg.id}>
                    <td className="py-1.5 pr-3 text-ink">{seg.label}</td>
                    <td className="font-mono-fig py-1.5 pr-3 text-ink-2">{fmtNum(seg.value)}</td>
                    <td className="font-mono-fig py-1.5 text-ink-2">{digits(pct)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </details>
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
  color = 'var(--color-accent)',
}: {
  title: string
  points: TrendPoint[]
  max?: number
  unit?: string
  color?: string
}) {
  const { bi, fmtNum } = usePrefs()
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
    <div className="border border-rule bg-paper p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium text-ink">{title}</h3>
        {activePoint && (
          <div className="border border-rule bg-paper-2 px-3 py-1 text-xs">
            <span className="font-medium text-ink-2">{activePoint.label}: </span>
            <span className="font-mono-fig font-medium" style={{ color }}>
              {fmtNum(activePoint.value)}{unit}
            </span>
            {activePoint.note && <span className="ml-1.5 text-muted">({activePoint.note})</span>}
          </div>
        )}
      </div>

      {coords.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted">
          {bi('এখনও কোনো ট্রেন্ড তথ্য পাওয়া যায়নি।', 'No trend points recorded yet.')}
        </div>
      ) : (
        <div className="mt-4">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            role="img"
            aria-label={title}
            className="h-36 w-full overflow-visible"
          >
            <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="var(--color-rule)" strokeWidth="1" />
            <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke="var(--color-rule)" strokeDasharray="3 3" strokeWidth="1" />
            {coords.length > 1 && <polygon points={area} fill={color} fillOpacity="0.12" />}
            {coords.length > 1 && <polyline points={polyline} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            {coords.map((c) => {
              const isAct = (activeIdx ?? coords.length - 1) === c.idx
              return (
                <g key={`${c.label}-${c.idx}`} className="cursor-pointer" onMouseEnter={() => setActiveIdx(c.idx)} onClick={() => setActiveIdx(c.idx)}>
                  <circle cx={c.x} cy={c.y} r="12" fill="transparent" />
                  <circle cx={c.x} cy={c.y} r={isAct ? 6 : 4} fill={isAct ? 'var(--color-paper)' : color} stroke={color} strokeWidth="2.5" />
                </g>
              )
            })}
          </svg>
          <div className="mt-2 flex flex-wrap justify-between gap-2 px-1 font-mono-fig text-xs text-muted">
            {coords.map((c) => (
              <button
                key={`${c.label}-lbl-${c.idx}`}
                type="button"
                onClick={() => setActiveIdx(c.idx)}
                className="min-h-[36px] cursor-pointer truncate px-1 hover:text-accent"
              >
                {c.label}
              </button>
            ))}
          </div>

          <details className="mt-4 border-t border-rule pt-3 text-xs">
            <summary className="cursor-pointer font-medium text-ink-2">
              {bi('তথ্য সারণি দেখুন', 'View data table')}
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-rule text-muted">
                    <th className="py-1.5 pr-3 font-medium">{bi('ধাপ', 'Label')}</th>
                    <th className="py-1.5 font-medium">{bi('মান', 'Value')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {points.map((pt) => (
                    <tr key={pt.label}>
                      <td className="py-1.5 pr-3 text-ink">{pt.label}</td>
                      <td className="font-mono-fig py-1.5 text-ink-2">{fmtNum(pt.value)}{unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  )
}
