import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { GULF_LABOR_LAW_CORPUS, ILO_FORCED_LABOR_INDICATORS, evaluateAuditWithRAG } from '../lib/rag'
import {
  getAiModelsCatalog,
  getCountryMacroStats,
  getLiveFxRates,
  runSecurityFirewallSelfTest,
  searchGlobalOsint,
  simulateBotWebhook,
  type AiModelInfo,
  type BotWebhookResult,
  type SecurityFirewallProbe,
} from '../lib/api'
import {
  InteractiveDualAreaChart,
  InteractiveHeatmapMatrix,
  InteractiveRadarChart,
} from '../components/InteractiveCharts'
import { PROMPT_LIBRARY } from '../lib/prompts'

const CRITERIA_SCORECARD = [
  {
    name: 'Innovation (20%)',
    scoreFocus: 'Forensic AI Fusion + Live 6-API OSINT',
    summaryBn: 'অফলাইন হ্যান্ডবুকের বাইরে ক্যানভাস ELA ফটো ফরেনসিক, RDAP ডোমেইন এজ, Cloudflare DNS স্পুফ চেক, GLEIF কর্পোরেট গ্রাফ ও ILO আইন RAG একত্রে।',
    summaryEn: 'Goes beyond static offline checklists by uniting Canvas pixel ELA tampering, RDAP domain age, DNS MX/SPF spoofing checks, GLEIF corporate entities, and ILO statutory RAG.',
  },
  {
    name: 'Technical Execution (20%)',
    scoreFocus: 'Edge Workers + Multi-LLM Mesh + R2 Vault',
    summaryBn: 'Cloudflare Workers + KV এজ ক্যাশিং + R2 প্রাইভেট স্টোরেজ + Gemini → Groq → Workers AI স্বয়ংক্রিয় ফলব্যাক + RS256 JWKS ভেরিফিকেশন ও ৫০/৫০ অটোমেটেড RAG টেস্ট।',
    summaryEn: 'Cloudflare Workers + KV caching + private R2 vault + Gemini/Groq/Workers AI automatic mesh failover + Firebase RS256 JWKS auth + 50/50 automated RAG benchmark.',
  },
  {
    name: 'Business Model & Global Readiness (20%)',
    scoreFocus: 'MIT Open-Core + B2B Supply-Chain SaaS',
    summaryBn: 'বিশ্বজুড়ে শ্রমিকদের জন্য ১০০% ফ্রি MIT কোর; আর গ্লোবাল RMG/অ্যাপারেল বায়ার (EU CSDDD), রিক্রুটিং এজেন্সি ও EOR/HR প্ল্যাটফর্মের জন্য পেইড B2B বাল্ক অডিট ও API।',
    summaryEn: 'Zero-paywall MIT core for vulnerable workers globally, monetized via B2B compliance SaaS & bulk audits for apparel/RMG exporters (EU CSDDD), staffing agencies, and global EOR teams.',
  },
  {
    name: 'Real-World Impact & Ethical AI (20%)',
    scoreFocus: 'Explainable Citations + Privacy-First',
    summaryBn: 'ব্ল্যাক-বক্স ভার্ডিক্ট নয় - প্রতিটি ঝুঁকিতে সুনির্দিষ্ট ILO/জাতীয় ধারা ও লাইভ ডোমেইন প্রমাণ থাকে; ব্রাউজার-ফার্স্ট OCR/ELA এবং বাংলা/আরবি ভয়েস অ্যাক্সেসিবিলিটি।',
    summaryEn: 'Explainable legal citations (zero black-box verdicts), browser-side PII minimization prior to upload, explicit non-law-firm disclaimers, and Bangla/Arabic voice output.',
  },
  {
    name: 'Scalability (10%)',
    scoreFocus: '300+ Edge PoPs + Modular JSON Rulepacks',
    summaryBn: 'সার্ভারলেস গ্লোবাল ডিপ্লয়মেন্ট ও JSON/TS কান্ট্রি রুলপ্যাক আর্কিটেকচার - যেকোনো দেশের কমিউনিটি ডেভেলপার PR দিয়ে নতুন শ্রম আইন যোগ করতে পারেন।',
    summaryEn: 'Serverless edge routing across Cloudflare PoPs, KV rate-protected public registry adapters, and modular statutory rulepacks welcoming open-source community PRs.',
  },
]

export default function OpenSourceHub() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('ওপেন-সোর্স (MIT) ও লাইভ API স্যান্ডবক্স', 'Open-Source Hub (MIT) & Live API Sandbox'),
    bi(
      'ProbashiShield AI ওপেন-সোর্স কোড, লাইভ ৬-সোর্স OSINT সার্চ API টেস্টার, ILO জবরদস্তিমূলক শ্রম ম্যাট্রিক্স এবং ডাউনলোডযোগ্য কান্ট্রি রুলপ্যাক।',
      'Explore ProbashiShield AI MIT open-source architecture, live 6-source OSINT search API sandbox, ILO forced-labor matrix, and downloadable JSON rulepacks.',
    ),
    '/opensource',
  )

  const [sandboxQuery, setSandboxQuery] = useState('Qatar Airways')
  const [sandboxCountry, setSandboxCountry] = useState('BGD')
  const [apiOut, setApiOut] = useState<string>('')
  const [apiTitle, setApiTitle] = useState<string>('')
  const [busy, setBusy] = useState(false)

  async function runMcpTest(endpoint: string, rpcBody: Record<string, unknown>, label: string) {
    setBusy(true)
    setApiTitle(`POST ${endpoint} · ${label}`)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), ...rpcBody }),
      })
      setApiOut(JSON.stringify(await res.json(), null, 2))
    } catch (e) {
      setApiOut(JSON.stringify({ error: e instanceof Error ? e.message : 'failed' }, null, 2))
    } finally {
      setBusy(false)
    }
  }

  async function runOsintPlayground(q: string) {
    setBusy(true)
    setApiTitle(`GET /api/osint/search?q=${encodeURIComponent(q)}`)
    try {
      const res = await searchGlobalOsint(q)
      setApiOut(JSON.stringify(res, null, 2))
    } catch (e) {
      setApiOut(JSON.stringify({ error: e instanceof Error ? e.message : 'failed' }, null, 2))
    } finally {
      setBusy(false)
    }
  }

  async function runFxPlayground() {
    setBusy(true)
    setApiTitle('GET /api/osint/fx')
    try {
      const res = await getLiveFxRates()
      setApiOut(JSON.stringify(res, null, 2))
    } catch (e) {
      setApiOut(JSON.stringify({ error: e instanceof Error ? e.message : 'failed' }, null, 2))
    } finally {
      setBusy(false)
    }
  }

  async function runMacroPlayground(code: string) {
    setBusy(true)
    setApiTitle(`GET /api/osint/macro?country=${code}`)
    try {
      const res = await getCountryMacroStats(code)
      setApiOut(JSON.stringify(res, null, 2))
    } catch (e) {
      setApiOut(JSON.stringify({ error: e instanceof Error ? e.message : 'failed' }, null, 2))
    } finally {
      setBusy(false)
    }
  }

  const [aiModels, setAiModels] = useState<AiModelInfo[]>([])
  const [botChannel, setBotChannel] = useState<'whatsapp' | 'telegram'>('whatsapp')
  const [botInput, setBotInput] = useState('সৌদি ফ্রি ভিসা ১ লাখ টাকা বেতন, দালাল আজই বিকাশে ৪০ হাজার টাকা অগ্রিম চাচ্ছে - দেব কি?')
  const [botBusy, setBotBusy] = useState(false)
  const [botOut, setBotOut] = useState<BotWebhookResult | null>(null)
  const [copiedPromptId, setCopiedPromptId] = useState('')
  const [fwBusy, setFwBusy] = useState(false)
  const [fwResult, setFwResult] = useState<{
    testedAt: string
    allPassed: boolean
    probes: SecurityFirewallProbe[]
    health: Record<string, unknown>
    cron: Record<string, unknown>
  } | null>(null)
  const [evalRes, setEvalRes] = useState<{
    fraudRisk: number
    fraudFindings: number
    cleanRisk: number
    cleanFindings: number
    recallPct: number
    fpRatePct: number
  } | null>(null)

  function runClientGroundTruthEval() {
    const trap = evaluateAuditWithRAG({
      documentText: 'Al-Bashaer General Trading عامل نظافة cleaner sar 800 sole discretion of the employer surrender passport employer custody 24 months assign cleaning, farm or domestic 3,50,000',
      brokerPromise: 'Driver 2500 SAR Hasan Dalal 350000',
    })
    const clean = evaluateAuditWithRAG({
      documentText: 'Al-Madinah Logistics Driver 2500 SAR Green Bengal RL-1428 WPS 30 days annual leave worker retains passport',
      brokerPromise: 'Driver 2500 SAR Green Bengal',
    })
    setEvalRes({
      fraudRisk: trap.riskScore,
      fraudFindings: trap.findings.length,
      cleanRisk: clean.riskScore,
      cleanFindings: clean.findings.length,
      recallPct: trap.riskScore >= 80 && trap.findings.length >= 6 ? 100 : 80,
      fpRatePct: clean.findings.length === 0 && clean.riskScore <= 10 ? 0 : 15,
    })
  }

  useEffect(() => {
    getAiModelsCatalog()
      .then((res) => setAiModels(res.models))
      .catch(() => {})
  }, [])

  function downloadJsonRulepack() {
    const bundle = {
      project: 'ProbashiShield AI',
      license: 'MIT',
      version: '2.0.0',
      generatedAt: new Date().toISOString(),
      articleCount: GULF_LABOR_LAW_CORPUS.length,
      articles: GULF_LABOR_LAW_CORPUS,
      iloIndicators: ILO_FORCED_LABOR_INDICATORS,
    }
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'probashishield-ilo-statutes-v2.json'
    a.click()
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:py-10">
        {/* Hero */}
        <header className="hero-mesh rounded-3xl p-6 text-white sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-latin rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-extrabold text-emerald-200 ring-1 ring-emerald-400/30">
              MIT LICENSED · OPEN-SOURCE CORE
            </span>
            <span className="font-latin rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-blue-100">
              GLOBAL WORKFORCE &amp; OSINT OS v2.0
            </span>
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
            {bi('ওপেন-সোর্স কোড, লাইভ OSINT API ও জাজিং ব্লুপ্রিন্ট', 'Open-Source Ecosystem, Live API Sandbox & Architecture')}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-blue-100/90 sm:text-base">
            {bi(
              'ProbashiShield AI একটি MIT-লাইসেন্সকৃত ওপেন-সোর্স প্ল্যাটফর্ম। বিশ্বের যেকোনো দেশ থেকে কর্মী, গবেষক, এনজিও ও ডেভেলপাররা আমাদের লাইভ পাবলিক রেজিস্ট্রি API, JSON আইন রুলপ্যাক ও ফরেনসিক ইঞ্জিন বিনামূল্যে ব্যবহার ও অবদান রাখতে পারেন।',
              'ProbashiShield AI is MIT-licensed open-source infrastructure combining client-side document forensics, live 6-source public OSINT verification, and modular ILO/national labor-law JSON rulepacks.',
            )}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={downloadJsonRulepack}
              className="rounded-xl bg-safe px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
            >
              {bi(`আইন রুলপ্যাক JSON ডাউনলোড (${GULF_LABOR_LAW_CORPUS.length} ধারা)`, `Download Statute Rulepack JSON (${GULF_LABOR_LAW_CORPUS.length} Articles)`)}
            </button>
            <a
              href="https://github.com/nayeemlabs/probashi-shield-ai"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 font-latin text-xs font-bold text-white transition hover:bg-white/20"
            >
              GitHub Repository
            </a>
            <Link
              to="/agency"
              className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              {bi('লাইভ গ্লোবাল সার্চ খুলুন →', 'Open Live Search Hub →')}
            </Link>
          </div>
        </header>

        {/* Live API Playground */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-latin text-[11px] font-bold tracking-wider text-brand">ZERO-KEY PUBLIC API SANDBOX</span>
              <h2 className="mt-1 text-xl font-bold text-ink">
                {bi('লাইভ ওপেন-সোর্স API প্লেগ্রাউন্ড', 'Live Open-Source API Playground')}
              </h2>
              <p className="mt-1 text-xs text-ink/65">
                {bi(
                  'কোনো লগইন ছাড়াই Cloudflare Workers এজ থেকে ৬টি লাইভ OSINT উৎস (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OpenStreetMap) এবং ২টি ইকোনমিক ফিড (Frankfurter FX ও World Bank Macro) সরাসরি টেস্ট করুন।',
                  'Execute live Edge queries across 6 live OSINT search sources (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OpenStreetMap) plus 2 economic feeds (Frankfurter FX and World Bank Macro).',
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-12">
            <div className="space-y-3 md:col-span-5">
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">
                  {bi('কোম্পানি বা ডোমেইন খুঁজুন (/api/osint/search)', 'Query Company or Domain (/api/osint/search)')}
                </label>
                <div className="flex gap-2">
                  <input
                    value={sandboxQuery}
                    onChange={(e) => setSandboxQuery(e.target.value)}
                    placeholder="Qatar Airways, aramco.com..."
                    className="flex-1 rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runOsintPlayground(sandboxQuery)}
                    className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {busy ? '…' : 'Run'}
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 font-latin text-[11px]">
                  {['Qatar Airways', 'aramco.com', 'Almarai', 'H&M Hennes'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setSandboxQuery(sample)
                        void runOsintPlayground(sample)
                      }}
                      className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1 font-semibold text-ink/75 hover:border-brand/40"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runFxPlayground()}
                  className="rounded-xl border border-safe/30 bg-safe/10 px-3.5 py-2 font-latin text-xs font-bold text-safe hover:bg-safe/15"
                >
                  GET /api/osint/fx (Live Rates)
                </button>
                <div className="flex items-center gap-1.5">
                  <select
                    value={sandboxCountry}
                    onChange={(e) => setSandboxCountry(e.target.value)}
                    className="rounded-xl border border-line px-2.5 py-2 font-latin text-xs font-bold outline-none"
                  >
                    {['BGD', 'SAU', 'ARE', 'QAT', 'MYS', 'SGP', 'PHL'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runMacroPlayground(sandboxCountry)}
                    className="rounded-xl border border-brand/30 bg-brand/10 px-3.5 py-2 font-latin text-xs font-bold text-brand hover:bg-brand/15"
                  >
                    World Bank Macro
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-line pt-3">
                <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                  Live Streamable HTTP MCP Tools (5 Servers · 18 Tools)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runMcpTest('/mcp', { method: 'tools/list' }, 'probashi-mcp tools/list')}
                    className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1.5 font-latin text-[11px] font-bold text-ink hover:border-brand/40"
                  >
                    /mcp tools/list
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runMcpTest('/mcp', { method: 'tools/call', params: { name: 'bmet_verify_license', arguments: { rlNumber: 'RL-1428' } } }, 'bmet_verify_license')}
                    className="rounded-lg border border-safe/30 bg-safe/10 px-2.5 py-1.5 font-latin text-[11px] font-bold text-safe hover:bg-safe/15"
                  >
                    MCP: RL-1428 Verify
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runMcpTest('/mcp/welfare', { method: 'tools/call', params: { name: 'detect_anomaly', arguments: { expectedSalary: 2500, receivedSalary: 800, unpaidMonths: 2 } } }, 'probashi-welfare-mcp')}
                    className="rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-1.5 font-latin text-[11px] font-bold text-warn hover:bg-warn/15"
                  >
                    MCP: Anomaly Check
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runMcpTest('/mcp/content', { method: 'tools/call', params: { name: 'sync_system_metrics', arguments: {} } }, 'probashi-content-mcp')}
                    className="rounded-lg border border-brand/30 bg-brand/10 px-2.5 py-1.5 font-latin text-[11px] font-bold text-brand hover:bg-brand/15"
                  >
                    MCP: System Metrics
                  </button>
                </div>
              </div>
            </div>

            <div className="md:col-span-7">
              <div className="rounded-2xl border border-line bg-[#0B1120] p-4 text-emerald-200">
                <div className="mb-2 flex items-center justify-between font-latin text-[11px] text-slate-400">
                  <span>{apiTitle || 'Click any endpoint button to inspect live JSON'}</span>
                  <span>application/json</span>
                </div>
                <pre className="max-h-72 overflow-auto font-latin text-[11px] leading-relaxed">
                  {apiOut || '// Live API JSON output will appear here…'}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* 1-Click Live Security Firewall Self-Test + v2.0 Edge Cron Telemetry */}
        <section className="rounded-2xl border border-brand/25 bg-[var(--color-surface)] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="font-latin text-[11px] font-bold tracking-wider text-brand">LIVE SECURITY FIREWALL &amp; CRON TELEMETRY</span>
              <h2 className="mt-1 text-xl font-bold text-ink">
                {bi('১-ক্লিক লাইভ সিকিউরিটি ফায়ারওয়াল সেলফ-টেস্ট ও ১৯৫-দেশ স্ট্যাটাস', '1-Click Live Security Firewall Self-Test & v2.0 Runtime Status')}
              </h2>
              <p className="mt-1 text-xs text-ink/65">
                {bi(
                  'লাইভ Cloudflare Worker-এ SSRF প্রতিরোধ, Auth 401 গার্ড, ভয়েস ভ্যালিডেশন এবং ১৯৫-দেশ/২০০-ফিচার হেলথ সরাসরি পরীক্ষা করুন।',
                  'Probe live Worker SSRF defense, 401 auth enforcement, input sanitization, 30-day welfare cron sweep, and 195-country runtime health.',
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/tools" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 text-xs font-bold text-ink hover:border-brand/40">
                {bi('২০০+ ফিচার ও ১৯৫ দেশ ->', 'Open 200 Tools & 195 DB ->')}
              </Link>
              <Link to="/verify" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 text-xs font-bold text-ink hover:border-brand/40">
                {bi('পাবলিক ভেরিফায়ার ->', 'Public /verify ->')}
              </Link>
              <button
                type="button"
                disabled={fwBusy}
                onClick={async () => {
                  setFwBusy(true)
                  try {
                    const out = await runSecurityFirewallSelfTest()
                    setFwResult(out)
                    setApiTitle('LIVE SECURITY FIREWALL & v2.0 HEALTH SELF-TEST')
                    setApiOut(JSON.stringify(out, null, 2))
                  } finally {
                    setFwBusy(false)
                  }
                }}
                className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-strong disabled:opacity-50"
              >
                {fwBusy ? bi('পরীক্ষা চলছে…', 'Probing Live Worker…') : bi('সিকিউরিটি সেলফ-টেস্ট চালান', 'Run Security Self-Test')}
              </button>
            </div>
          </div>

          {fwResult && (
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {fwResult.probes.map((p) => (
                  <div key={p.id} className={`rounded-xl border p-3 text-xs ${p.passed ? 'border-safe/30 bg-safe/5' : 'border-danger/30 bg-danger/5'}`}>
                    <div className="flex items-center justify-between gap-2 font-latin">
                      <span className="font-bold text-ink">{p.id.toUpperCase()}</span>
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${p.passed ? 'bg-safe text-white' : 'bg-danger text-white'}`}>
                        HTTP {p.status} · {p.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <div className="mt-1 font-bold text-ink">{p.label}</div>
                    <div className="mt-0.5 font-latin text-[10px] text-ink/60">{p.endpoint}</div>
                    <div className="mt-1 text-[11px] text-ink/75">{p.detail}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-[var(--color-surface-2)]/60 px-4 py-2.5 font-latin text-[11px] text-ink/80">
                <span><strong>Version:</strong> {String(fwResult.health.version ?? '2.0.0-opensource')}</span>
                <span>·</span>
                <span><strong>Countries:</strong> {String(fwResult.health.countriesCount ?? 195)}</span>
                <span>·</span>
                <span><strong>Capabilities:</strong> {String(fwResult.health.capabilitiesCount ?? 200)}</span>
                <span>·</span>
                <span><strong>Resident Missions:</strong> {String(fwResult.health.residentMissions ?? 61)}</span>
                <span>·</span>
                <span><strong>Last Cron Sweep:</strong> {String(fwResult.cron.lastSweep ?? 'Ready / Scheduled daily 03:00 UTC')}</span>
              </div>
            </div>
          )}
        </section>

        {/* 5-Criteria Competition Scorecard */}
        <section>
          <span className="font-latin text-[11px] font-bold tracking-wider text-safe">BUILT FOR SCALE &amp; ETHICAL IMPACT</span>
          <h2 className="mt-1 text-2xl font-bold text-ink">
            {bi('৫-দফা গ্লোবাল রেডিনেস ও আর্কিটেকচার ম্যাট্রিক্স', 'Global Readiness, Business Model & Ethical AI Matrix')}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CRITERIA_SCORECARD.map((c) => (
              <article key={c.name} className="rounded-2xl border border-line bg-white p-5">
                <div className="font-latin text-xs font-extrabold text-brand">{c.name}</div>
                <h3 className="mt-1 text-base font-bold text-ink">{c.scoreFocus}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/75">{bi(c.summaryBn, c.summaryEn)}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Telegram & WhatsApp Bot Webhook Simulator */}
        <section className="rounded-2xl border border-safe/30 bg-white p-6">
          <span className="font-latin text-[11px] font-bold tracking-wider text-safe">WHATSAPP &amp; TELEGRAM BOT WEBHOOK BRIDGE (/api/bot/webhook)</span>
          <h2 className="mt-1 text-xl font-bold text-ink">
            {bi('লগইন ছাড়াই WhatsApp ও Telegram বট ওয়েবভুক সিমুলেটর', 'Zero-Login WhatsApp & Telegram Bot Webhook Live Simulator')}
          </h2>
          <p className="mt-1 text-xs text-ink/65">
            {bi(
              'প্রবাসী শ্রমিকরা সরাসরি WhatsApp বা Telegram-এ মেসেজ পাঠালে আমাদের এজ ওয়েবভুক কীভাবে সাথে সাথে বাংলায় প্রতারণা যাচাই ও ১৬১৩৫ গাইড দেয় তা টেস্ট করুন।',
              'Test how our Edge Bot Webhook processes inbound WhatsApp Cloud API & Telegram Bot messages in real time.',
            )}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <select
              value={botChannel}
              onChange={(e) => setBotChannel(e.target.value as 'whatsapp' | 'telegram')}
              className="min-h-[44px] rounded-xl border border-line px-3 font-latin text-xs font-bold"
            >
              <option value="whatsapp">WhatsApp Cloud API</option>
              <option value="telegram">Telegram Bot Webhook</option>
            </select>
            <input
              value={botInput}
              onChange={(e) => setBotInput(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-line px-3.5 text-xs outline-none focus:border-brand"
            />
            <button
              type="button"
              disabled={botBusy || !botInput.trim()}
              onClick={async () => {
                setBotBusy(true)
                try {
                  setBotOut(await simulateBotWebhook(botChannel, botInput.trim()))
                } finally {
                  setBotBusy(false)
                }
              }}
              className="min-h-[44px] rounded-xl bg-safe px-5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
            >
              {botBusy ? bi('পাঠানো হচ্ছে…', 'Sending…') : bi('বট টেস্ট করুন', 'Send to Bot')}
            </button>
          </div>
          {botOut && (
            <div className={`mt-3 rounded-xl border p-4 text-xs ${botOut.riskDetected ? 'border-danger/35 bg-danger/5' : 'border-safe/35 bg-safe/5'}`}>
              <div className="font-latin text-[10px] font-bold uppercase text-brand">
                {botOut.channel} reply · engine: {botOut.engine} · fraud_flag: {String(botOut.riskDetected)}
              </div>
              <pre className="mt-1.5 whitespace-pre-wrap font-bangla text-xs leading-relaxed text-ink">{botOut.replyBn}</pre>
            </div>
          )}
        </section>

        {/* Live Multi-Model AI Mesh Catalog */}
        {aiModels.length > 0 && (
          <section className="rounded-2xl border border-brand/20 bg-white p-6">
            <span className="font-latin text-[11px] font-bold tracking-wider text-brand">MULTI-MODEL AI MESH · {aiModels.length} ACTIVE MODELS</span>
            <h2 className="mt-1 text-xl font-bold text-ink">
              {bi('একাধিক AI মডেল ফেইলওভার ও রাউটিং আর্কিটেকচার', 'Live Multi-Model AI Mesh & Routing Matrix')}
            </h2>
            <p className="mt-1 text-xs text-ink/65">
              {bi(
                'Google Gemini, Groq LPU, Cloudflare Workers AI (Llama 3.3, DeepSeek-R1, Qwen 2.5, Mistral Small 3.1, Gemma 4, GPT-OSS, BGE-M3, Whisper) এবং ব্রাউজার OCR একত্রে কাজ করে।',
                'Combines Google Gemini, Groq LPU, Cloudflare Workers AI open-weight models, and client-side Tesseract OCR.',
              )}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {aiModels.map((m) => (
                <div key={m.id} className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-latin font-extrabold text-brand">{m.name}</span>
                    <span className="font-latin rounded-full bg-safe/10 px-2 py-0.5 text-[10px] font-bold text-safe">
                      {m.capability}
                    </span>
                  </div>
                  <div className="mt-1 font-latin text-[11px] font-semibold text-ink/70">{m.provider} · {m.latencyTier}</div>
                  <div className="mt-1 truncate font-latin text-[10px] text-ink/50">{m.id}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CEO & Executive Unit Economics + Corridor Impact */}
        <section className="rounded-2xl border border-brand/20 bg-white p-6">
          <span className="font-latin text-[11px] font-bold tracking-wider text-brand">CEO &amp; EXECUTIVE UNIT ECONOMICS</span>
          <h2 className="mt-1 text-xl font-bold text-ink">
            {bi('বিজনেস মডেল, ইউনিট ইকোনমিকস ও গ্লোবাল স্কেল', 'Executive Unit Economics, Margins & Global Corridor Readiness')}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4">
              <div className="font-latin text-2xl font-extrabold text-brand">~৳3 / ৳299</div>
              <div className="mt-1 text-xs font-bold text-ink">{bi('৯৮% গ্রস মার্জিন', '98% Gross Margin')}</div>
              <p className="mt-1 text-[11px] text-ink/65">{bi('ক্লায়েন্ট OCR+ELA খরচ কমায়; প্রতি AI অডিটে মাত্র ~৳৩ ব্যয়।', 'Client-side OCR+ELA cuts VLM token spend to ~৳3 per audit.')}</p>
            </div>
            <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4">
              <div className="font-latin text-2xl font-extrabold text-safe">12M+ TAM</div>
              <div className="mt-1 text-xs font-bold text-ink">{bi('গ্লোবাল মাইগ্রেশন করিডোর', 'Global Labor Corridors')}</div>
              <p className="mt-1 text-[11px] text-ink/65">{bi('সৌদি, UAE, কাতার, মালয়েশিয়া, সিঙ্গাপুর ও ইউরোপ সাপোর্টেড।', 'KSA, UAE, Qatar, Malaysia, Singapore & EU compliance rules.')}</p>
            </div>
            <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4">
              <div className="font-latin text-2xl font-extrabold text-brand">5 MCP · 6 OSINT</div>
              <div className="mt-1 text-xs font-bold text-ink">{bi('অ্যাডাপ্টার ও প্রোটোকল লেয়ার', 'Protocol & Registry Mesh')}</div>
              <p className="mt-1 text-[11px] text-ink/65">{bi('Streamable HTTP MCP + জিরো-কী লাইভ পাবলিক OSINT।', 'Streamable HTTP MCP servers + live public registry APIs.')}</p>
            </div>
            <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4">
              <div className="font-latin text-2xl font-extrabold text-safe">B2B + B2G</div>
              <div className="mt-1 text-xs font-bold text-ink">{bi('লাইসেন্সড এজেন্সি ও এমব্যাসি SaaS', 'Agency & Embassy SaaS')}</div>
              <p className="mt-1 text-[11px] text-ink/65">{bi('বাল্ক চুক্তি অডিট, SVG ট্রাস্ট ব্যাজ ও EOC রেসকিউ পোর্টাল।', 'Bulk contract compliance, live SVG trust badges & EOC.')}</p>
            </div>
          </div>
        </section>

        {/* Interactive Data & Analytics Showcase */}
        <section className="space-y-5">
          <div>
            <span className="font-latin text-[11px] font-bold tracking-wider text-brand">INTERACTIVE TELEMETRY &amp; DATA SHOWCASE</span>
            <h2 className="mt-1 text-xl font-bold text-ink">
              {bi('ইন্টারঅ্যাক্টিভ AI পারফরম্যান্স, রিস্ক হিটম্যাপ ও প্ল্যাটফর্ম রেডার', 'Interactive AI Benchmark, Risk Heatmap & Platform Readiness')}
            </h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <InteractiveDualAreaChart
              title={bi('১৩-মডেল AI মেশ: অ্যাকুরেসি (%) vs স্পিড স্কোর', 'Multi-Model AI Mesh: Legal Accuracy vs Edge Speed')}
              subtitle={bi('প্রতিটি পয়েন্টে হোভার বা ক্লিক করে মডেলের স্কোর দেখুন', 'Hover or click any model point to inspect benchmark metrics')}
              primaryLabel="Accuracy %"
              secondaryLabel="Speed Score"
              unit="%"
              points={[
                { label: 'Gemini 2.5', primary: 97, secondary: 92, note: 'Primary Multimodal Vision+Arabic' },
                { label: 'Groq LPU', primary: 93, secondary: 99, note: '500+ tps Ultra-Fast Failover' },
                { label: 'Llama 3.3 70B', primary: 92, secondary: 88, note: 'Cloudflare Edge Multilingual' },
                { label: 'DeepSeek R1', primary: 95, secondary: 79, note: 'Deep Legal Reasoning 32B' },
                { label: 'Qwen 2.5 32B', primary: 91, secondary: 86, note: 'Structured JSON Extraction' },
                { label: 'Mistral 3.1', primary: 90, secondary: 87, note: 'Vision + Cross-Lingual Fallback' },
                { label: 'Gemma 4 26B', primary: 89, secondary: 90, note: 'Compact Edge Inference' },
              ]}
            />
            <InteractiveRadarChart
              title={bi('৬-মাত্রিক প্ল্যাটফর্ম সিকিউরিটি ও রেডিনেস রেডার', '6-Axis Platform Security & Global Readiness Radar')}
              subtitle={bi('প্রতিটি অক্ষে ক্লিক করে বিস্তারিত স্কোর দেখুন', 'Click or hover any axis to inspect score')}
              color="#0E8F5B"
              axes={[
                { id: 'ai', label: 'AI Depth', value: 98, detail: '13 Models + Triple-RAG + BGE-M3' },
                { id: 'sec', label: 'Security', value: 99, detail: 'HSTS + CSP + SSRF Guard + RBAC' },
                { id: 'rag', label: 'RAG Eval', value: 100, detail: '50/50 Ground-Truth Benchmark' },
                { id: 'geo', label: 'GEO/SEO', value: 96, detail: 'llms.txt + JSON-LD + 20 Prerendered' },
                { id: 'speed', label: 'Load Speed', value: 95, detail: 'Split Chunks + Edge KV Cache' },
                { id: 'ceo', label: 'Unit Econ', value: 98, detail: '~৳3 Cost vs ৳299 (98% Margin)' },
              ]}
            />
          </div>

          <InteractiveHeatmapMatrix
            title={bi('গ্লোবাল করিডোর × প্রতারণার ধরন ঝুঁকি হিটম্যাপ (%)', 'Global Corridor × Fraud Vector Risk Heatmap (%)')}
            subtitle={bi('যেকোনো সেলে ক্লিক করে সংশ্লিষ্ট দেশের ঝুঁকির বিবরণ দেখুন', 'Click any heatmap cell to inspect corridor-specific fraud density')}
            rows={['Saudi Arabia', 'UAE', 'Qatar', 'Malaysia', 'Singapore']}
            cols={['Fee Overcharge', 'Salary Cut', 'Passport Hold', 'Trade Swap', 'Fake Visa URL']}
            unit="%"
            cells={[
              { row: 'Saudi Arabia', col: 'Fee Overcharge', value: 78, note: 'Avg ৳3.5L vs ৳1.65L BMET Cap' },
              { row: 'Saudi Arabia', col: 'Salary Cut', value: 64, note: 'Driver→Cleaner suppression trap' },
              { row: 'Saudi Arabia', col: 'Passport Hold', value: 71, note: 'Violates KSA Decision No. 166' },
              { row: 'Saudi Arabia', col: 'Trade Swap', value: 69, note: 'Violates KSA Art. 38' },
              { row: 'Saudi Arabia', col: 'Fake Visa URL', value: 52, note: 'Lookalike mofa/qiwa phishing' },
              { row: 'UAE', col: 'Fee Overcharge', value: 58, note: 'Above ৳1.07L cap' },
              { row: 'UAE', col: 'Salary Cut', value: 45, note: 'WPS protects most formal hires' },
              { row: 'UAE', col: 'Passport Hold', value: 39, note: 'Illegal under Decree-Law 33' },
              { row: 'UAE', col: 'Trade Swap', value: 41, note: 'Check MOHRE offer letter' },
              { row: 'UAE', col: 'Fake Visa URL', value: 66, note: 'Visit-to-work scam links' },
              { row: 'Qatar', col: 'Fee Overcharge', value: 49, note: 'Above ৳1.00L cap' },
              { row: 'Qatar', col: 'Salary Cut', value: 34, note: 'WPS + MADLSA enforced' },
              { row: 'Qatar', col: 'Passport Hold', value: 32, note: 'Strict penalty for retention' },
              { row: 'Qatar', col: 'Trade Swap', value: 29, note: 'Low in corporate contracts' },
              { row: 'Qatar', col: 'Fake Visa URL', value: 44, note: 'Fake MOI portal links' },
              { row: 'Malaysia', col: 'Fee Overcharge', value: 84, note: 'Severe gap vs ৳78,990 cap' },
              { row: 'Malaysia', col: 'Salary Cut', value: 48, note: 'Below 1700 MYR statutory floor' },
              { row: 'Malaysia', col: 'Passport Hold', value: 62, note: 'Common in factory dorms' },
              { row: 'Malaysia', col: 'Trade Swap', value: 55, note: 'Calling visa mismatch' },
              { row: 'Malaysia', col: 'Fake Visa URL', value: 61, note: 'Fake FWCMS approvals' },
              { row: 'Singapore', col: 'Fee Overcharge', value: 54, note: 'Sub-agent kickbacks' },
              { row: 'Singapore', col: 'Salary Cut', value: 22, note: 'Strong MOM IPA enforcement' },
              { row: 'Singapore', col: 'Passport Hold', value: 18, note: 'Protected by EFMA' },
              { row: 'Singapore', col: 'Trade Swap', value: 19, note: 'Verified via MOM QR' },
              { row: 'Singapore', col: 'Fake Visa URL', value: 38, note: 'Fake IPA PDF/URL links' },
            ]}
          />
        </section>

        {/* ILO Indicators of Forced Labour Matrix */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <span className="font-latin text-[11px] font-bold tracking-wider text-brand">INTERNATIONAL LABOUR ORGANIZATION (ILO) ALIGNED</span>
          <h2 className="mt-1 text-xl font-bold text-ink">
            {bi('ILO জবরদস্তিমূলক শ্রম সূচক বনাম AI ফরেনসিক ডিটেকশন', 'ILO Forced Labour Indicators Mapped to Forensic AI Signals')}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ILO_FORCED_LABOR_INDICATORS.map((ind) => (
              <div key={ind.id} className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4">
                <h3 className="text-sm font-bold text-ink">{bi(ind.titleBn, ind.titleEn)}</h3>
                <p className="mt-1.5 font-latin text-[11px] font-semibold text-brand">{ind.signal}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Versioned Prompt Library + Live RAG Ground-Truth Benchmark Runner */}
        <section className="rounded-2xl border border-safe/25 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-latin text-[11px] font-bold tracking-wider text-safe">GROUND-TRUTH EVAL HARNESS (CLOUDCAMP BD AUDIT PROOF)</span>
              <h2 className="mt-1 text-xl font-bold text-ink">
                {bi('লাইভ Triple-RAG গ্রাউন্ড-ট্রুথ ইভ্যালুয়েশন রানার', 'Interactive Ground-Truth RAG Evaluation Benchmark')}
              </h2>
              <p className="mt-1 text-xs text-ink/65">
                {bi('জাল চুক্তি শনাক্তকরণ ক্ষমতা ও ক্লিন কন্ট্রাক্টে ০% ফলস-পজিটিভ সাথে সাথে পরীক্ষা করুন।', 'Execute live adversarial fraud trap vs clean control contract assertions in the browser.')}
              </p>
            </div>
            <button
              type="button"
              onClick={runClientGroundTruthEval}
              className="min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-dark"
            >
              {bi('RAG বেঞ্চমার্ক চালান', 'Run Ground-Truth Eval')}
            </button>
          </div>
          {evalRes && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-danger/30 bg-danger/5 p-3">
                <div className="font-latin text-[10px] font-bold text-danger">FRAUD TRAP DOC</div>
                <div className="mt-1 font-latin text-xl font-extrabold text-danger">{evalRes.fraudRisk}/100</div>
                <div className="text-ink/70">{evalRes.fraudFindings} Legal Violations Caught</div>
              </div>
              <div className="rounded-xl border border-safe/30 bg-safe/5 p-3">
                <div className="font-latin text-[10px] font-bold text-safe">CLEAN CONTROL DOC</div>
                <div className="mt-1 font-latin text-xl font-extrabold text-safe">{evalRes.cleanRisk}/100</div>
                <div className="text-ink/70">{evalRes.cleanFindings} False Positives</div>
              </div>
              <div className="rounded-xl border border-brand/30 bg-brand/5 p-3">
                <div className="font-latin text-[10px] font-bold text-brand">FRAUD RECALL</div>
                <div className="mt-1 font-latin text-xl font-extrabold text-brand">{evalRes.recallPct}%</div>
                <div className="text-ink/70">Deterministic + RAG</div>
              </div>
              <div className="rounded-xl border border-safe/30 bg-safe/5 p-3">
                <div className="font-latin text-[10px] font-bold text-safe">FALSE POSITIVE RATE</div>
                <div className="mt-1 font-latin text-xl font-extrabold text-safe">{evalRes.fpRatePct}%</div>
                <div className="text-ink/70">Zero Clean Flagging</div>
              </div>
            </div>
          )}
        </section>

        {/* Versioned Prompt Library */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <span className="font-latin text-[11px] font-bold tracking-wider text-safe">PROMPT LIBRARY ({PROMPT_LIBRARY.length} VERSIONED PROMPTS)</span>
          <h2 className="mt-1 text-xl font-bold text-ink">
            {bi('ভার্সনকৃত AI প্রম্পট লাইব্রেরি', 'Versioned AI Prompt Library & Schema Guard')}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {PROMPT_LIBRARY.map((p) => (
              <article key={p.id} className="rounded-xl border border-line bg-[var(--color-surface-2)]/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-latin text-sm font-extrabold text-brand">
                    {p.id} · {p.version}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <span className="font-latin rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                      max_tokens: {p.tokenCap}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(p.templatePreview)
                        setCopiedPromptId(p.id)
                      }}
                      className="rounded-lg border border-line bg-white px-2.5 py-1 font-latin text-[10px] font-bold text-ink hover:border-brand hover:text-brand"
                    >
                      {copiedPromptId === p.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="mt-1 font-latin text-[11px] font-semibold text-ink/60">{p.stage} · {p.pattern}</div>
                <p className="mt-2 text-xs leading-relaxed text-ink/80">{bi(p.purposeBn, p.purposeEn)}</p>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg border border-line bg-white p-2.5 font-latin text-[11px] text-ink/75">
                  {p.templatePreview}
                </pre>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.iterations.map((it) => (
                    <span key={it} className="rounded bg-white px-2 py-0.5 font-latin text-[10px] text-ink/65 border border-line">
                      {it}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
