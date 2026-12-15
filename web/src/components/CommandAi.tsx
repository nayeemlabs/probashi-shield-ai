import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { askGuardianStream } from '../lib/api'
import { evaluateAuditWithRAG, GRAPH_AGENCIES, GRAPH_KAFILS, GULF_LABOR_LAW_CORPUS } from '../lib/rag'
import { useFocusTrap } from '../ui/Primitives'

interface Props {
  open: boolean
  onClose: () => void
}

const QUICK_PROMPTS_BN = [
  'কফিল পাসপোর্ট আটকে রাখলে কোন আইনে নিষিদ্ধ?',
  'ড্রাইভার বলে ক্লিনার ভিসা দিলে কী করব?',
  '৩ মাস বেতন না দিলে সৌদি শ্রম আদালতে অভিযোগের নিয়ম',
  'প্রবাসী কল্যাণ ব্যাংক থেকে কম সুদে ঋণের নিয়ম',
]

const QUICK_PROMPTS_EN = [
  'Which law bans a Kafil from holding my passport?',
  'What if I was promised driver work but given cleaner visa?',
  'How to file a Saudi labor court claim for 3 months unpaid wages',
  'Low-interest migration loan rules at Probashi Kallyan Bank',
]

export function CommandAi({ open, onClose }: Props) {
  const { user } = useAuth()
  const { lang, bi, digits } = usePrefs()
  const nav = useNavigate()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiEngine, setAiEngine] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiErr, setAiErr] = useState('')
  const [localFallback, setLocalFallback] = useState<string | null>(null)

  useFocusTrap(open, dialogRef, onClose, inputRef)

  const trimmed = query.trim()
  const qLower = trimmed.toLowerCase()
  const quickPrompts = lang === 'en' ? QUICK_PROMPTS_EN : QUICK_PROMPTS_BN

  const matchingAgencies = useMemo(() => {
    const list = Object.values(GRAPH_AGENCIES)
    if (!qLower) return list.slice(0, 2)
    return list.filter(
      (a) =>
        a.name.toLowerCase().includes(qLower) ||
        (a.rlNumber ?? '').toLowerCase().includes(qLower) ||
        a.proprietor.toLowerCase().includes(qLower),
    )
  }, [qLower])

  const matchingKafils = useMemo(() => {
    const list = Object.values(GRAPH_KAFILS)
    if (!qLower) return list.slice(0, 1)
    return list.filter(
      (k) =>
        k.nameEn.toLowerCase().includes(qLower) ||
        k.crNumber.includes(qLower) ||
        k.city.toLowerCase().includes(qLower),
    )
  }, [qLower])

  const matchingLaws = useMemo(() => {
    if (!qLower) return GULF_LABOR_LAW_CORPUS.slice(0, 2)
    return GULF_LABOR_LAW_CORPUS.filter(
      (law) =>
        law.article.toLowerCase().includes(qLower) ||
        law.lawName.toLowerCase().includes(qLower) ||
        law.legalTextBn.toLowerCase().includes(qLower) ||
        law.legalTextEn.toLowerCase().includes(qLower) ||
        law.topic.toLowerCase().includes(qLower),
    ).slice(0, 3)
  }, [qLower])

  const routes = useMemo(() => {
    const items = [
      { to: '/audit', label: bi('চুক্তি ও ভিসা ফরেনসিক অডিট', 'Contract and visa forensic audit'), tag: 'ELA + OCR' },
      { to: '/app', label: bi('এজেন্সি ও এনজিও অফিস প্যানেল', 'Agency and NGO office workspace'), tag: 'Bulk + RBAC' },
      { to: '/cases', label: bi('মামলা ব্যবস্থাপনা ও প্রমাণ ভল্ট', 'Case lifecycle and SHA-256 vault'), tag: 'Dossier' },
      { to: '/agency', label: bi('BMET এজেন্সি ও কফিল যাচাই', 'BMET agency and Kafil lookup'), tag: 'Graph RAG' },
      { to: '/vault', label: bi('ডকুমেন্ট ভল্ট ও বেতন খাতা', 'Document vault and wage ledger'), tag: 'R2 + QR' },
      { to: '/laws', label: bi('গালফ শ্রম আইন, আরবি কার্ড ও রেমিট্যান্স', 'Gulf laws, Arabic voice and 2.5% remit'), tag: 'AI + Calc' },
      { to: '/family', label: bi('পরিবার নিরাপত্তা ট্র্যাকিং', 'Family safety telemetry'), tag: 'Live' },
      { to: '/pitch', label: bi('৩-মিনিট অফিশিয়াল পিচ ডেক', '3-minute official pitch deck'), tag: 'Slides' },
      { to: '/demo', label: bi('৬০-সেকেন্ড ফরেনসিক ডেমো', '60-second forensic demo'), tag: 'Demo' },
    ]
    if (!qLower) return items.slice(0, 6)
    return items.filter((r) => r.label.toLowerCase().includes(qLower) || r.to.includes(qLower) || r.tag.toLowerCase().includes(qLower))
  }, [bi, qLower])

  async function askLiveAi(textOverride?: string) {
    const prompt = (textOverride ?? query).trim()
    if (!prompt || aiBusy) return
    if (textOverride) setQuery(textOverride)
    setAiErr('')
    setAiAnswer('')
    setAiEngine('')
    setLocalFallback(null)

    if (!user) {
      const rag = evaluateAuditWithRAG({ documentText: prompt, brokerPromise: prompt })
      const hits = GULF_LABOR_LAW_CORPUS.filter((l) =>
        prompt.toLowerCase().split(/\s+/).some((w) => w.length > 2 && (l.legalTextEn.toLowerCase().includes(w) || l.legalTextBn.includes(w))),
      )
      const matched = hits.length > 0 ? hits.slice(0, 2) : GULF_LABOR_LAW_CORPUS.slice(0, 2)
      setLocalFallback(
        [
          bi(
            `Triple-RAG তাৎক্ষণিক আইনি বিশ্লেষণ (ঝুঁকি স্কোর: ${digits(rag.riskScore)}/${digits(100)}):`,
            `Triple-RAG instant legal check (Risk Score: ${rag.riskScore}/100):`,
          ),
          ...matched.map((m, idx) => `${digits(idx + 1)}. ${m.lawName} (${m.article}): ${bi(m.legalTextBn, m.legalTextEn)}`),
          rag.findings.length > 0
            ? `${bi('সতর্কতা', 'Warning')}: ${bi(rag.findings[0].titleBn, rag.findings[0].titleEn)} (${rag.findings[0].citation})`
            : '',
        ].filter(Boolean).join('\n'),
      )
      return
    }

    setAiBusy(true)
    try {
      const res = await askGuardianStream(prompt, [], (partial, engine) => {
        setAiAnswer(partial)
        if (engine) setAiEngine(engine)
      })
      setAiAnswer(res.answer)
      setAiEngine(res.engine)
    } catch {
      setAiErr(bi('লাইভ AI উত্তর আনা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'Could not reach AI engine. Please retry.'))
    } finally {
      setAiBusy(false)
    }
  }

  function jump(to: string) {
    onClose()
    nav(to)
  }

  if (!open) return null

  return (
    <div
      className="no-print fixed inset-0 z-[var(--z-modal)] flex items-start justify-center bg-[var(--color-scrim)] px-4 pt-12 pb-8 sm:pt-20"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={bi('দ্রুত AI ও তথ্য অনুসন্ধান', 'Quick AI and registry search')}
        tabIndex={-1}
        className="w-full max-w-2xl overflow-hidden border border-ink bg-paper"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-rule bg-paper-2 px-4 py-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-ink bg-ink font-mono-fig text-xs font-medium text-paper">
            AI
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void askLiveAi()
              }
            }}
            aria-label={bi('এজেন্সি, কফিল বা শ্রম আইন খুঁজুন', 'Search agencies, Kafils, laws, or ask AI')}
            placeholder={bi(
              'এজেন্সি RL, কফিল, শ্রম আইন খুঁজুন বা সরাসরি AI-কে প্রশ্ন করুন…',
              'Search RL agencies, Kafils, laws, or press Enter to ask AI…',
            )}
            className="min-h-[44px] min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-none"
          />
          <button
            type="button"
            disabled={!trimmed || aiBusy}
            onClick={() => void askLiveAi()}
            className="btn btn--compact shrink-0"
          >
            {aiBusy ? bi('চিন্তা করছে…', 'Thinking…') : bi('AI-কে বলুন', 'Ask AI')}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('বন্ধ করুন', 'Close')}
            className="btn btn--quiet btn--compact shrink-0 font-mono-fig text-xs"
          >
            {bi('বন্ধ', 'ESC')}
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-4 sm:p-5">
          {!aiAnswer && !localFallback && (
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void askLiveAi(p)}
                  className="min-h-[44px] cursor-pointer border border-rule bg-paper-2 px-3 py-1.5 text-left text-xs font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink lg:min-h-[36px]"
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {(aiAnswer || aiBusy || aiErr) && (
            <div role="status" className="border border-ink bg-paper-2 p-4">
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-rule pb-2">
                <span className="text-xs font-medium text-accent">
                  {bi('সরাসরি AI অভিভাবক উত্তর', 'Live AI guardian response')}
                </span>
                {aiEngine && (
                  <span className="border border-rule bg-paper px-2 py-0.5 font-mono-fig text-xs text-ink">
                    {aiEngine}
                  </span>
                )}
              </div>
              {aiErr ? (
                <p role="alert" className="text-xs font-medium text-danger">{aiErr}</p>
              ) : (
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                  {aiAnswer || bi('AI স্ট্রিমিং শুরু হচ্ছে…', 'Streaming AI response…')}
                  {aiBusy && <span aria-hidden="true" className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-accent align-middle" />}
                </div>
              )}
              {!aiBusy && aiAnswer && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-rule pt-3">
                  <button
                    type="button"
                    onClick={() => jump(`/laws?ask=${encodeURIComponent(trimmed || quickPrompts[0])}`)}
                    className="btn btn--compact"
                  >
                    {bi('আইনি হাবে খুলুন', 'Open in legal hub')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiAnswer('')
                      setAiErr('')
                    }}
                    className="btn btn--quiet btn--compact"
                  >
                    {bi('নতুন অনুসন্ধান', 'Clear')}
                  </button>
                </div>
              )}
            </div>
          )}

          {localFallback && (
            <div role="status" className="border border-safe bg-paper-2 p-4">
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{localFallback}</div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                <span className="text-xs text-muted">
                  {bi('Gemini / Llama-4 পূর্ণাঙ্গ AI উত্তরের জন্য ফ্রি লগইন করুন।', 'Sign in free for full conversational Gemini / Llama-4 AI responses.')}
                </span>
                <Link
                  to={`/login?next=${encodeURIComponent('/laws')}&ask=${encodeURIComponent(trimmed)}`}
                  onClick={onClose}
                  className="btn btn--compact"
                >
                  {bi('ফ্রি লগইন করুন', 'Sign in free')}
                </Link>
              </div>
            </div>
          )}

          {(matchingAgencies.length > 0 || matchingKafils.length > 0) && (
            <div>
              <div className="mb-2 text-xs font-medium text-muted">
                {bi('নলেজ গ্রাফ (এজেন্সি ও কফিল)', 'Knowledge graph (Agencies and sponsors)')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {matchingAgencies.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => jump(`/agency?q=${encodeURIComponent(a.rlNumber || a.name)}`)}
                    className="flex min-h-[48px] cursor-pointer items-center justify-between gap-2 border border-rule bg-paper-2 px-3 py-2 text-left transition-colors hover:border-ink"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">{a.name}</div>
                      <div className="font-mono-fig truncate text-xs text-muted">
                        {a.rlNumber || bi('অনিবন্ধিত', 'Unregistered')}, {a.proprietor}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border px-2 py-0.5 font-mono-fig text-xs font-medium ${
                        a.trustScore >= 80
                          ? 'border-safe text-safe'
                          : a.trustScore >= 50
                            ? 'border-warn text-warn'
                            : 'border-danger text-danger'
                      }`}
                    >
                      {digits(a.trustScore)}/{digits(100)}
                    </span>
                  </button>
                ))}
                {matchingKafils.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => jump(`/agency?q=${encodeURIComponent(k.crNumber)}`)}
                    className="flex min-h-[48px] cursor-pointer items-center justify-between gap-2 border border-rule bg-paper-2 px-3 py-2 text-left transition-colors hover:border-ink"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-ink">{k.nameEn}</div>
                      <div className="font-mono-fig truncate text-xs text-muted">
                        CR {digits(k.crNumber)}, {k.city}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border px-2 py-0.5 font-mono-fig text-xs font-medium ${
                        k.trustScore >= 70 ? 'border-safe text-safe' : 'border-danger text-danger'
                      }`}
                    >
                      {digits(k.trustScore)}/{digits(100)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingLaws.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-medium text-muted">
                {bi('বিদেশি শ্রম আইন', 'Statutory legal corpus')}
              </div>
              <div className="space-y-2">
                {matchingLaws.map((law) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => jump('/laws')}
                    className="block min-h-[48px] w-full cursor-pointer border border-rule bg-paper px-3 py-2.5 text-left transition-colors hover:border-ink hover:bg-paper-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-fig text-xs font-medium text-accent">
                        {law.lawName}, {law.article}
                      </span>
                      <span className={`text-xs font-medium ${law.violationSeverity === 'CRITICAL' ? 'text-danger' : 'text-warn'}`}>
                        {law.violationSeverity === 'CRITICAL' ? bi('অত্যন্ত জরুরি', 'Critical') : bi('সতর্কতা', 'Warning')}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-ink-2">
                      {bi(law.legalTextBn, law.legalTextEn)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {routes.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-medium text-muted">
                {bi('দ্রুত কাজের পাতা', 'Quick workspaces')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {routes.map((r) => (
                  <button
                    key={r.to}
                    type="button"
                    onClick={() => jump(r.to)}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between border border-rule bg-paper-2 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-ink hover:text-accent"
                  >
                    <span className="truncate">{r.label}</span>
                    <span className="ml-2 shrink-0 font-mono-fig text-xs text-muted">{r.tag}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
