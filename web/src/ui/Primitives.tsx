import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'

export function RiskMeter({
  score,
  size = 'md',
}: {
  score: number
  size?: 'sm' | 'md'
}) {
  const { bi } = usePrefs()
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const isHigh = clamped >= 65
  const isWarn = clamped >= 30 && clamped < 65
  const strokeColor = isHigh ? '#C62828' : isWarn ? '#B45F06' : '#0E8F5B'
  const statusLabel = isHigh
    ? bi('বিপজ্জনক (HIGH RISK)', 'HIGH RISK')
    : isWarn
      ? bi('সাবধান (CAUTION)', 'CAUTION')
      : bi('নিরাপদ (LOW RISK)', 'LOW RISK')
  const radius = 52
  const arcLen = Math.PI * radius
  const dashOffset = arcLen - (clamped / 100) * arcLen

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 132 78"
        className={size === 'sm' ? 'h-20 w-32' : 'h-24 w-40'}
        role="img"
        aria-label={`Risk score ${clamped} out of 100`}
      >
        <path
          d="M 14 66 A 52 52 0 0 1 118 66"
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          className="text-ink/10"
        />
        <path
          d="M 14 66 A 52 52 0 0 1 118 66"
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 450ms ease' }}
        />
        <text
          x="66"
          y="58"
          textAnchor="middle"
          className="fill-current font-latin text-[22px] font-extrabold text-ink"
        >
          {clamped}
        </text>
        <text
          x="66"
          y="72"
          textAnchor="middle"
          className="fill-current font-latin text-[9px] font-bold text-ink/55"
        >
          / 100
        </text>
      </svg>
      <span
        className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
          isHigh
            ? 'bg-danger/15 text-danger'
            : isWarn
              ? 'bg-warn/15 text-warn'
              : 'bg-safe/15 text-safe'
        }`}
      >
        <span>{statusLabel}</span>
      </span>
    </div>
  )
}

export function VerdictBanner({
  score,
  headline,
  reason,
}: {
  score: number
  headline: string
  reason: string
}) {
  const { bi } = usePrefs()
  const isHigh = score >= 65
  const isWarn = score >= 30 && score < 65

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border-2 p-5 sm:p-6 ${
        isHigh
          ? 'border-danger/35 bg-danger/8'
          : isWarn
            ? 'border-warn/35 bg-warn/8'
            : 'border-safe/35 bg-safe/8'
      }`}
    >
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 text-center sm:text-left">
          <div className="font-latin text-xs font-extrabold uppercase tracking-wider text-ink/60">
            {bi('AI + আইনি চূড়ান্ত রায়', 'AI & LEGAL VERDICT')}
          </div>
          <h2
            className={`mt-1 text-xl font-extrabold sm:text-2xl ${
              isHigh ? 'text-danger' : isWarn ? 'text-warn' : 'text-safe'
            }`}
          >
            {headline}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink/85">{reason}</p>
          <p className="mt-2 text-xs text-ink/60">
            {bi('এটি তথ্যমূলক সহায়তা, আইনজীবীর বিকল্প নয়। জরুরি হলে ১৬১৩৫-এ কল করুন।', 'Informational audit support, not legal counsel. For emergencies call 16135.')}
          </p>
        </div>
        <div className="shrink-0">
          <RiskMeter score={score} />
        </div>
      </div>
    </div>
  )
}

export function Stepper({
  steps,
  activeStep,
  onStepClick,
}: {
  steps: Array<{ n: number; title: string }>
  activeStep: number
  onStepClick?: (stepNum: number) => void
}) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Progress steps">
      {steps.map((s) => {
        const done = activeStep > s.n
        const active = activeStep === s.n
        const clickable = Boolean(onStepClick)
        return (
          <li key={s.n}>
            <button
              type="button"
              disabled={!clickable}
              onClick={() => onStepClick?.(s.n)}
              className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-brand bg-brand/10 text-brand shadow-xs'
                  : done
                    ? 'border-safe/35 bg-safe/10 text-safe'
                    : 'border-line bg-white text-ink/65'
              } ${clickable ? 'cursor-pointer hover:border-brand/50' : 'cursor-default'}`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-latin text-xs font-extrabold ${
                  active
                    ? 'bg-brand text-white'
                    : done
                      ? 'bg-safe text-white'
                      : 'bg-[var(--color-surface-2)] text-ink/70'
                }`}
              >
                {done ? 'OK' : s.n}
              </span>
              <span className="line-clamp-2 text-xs font-bold leading-snug sm:text-sm">
                {s.title}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function HelpFab() {
  const { bi } = usePrefs()
  const [open, setOpen] = useState(false)

  return (
    <div className="no-print fixed right-3 bottom-20 z-30 md:right-5 md:bottom-5">
      {open && (
        <div
          role="dialog"
          aria-label={bi('জরুরি সাহায্য ও হেল্পলাইন', 'Help & Emergency Hotlines')}
          className="mb-3 w-72 rounded-2xl border border-line bg-white p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <div className="text-sm font-bold text-brand">
              {bi('তাৎক্ষণিক সাহায্য', 'Quick Help (24/7)')}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 items-center justify-center rounded-lg border border-line px-2.5 text-xs font-bold text-ink/70 hover:bg-[var(--color-surface-2)]"
              aria-label={bi('বন্ধ করুন', 'Close')}
            >
              {bi('বন্ধ', 'Close')}
            </button>
          </div>
          <div className="mt-3 space-y-2">
            <a
              href="tel:16135"
              className="flex min-h-[48px] items-center justify-between rounded-xl bg-safe px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-95"
            >
              <span>{bi('BMET প্রবাসী হেল্পলাইন', 'BMET Expatriate Helpline')}</span>
              <span className="font-latin text-sm font-extrabold">16135</span>
            </a>
            <a
              href="tel:19911"
              className="flex min-h-[48px] items-center justify-between rounded-xl border border-brand/30 bg-brand/8 px-3.5 py-2 text-xs font-bold text-brand transition hover:bg-brand/15"
            >
              <span>{bi('সৌদি শ্রম আদালত (MHRSD)', 'Saudi Labor Court')}</span>
              <span className="font-latin text-sm font-extrabold">19911</span>
            </a>
            <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-bold">
              <Link
                to="/laws"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-[var(--color-surface-2)] px-2 text-center text-ink/80 hover:border-brand/40"
              >
                {bi('আরবি কার্ড', 'Arabic Cards')}
              </Link>
              <Link
                to="/audit"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-[var(--color-surface-2)] px-2 text-center text-ink/80 hover:border-brand/40"
              >
                {bi('চুক্তি যাচাই', 'Audit Contract')}
              </Link>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={bi('সাহায্য ও ১৬১৩৫ হটলাইন', 'Help & 16135 Hotline')}
        className="flex min-h-[48px] items-center gap-2 rounded-full border border-brand/25 bg-white px-4 py-2.5 text-xs font-extrabold text-brand shadow-lg transition hover:border-brand hover:bg-brand hover:text-white"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0">
          <path strokeLinecap="round" strokeLinejoin="round" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
        <span>{bi('সাহায্য · ১৬১৩৫', 'Help · 16135')}</span>
      </button>
    </div>
  )
}
