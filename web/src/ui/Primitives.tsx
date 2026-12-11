import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'
import { askPublicChatbot, type PublicChatbotResult } from '../lib/api'
import { speakText } from '../lib/tts'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'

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

interface ChatBubble {
  role: 'user' | 'assistant'
  text: string
  links?: PublicChatbotResult['links']
  engine?: string
}

export function HelpFab() {
  const { bi, lang } = usePrefs()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState<'chat' | 'hotlines'>('chat')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      role: 'assistant',
      text: lang === 'en'
        ? 'Hello! Ask me about checking a foreign job contract, BMET agency fee limits, passport protection, or zero-fee direct jobs.'
        : 'স্বাগতম! চাকরির চুক্তি যাচাই, দালাল বা এজেন্সির ফি সীমা, পাসপোর্ট সুরক্ষা বা জিরো-ফি সরাসরি চাকরি নিয়ে যেকোনো প্রশ্ন করুন।',
      links: [
        { to: '/audit', labelBn: 'চুক্তি যাচাই', labelEn: 'Check Contract' },
        { to: '/jobs', labelBn: 'জিরো-ফি চাকরি', labelEn: 'Direct Jobs' },
      ],
    },
  ])

  async function sendChat(questionText: string) {
    const clean = questionText.trim()
    if (!clean || busy) return
    const nextHistory: ChatBubble[] = [...messages, { role: 'user', text: clean }]
    setMessages(nextHistory)
    setInput('')
    setBusy(true)
    try {
      const res = await askPublicChatbot({
        message: clean,
        lang,
        currentPath: pathname,
        history: nextHistory.slice(-4).map((m) => ({ role: m.role, text: m.text })),
      })
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, links: res.links, engine: res.engine }])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: bi(
            'এই মুহূর্তে সংযোগে সমস্যা হচ্ছে। জরুরি আইনি সহায়তার জন্য ১৬১৩৫ নম্বরে কল করুন বা আইন হাব দেখুন।',
            'Connection issue right now. Call BMET 16135 for urgent guidance or open the Laws Hub.',
          ),
          links: [{ to: '/laws', labelBn: 'আইন ও হটলাইন', labelEn: 'Laws & Help' }],
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault()
    void sendChat(input)
  }

  return (
    <div className="no-print fixed right-3 bottom-20 z-30 md:right-5 md:bottom-5">
      {open && (
        <div
          role="dialog"
          aria-label={bi('ProbashiShield AI চ্যাটবট ও হেল্পলাইন', 'ProbashiShield AI Chatbot & Hotlines')}
          className="mb-3 flex max-h-[75vh] w-[min(22rem,calc(100vw-1.5rem))] flex-col rounded-2xl border border-line bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <div className="text-sm font-extrabold text-brand">
                {bi('Probashi AI সহায়ক', 'Probashi AI Chatbot')}
              </div>
              <div className="font-latin text-[10px] font-bold text-ink/55">
                {bi('লগইন ছাড়াই তাৎক্ষণিক উত্তর · বাংলা / EN', 'Zero-login assistant · BN / EN')}
              </div>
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

          <div className="grid grid-cols-2 gap-1.5 border-b border-line bg-[var(--color-surface-2)]/50 p-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setDrawerTab('chat')}
              className={`min-h-[36px] rounded-xl transition ${drawerTab === 'chat' ? 'bg-brand text-white' : 'text-ink/75 hover:bg-white'}`}
            >
              {bi('AI চ্যাটবট', 'AI Chatbot')}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('hotlines')}
              className={`min-h-[36px] rounded-xl transition ${drawerTab === 'hotlines' ? 'bg-safe text-white' : 'text-ink/75 hover:bg-white'}`}
            >
              {bi('হটলাইন ১৬১৩৫', 'Hotlines 16135')}
            </button>
          </div>

          {drawerTab === 'chat' ? (
            <div className="flex min-h-0 flex-1 flex-col p-3">
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs" style={{ maxHeight: '260px' }}>
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-2.5 leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-6 bg-brand text-white'
                        : 'mr-3 border border-line bg-[var(--color-surface-2)]/70 text-ink'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.role === 'assistant' && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {m.links?.map((lk) => (
                          <Link
                            key={lk.to}
                            to={lk.to}
                            onClick={() => setOpen(false)}
                            className="rounded-lg border border-brand/30 bg-white px-2 py-0.5 text-[10px] font-bold text-brand hover:bg-brand/5"
                          >
                            {bi(lk.labelBn, lk.labelEn)}
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={() => speakText(m.text, { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                          className="ml-auto rounded-lg bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand hover:bg-brand/20"
                        >
                          {bi('শুনুন', 'Listen')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {busy && (
                  <div className="mr-8 rounded-xl border border-line bg-[var(--color-surface-2)]/60 px-3 py-2 text-xs font-semibold text-brand">
                    {bi('উত্তর তৈরি হচ্ছে...', 'Thinking...')}
                  </div>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-1">
                {[
                  { q: bi('পাসপোর্ট আটকে রাখলে কি করব?', 'What if employer holds my passport?'), label: bi('পাসপোর্ট আটক', 'Passport Hold') },
                  { q: bi('দালাল ৩.৫ লাখ টাকা চাচ্ছে', 'Broker demands BDT 350,000'), label: bi('সরকারি ফি সীমা', 'Fee Ceiling') },
                  { q: bi('জিরো-ফি সরাসরি চাকরি কোথায়?', 'Where are zero-fee direct jobs?'), label: bi('জিরো-ফি চাকরি', 'Zero-Fee Jobs') },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendChat(chip.q)}
                    className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2 py-1 text-[10px] font-bold text-ink/75 hover:border-brand/40 hover:text-brand"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleChatSubmit} className="mt-2 flex items-center gap-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={bi('প্রশ্ন লিখুন বা বলুন...', 'Ask or speak a question...')}
                  className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-line px-3 text-xs outline-none focus:border-brand"
                />
                {supportsVoiceInput() && (
                  <button
                    type="button"
                    onClick={() => {
                      if (listening) return
                      setListening(true)
                      startBanglaVoiceInput((txt) => setInput((p) => (p ? `${p} ${txt}` : txt)), () => setListening(false))
                    }}
                    className={`min-h-[38px] rounded-xl px-2.5 text-[11px] font-bold ${listening ? 'bg-danger text-white animate-pulse' : 'border border-line bg-[var(--color-surface-2)] text-ink'}`}
                  >
                    {listening ? '...' : bi('ভয়েস', 'Mic')}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="min-h-[38px] rounded-xl bg-brand px-3 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {bi('পাঠান', 'Send')}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-2 p-4">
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
                <Link
                  to="/jobs"
                  onClick={() => setOpen(false)}
                  className="col-span-2 flex min-h-[42px] items-center justify-center rounded-xl border border-safe/30 bg-safe/10 px-2 text-center text-safe hover:bg-safe/15"
                >
                  {bi('জিরো-ফি সরাসরি চাকরি (/jobs)', 'Browse Zero-Fee Direct Jobs')}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={bi('Probashi AI চ্যাটবট ও ১৬১৩৫ সাহায্য', 'Probashi AI Chatbot & 16135 Help')}
        className="flex min-h-[48px] items-center gap-2 rounded-full border border-brand/25 bg-white px-4 py-2.5 text-xs font-extrabold text-brand shadow-lg transition hover:border-brand hover:bg-brand hover:text-white"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span>{bi('AI চ্যাটবট · ১৬১৩৫', 'AI Chat · 16135')}</span>
      </button>
    </div>
  )
}
