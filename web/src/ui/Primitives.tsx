import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'
import { askPublicChatbot, type PublicChatbotResult } from '../lib/api'
import { speakText } from '../lib/tts'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export function useFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!active) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusTimer = window.setTimeout(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus()
        return
      }
      const root = containerRef.current
      if (!root) return
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el.getClientRects().length > 0,
      )
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        root.focus()
      }
    }, 10)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const root = containerRef.current
      if (!root) return
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el.getClientRects().length > 0,
      )
      if (focusables.length === 0) {
        e.preventDefault()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const current = document.activeElement
      if (e.shiftKey) {
        if (current === first || !root.contains(current)) {
          e.preventDefault()
          last.focus()
        }
      } else if (current === last || !root.contains(current)) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [active, containerRef, initialFocusRef])
}

export function RiskMeter({
  score,
  size = 'md',
}: {
  score: number
  size?: 'sm' | 'md'
}) {
  const { bi, digits } = usePrefs()
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const isHigh = clamped >= 65
  const isWarn = clamped >= 30 && clamped < 65
  const strokeColor = isHigh
    ? 'var(--color-error)'
    : isWarn
      ? 'var(--color-warn)'
      : 'var(--color-success)'
  const statusLabel = isHigh
    ? bi('উচ্চ ঝুঁকি', 'High risk')
    : isWarn
      ? bi('সতর্কতা প্রয়োজন', 'Caution advised')
      : bi('নিরাপদ মাত্রা', 'Low risk')
  const radius = 52
  const arcLen = Math.PI * radius
  const dashOffset = arcLen - (clamped / 100) * arcLen

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 132 78"
        className={size === 'sm' ? 'h-20 w-32' : 'h-24 w-40'}
        role="img"
        aria-label={bi(`ঝুঁকি স্কোর ১০০-এর মধ্যে ${digits(clamped)}`, `Risk score ${clamped} out of 100`)}
      >
        <path
          d="M 14 66 A 52 52 0 0 1 118 66"
          fill="none"
          stroke="var(--color-rule)"
          strokeWidth="10"
        />
        <path
          d="M 14 66 A 52 52 0 0 1 118 66"
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset var(--dur-long) var(--ease-out)' }}
        />
        <text
          x="66"
          y="56"
          textAnchor="middle"
          className="fill-current font-mono-fig text-[22px] text-ink"
        >
          {digits(clamped)}
        </text>
        <text
          x="66"
          y="72"
          textAnchor="middle"
          className="fill-current font-mono-fig text-[10px] text-muted"
        >
          / {digits(100)}
        </text>
      </svg>
      <span
        className={`mt-2 inline-flex items-center border px-3 py-1 text-xs font-medium ${
          isHigh
            ? 'border-danger text-danger'
            : isWarn
              ? 'border-warn text-warn'
              : 'border-safe text-safe'
        }`}
      >
        {statusLabel}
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
  const { bi, digits } = usePrefs()
  const isHigh = score >= 65
  const isWarn = score >= 30 && score < 65

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-y border-r border-l-4 bg-paper-2 p-5 sm:p-6 ${
        isHigh
          ? 'border-rule border-l-danger'
          : isWarn
            ? 'border-rule border-l-warn'
            : 'border-rule border-l-safe'
      }`}
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 text-left">
          <h2
            className={`text-2xl sm:text-3xl ${
              isHigh ? 'text-danger' : isWarn ? 'text-warn' : 'text-safe'
            }`}
          >
            {headline}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink">{reason}</p>
          <p className="mt-3 text-xs text-muted">
            {bi(
              `এটি তথ্যমূলক সহায়তা, আইনজীবীর বিকল্প নয়। জরুরি হলে ${digits('16135')} নম্বরে কল করুন।`,
              'Informational audit report, not legal counsel. For urgent help call 16135.',
            )}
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
  const { bi, digits } = usePrefs()
  return (
    <ol className="grid grid-cols-1 border border-rule bg-paper md:grid-cols-3" aria-label={bi('অগ্রগতির ধাপ', 'Progress steps')}>
      {steps.map((s) => {
        const done = activeStep > s.n
        const active = activeStep === s.n
        const clickable = Boolean(onStepClick)
        return (
          <li key={s.n} className="border-b border-rule last:border-b-0 md:border-r md:border-b-0 md:last:border-r-0">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => onStepClick?.(s.n)}
              aria-current={active ? 'step' : undefined}
              className={`flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'bg-paper-2 text-ink'
                  : done
                    ? 'bg-paper text-safe'
                    : 'bg-paper text-muted'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono-fig text-xs ${
                  active
                    ? 'border-ink bg-ink text-paper'
                    : done
                      ? 'border-safe text-safe'
                      : 'border-rule text-muted'
                }`}
              >
                {done ? bi('সম্পন্ন', 'OK') : digits(s.n)}
              </span>
              <span className="line-clamp-2 text-xs font-medium leading-snug sm:text-sm">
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
  const { bi, lang, digits } = usePrefs()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState<'chat' | 'hotlines'>('chat')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      role: 'assistant',
      text: lang === 'en'
        ? 'Ask about checking a foreign job contract, BMET fee ceilings, passport retention rights, or zero-fee direct jobs.'
        : 'চাকরির চুক্তি যাচাই, সরকারি ফি সীমা, পাসপোর্ট সুরক্ষা বা দালাল ছাড়া সরাসরি চাকরি নিয়ে যেকোনো প্রশ্ন করুন।',
      links: [
        { to: '/audit', labelBn: 'চুক্তি যাচাই', labelEn: 'Check contract' },
        { to: '/jobs', labelBn: 'সরাসরি চাকরি', labelEn: 'Direct jobs' },
      ],
    },
  ])

  useFocusTrap(open, dialogRef, () => setOpen(false))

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
            `এই মুহূর্তে সংযোগে সমস্যা হচ্ছে। জরুরি আইনি সহায়তার জন্য ${digits('16135')} নম্বরে কল করুন বা আইন হাব দেখুন।`,
            'Connection unavailable right now. Call BMET 16135 for urgent guidance or open the Laws Hub.',
          ),
          links: [{ to: '/laws', labelBn: 'আইন ও হটলাইন', labelEn: 'Laws and help' }],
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
    <div className={`no-print fixed right-3 bottom-[68px] md:right-6 md:bottom-6 ${open ? 'z-[var(--z-modal)]' : 'z-[var(--z-sticky)]'}`}>
      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={bi('প্রবাসীশিল্ড AI সহায়ক ও হেল্পলাইন', 'ProbashiShield AI Assistant and Hotlines')}
          className="mb-3 flex max-h-[75vh] w-[min(23rem,calc(100vw-1.5rem))] flex-col border border-ink bg-paper"
        >
          <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium text-ink">
                {bi('প্রবাসী AI সহায়ক', 'Probashi AI Assistant')}
              </div>
              <div className="text-xs text-muted">
                {bi('লগইন ছাড়াই তাৎক্ষণিক উত্তর', 'Instant answers without login')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn btn--quiet btn--compact"
              aria-label={bi('বন্ধ করুন', 'Close')}
            >
              {bi('বন্ধ', 'Close')}
            </button>
          </div>

          <div className="grid grid-cols-2 border-b border-rule bg-paper-2 text-xs font-medium">
            <button
              type="button"
              onClick={() => setDrawerTab('chat')}
              className={`min-h-[44px] cursor-pointer border-r border-rule px-3 transition-colors ${
                drawerTab === 'chat' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-3'
              }`}
            >
              {bi('AI প্রশ্নোত্তর', 'AI Assistant')}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('hotlines')}
              className={`min-h-[44px] cursor-pointer px-3 transition-colors ${
                drawerTab === 'hotlines' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-3'
              }`}
            >
              {bi(`হটলাইন ${digits('16135')}`, 'Hotlines 16135')}
            </button>
          </div>

          {drawerTab === 'chat' ? (
            <div className="flex min-h-0 flex-1 flex-col p-3.5">
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 text-sm" style={{ maxHeight: '260px' }}>
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`border p-3 leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-6 border-ink bg-ink text-paper'
                        : 'mr-3 border-rule bg-paper-2 text-ink'
                    }`}
                  >
                    <p className="whitespace-pre-wrap text-xs">{m.text}</p>
                    {m.role === 'assistant' && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {m.links?.map((lk) => (
                          <Link
                            key={lk.to}
                            to={lk.to}
                            onClick={() => setOpen(false)}
                            className="link-signal inline-flex min-h-[36px] items-center text-xs font-medium"
                          >
                            {bi(lk.labelBn, lk.labelEn)}
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={() => speakText(m.text, { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                          className="ml-auto min-h-[36px] cursor-pointer border border-rule bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-3"
                        >
                          {bi('শুনুন', 'Listen')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {busy && (
                  <div role="status" className="mr-8 border border-rule bg-paper-2 px-3 py-2 text-xs text-muted">
                    {bi('উত্তর তৈরি হচ্ছে…', 'Preparing answer…')}
                  </div>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {[
                  { q: bi('পাসপোর্ট আটকে রাখলে কি করব?', 'What if employer holds my passport?'), label: bi('পাসপোর্ট আটক', 'Passport hold') },
                  { q: bi('দালাল ৩.৫ লাখ টাকা চাচ্ছে', 'Broker demands BDT 350,000'), label: bi('সরকারি ফি সীমা', 'Fee ceiling') },
                  { q: bi('জিরো-ফি সরাসরি চাকরি কোথায়?', 'Where are zero-fee direct jobs?'), label: bi('সরাসরি চাকরি', 'Direct jobs') },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendChat(chip.q)}
                    className="min-h-[44px] cursor-pointer border border-rule bg-paper-2 px-3 py-1.5 text-xs text-ink-2 hover:border-ink hover:text-ink lg:min-h-[36px]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleChatSubmit} className="mt-2.5 flex items-center gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  aria-label={bi('আপনার প্রশ্ন লিখুন', 'Write your question')}
                  placeholder={bi('প্রশ্ন লিখুন…', 'Ask a question…')}
                  className="field min-h-[44px] flex-1 px-3 text-xs"
                />
                {supportsVoiceInput() && (
                  <button
                    type="button"
                    onClick={() => {
                      if (listening) return
                      setListening(true)
                      startBanglaVoiceInput((txt) => setInput((p) => (p ? `${p} ${txt}` : txt)), () => setListening(false))
                    }}
                    className="btn btn--quiet btn--compact px-2.5"
                  >
                    {listening ? '…' : bi('ভয়েস', 'Mic')}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="btn btn--compact px-3"
                >
                  {bi('পাঠান', 'Send')}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-2.5 p-4">
              <a
                href="tel:16135"
                className="flex min-h-[48px] items-center justify-between border border-ink bg-ink px-4 py-2 text-sm font-medium text-paper no-underline hover:bg-ink-2"
              >
                <span>{bi('BMET প্রবাসী হেল্পলাইন', 'BMET migrant helpline')}</span>
                <span className="font-mono-fig">{digits('16135')}</span>
              </a>
              <a
                href="tel:19911"
                className="flex min-h-[48px] items-center justify-between border border-ink bg-paper px-4 py-2 text-sm font-medium text-ink no-underline hover:bg-paper-2"
              >
                <span>{bi('সৌদি শ্রম আদালত (MHRSD)', 'Saudi labor court')}</span>
                <span className="font-mono-fig">{digits('19911')}</span>
              </a>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-medium">
                <Link
                  to="/laws"
                  onClick={() => setOpen(false)}
                  className="btn btn--quiet btn--compact w-full"
                >
                  {bi('আরবি কার্ড', 'Arabic cards')}
                </Link>
                <Link
                  to="/audit"
                  onClick={() => setOpen(false)}
                  className="btn btn--quiet btn--compact w-full"
                >
                  {bi('চুক্তি যাচাই', 'Audit contract')}
                </Link>
                <Link
                  to="/jobs"
                  onClick={() => setOpen(false)}
                  className="btn btn--secondary btn--compact col-span-2 w-full"
                >
                  {bi('দালাল ছাড়া সরাসরি চাকরি', 'Browse zero-fee jobs')}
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
        aria-label={bi(`প্রবাসী AI সহায়ক ও ${digits('16135')} সাহায্য`, 'Probashi AI Assistant and 16135 Help')}
        className="btn btn--secondary btn--compact bg-paper sm:min-h-[46px] sm:px-4"
      >
        <span aria-hidden="true" className="ps-live-dot" />
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 shrink-0">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 0 1-2 2H7l4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span className="hidden sm:inline">{bi('সহায়তা ও ', 'Help & ')}</span>
        <span className="font-mono-fig">{digits('16135')}</span>
      </button>
    </div>
  )
}
