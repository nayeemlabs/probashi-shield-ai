import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { askGuardianStream } from '../lib/api'
import { evaluateAuditWithRAG, GRAPH_AGENCIES, GRAPH_KAFILS, GULF_LABOR_LAW_CORPUS } from '../lib/rag'

interface Props {
  open: boolean
  onClose: () => void
}

const QUICK_PROMPTS = [
  'কফিল পাসপোর্ট আটকে রাখলে কোন আইনে নিষিদ্ধ?',
  'ড্রাইভার বলে ক্লিনার ভিসা দিলে কী করব?',
  '৩ মাস বেতন না দিলে সৌদি শ্রম আদালতে অভিযোগের নিয়ম',
  'প্রবাসী কল্যাণ ব্যাংক থেকে কম সুদে ঋণের নিয়ম',
]

export function CommandAi({ open, onClose }: Props) {
  const { user } = useAuth()
  const { bi } = usePrefs()
  const nav = useNavigate()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiEngine, setAiEngine] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiErr, setAiErr] = useState('')
  const [localFallback, setLocalFallback] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => inputRef.current?.focus(), 40)
    return () => clearTimeout(t)
  }, [open])

  const trimmed = query.trim()
  const qLower = trimmed.toLowerCase()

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
      { to: '/audit', label: bi('চুক্তি ও ভিসা ফরেনসিক অডিট', 'Contract & Visa Forensic Audit'), tag: 'ELA + OCR' },
      { to: '/app', label: bi('এজেন্সি ও এনজিও SaaS ওয়ার্কস্পেস', 'Agency & NGO SaaS Workspace'), tag: 'Bulk + RBAC' },
      { to: '/cases', label: bi('মামলা ব্যবস্থাপনা ও SHA-256 প্রমাণ ভল্ট', 'Case Lifecycle & SHA-256 Locker'), tag: 'Dossier' },
      { to: '/agency', label: bi('BMET এজেন্সি ও কফিল যাচাই', 'BMET Agency & Kafil Lookup'), tag: 'Graph RAG' },
      { to: '/vault', label: bi('ডকুমেন্ট ভল্ট ও বেতন খাতা', 'Document Vault & Wage Ledger'), tag: 'R2 + QR' },
      { to: '/laws', label: bi('গালফ শ্রম আইন, আরবি কার্ড ও ২.৫% রেমিট্যান্স', 'Gulf Laws, Arabic Voice & 2.5% Remit'), tag: 'AI + Calc' },
      { to: '/family', label: bi('পরিবার সেফটি টেলিমেট্রি', 'Family Safety Telemetry'), tag: 'Live' },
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
          `⚡ Triple-RAG তাৎক্ষণিক আইনি বিশ্লেষণ (Risk Score: ${rag.riskScore}/100):`,
          ...matched.map((m) => `• ${m.lawName} (${m.article}): ${m.legalTextBn}`),
          rag.findings.length > 0 ? `⚠️ সতর্কতা: ${rag.findings[0].titleBn} (${rag.findings[0].citation})` : '',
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
      setAiErr(bi('লাইভ AI উত্তর আনা যায়নি — অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'Could not reach AI engine — please retry.'))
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-14 pb-8 backdrop-blur-xs sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Command Input */}
        <div className="flex items-center gap-2.5 border-b border-line bg-[var(--color-surface)] px-4 py-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand/10 font-latin text-xs font-extrabold text-brand">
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
              } else if (e.key === 'Escape') {
                onClose()
              }
            }}
            placeholder={bi(
              'এজেন্সি RL, কফিল, শ্রম আইন খুঁজুন বা সরাসরি AI-কে প্রশ্ন করুন…',
              'Search RL agencies, Kafils, laws, or press Enter to ask AI…',
            )}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-none"
          />
          <button
            type="button"
            disabled={!trimmed || aiBusy}
            onClick={() => void askLiveAi()}
            className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-40"
          >
            {aiBusy ? bi('চিন্তা করছে…', 'Thinking…') : bi('✨ AI-কে বলুন', '✨ Ask AI')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line px-2 py-1 font-latin text-[11px] font-bold text-ink/60 hover:text-ink"
          >
            ESC
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4">
          {/* Quick AI Prompts */}
          {!aiAnswer && !localFallback && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void askLiveAi(p)}
                  className="rounded-full border border-line bg-[var(--color-surface-2)] px-3 py-1 text-[11px] font-semibold text-ink/80 transition hover:border-brand/40 hover:text-brand"
                >
                  ✨ {p}
                </button>
              ))}
            </div>
          )}

          {/* Streaming AI Answer */}
          {(aiAnswer || aiBusy || aiErr) && (
            <div className="rounded-xl border border-brand/25 bg-brand/5 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-latin text-[11px] font-bold uppercase tracking-wider text-brand">
                  LIVE AI GUARDIAN RESPONSE
                </span>
                {aiEngine && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-latin text-[10px] font-bold text-brand">
                    {aiEngine}
                  </span>
                )}
              </div>
              {aiErr ? (
                <p className="text-xs font-bold text-danger">{aiErr}</p>
              ) : (
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                  {aiAnswer || bi('AI স্ট্রিমিং শুরু হচ্ছে…', 'Streaming AI response…')}
                  {aiBusy && <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-brand align-middle" />}
                </div>
              )}
              {!aiBusy && aiAnswer && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-brand/15 pt-2.5">
                  <button
                    type="button"
                    onClick={() => jump(`/laws?ask=${encodeURIComponent(trimmed || QUICK_PROMPTS[0])}`)}
                    className="rounded-lg bg-brand px-3 py-1 text-[11px] font-bold text-white"
                  >
                    {bi('⚖️ পূর্ণাঙ্গ আইনি হাবে খুলুন →', '⚖️ Open in Legal Hub →')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiAnswer('')
                      setAiErr('')
                    }}
                    className="rounded-lg border border-line bg-white px-3 py-1 text-[11px] font-semibold text-ink/75"
                  >
                    {bi('নতুন অনুসন্ধান', 'Clear')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Public Instant Triple-RAG Preview + Login Prompt */}
          {localFallback && (
            <div className="rounded-xl border border-safe/30 bg-safe/5 p-4">
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{localFallback}</div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-safe/20 pt-2.5">
                <span className="text-[11px] text-ink/65">
                  {bi('Gemini / Llama-4 পূর্ণাঙ্গ কনভারসেশনাল AI-এর জন্য ফ্রি লগইন করুন।', 'Sign in free for full conversational Gemini / Llama-4 AI responses.')}
                </span>
                <Link
                  to={`/login?next=${encodeURIComponent('/laws')}&ask=${encodeURIComponent(trimmed)}`}
                  onClick={onClose}
                  className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-dark"
                >
                  {bi('১-ক্লিক লগইন →', 'Sign In Free →')}
                </Link>
              </div>
            </div>
          )}

          {/* Instant Knowledge Graph Matches */}
          {(matchingAgencies.length > 0 || matchingKafils.length > 0) && (
            <div>
              <div className="mb-1.5 font-latin text-[10px] font-bold uppercase tracking-wider text-ink/50">
                KNOWLEDGE GRAPH (Agencies & Sponsors)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {matchingAgencies.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => jump(`/agency?q=${encodeURIComponent(a.rlNumber || a.name)}`)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-2 text-left transition hover:border-brand/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-ink">{a.name}</div>
                      <div className="font-latin text-[10px] text-ink/55">{a.rlNumber || 'Unregistered'} · {a.proprietor}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 font-latin text-[11px] font-bold ${a.trustScore >= 80 ? 'bg-safe/15 text-safe' : a.trustScore >= 50 ? 'bg-warn/15 text-warn' : 'bg-danger/15 text-danger'}`}>
                      {a.trustScore}/100
                    </span>
                  </button>
                ))}
                {matchingKafils.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => jump(`/agency?q=${encodeURIComponent(k.crNumber)}`)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-2 text-left transition hover:border-brand/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-ink">{k.nameEn}</div>
                      <div className="font-latin text-[10px] text-ink/55">CR {k.crNumber} · {k.city}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 font-latin text-[11px] font-bold ${k.trustScore >= 70 ? 'bg-safe/15 text-safe' : 'bg-danger/15 text-danger'}`}>
                      {k.trustScore}/100
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Gulf Labor Law Matches */}
          {matchingLaws.length > 0 && (
            <div>
              <div className="mb-1.5 font-latin text-[10px] font-bold uppercase tracking-wider text-ink/50">
                STATUTORY LEGAL CORPUS
              </div>
              <div className="space-y-1.5">
                {matchingLaws.map((law) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => jump('/laws')}
                    className="block w-full rounded-xl border border-line bg-white px-3 py-2 text-left transition hover:border-brand/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-latin text-xs font-bold text-brand">{law.lawName} — {law.article}</span>
                      <span className={`font-latin text-[10px] font-bold ${law.violationSeverity === 'CRITICAL' ? 'text-danger' : 'text-warn'}`}>
                        {law.violationSeverity}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-ink/70">{law.legalTextBn}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Navigation Routes */}
          {routes.length > 0 && (
            <div>
              <div className="mb-1.5 font-latin text-[10px] font-bold uppercase tracking-wider text-ink/50">
                QUICK WORKSPACES
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {routes.map((r) => (
                  <button
                    key={r.to}
                    type="button"
                    onClick={() => jump(r.to)}
                    className="flex items-center justify-between rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-2 text-left text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand"
                  >
                    <span className="truncate">{r.label}</span>
                    <span className="font-latin ml-2 shrink-0 text-[10px] text-ink/50">{r.tag}</span>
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
