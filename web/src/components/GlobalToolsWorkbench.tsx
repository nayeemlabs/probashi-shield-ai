import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'
import { speakText } from '../lib/tts'
import {
  fetchAllCapabilities,
  fetchGlobalCountries,
  runCapabilityTool,
  type CapabilityDefRow,
  type CapabilityRunResult,
  type GlobalCountryRow,
} from '../lib/api'

const PILLAR_SHORT_LABELS: Array<{ id: string; bn: string; en: string }> = [
  { id: 'ALL', bn: 'সব ২০০টি', en: 'All 200' },
  { id: 'p1_global', bn: 'P1. ১৯৫ দেশ ও দূতাবাস', en: 'P1. 195 Countries & Missions' },
  { id: 'p2_agency', bn: 'P2. এজেন্সি ও OSINT', en: 'P2. Agency & OSINT' },
  { id: 'p3_audit', bn: 'P3. চুক্তি AI ফরেনসিক', en: 'P3. Contract Forensics' },
  { id: 'p4_legal', bn: 'P4. গ্লোবাল শ্রম আইন', en: 'P4. Labor Law RAG' },
  { id: 'p5_fintech', bn: 'P5. এসক্রো ও রেমিট্যান্স', en: 'P5. Escrow & Remittance' },
  { id: 'p6_jobs_vc', bn: 'P6. চাকরি ও ডিজিটাল ওয়ালেট', en: 'P6. Direct Jobs & Wallet' },
  { id: 'p7_family_sos', bn: 'P7. পরিবার ও জরুরি SOS', en: 'P7. Family & Crisis SOS' },
  { id: 'p8_health_doc', bn: 'P8. পাসপোর্ট MRZ ও হেলথ', en: 'P8. Passport MRZ & Medical' },
  { id: 'p9_voice_bot', bn: 'P9. ভয়েস ও বট হটলাইন', en: 'P9. Voice AI & Bots' },
  { id: 'p10_b2b_gov', bn: 'P10. B2B API ও সিকিউরিটি', en: 'P10. B2B SaaS & Security' },
]

export function GlobalToolsWorkbench({ embedded = false }: { embedded?: boolean }) {
  const { bi, lang } = usePrefs()
  const [params] = useSearchParams()
  const initialTab = params.get('tab') === 'countries' ? 'countries' : 'features'
  const initialPillar = params.get('pillar') || 'p1_global'
  const [viewMode, setViewMode] = useState<'features' | 'countries'>(initialTab)
  const [caps, setCaps] = useState<CapabilityDefRow[]>([])
  const [pillar, setPillar] = useState(initialPillar)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<CapabilityDefRow | null>(null)
  const [toolInput, setToolInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [runOut, setRunOut] = useState<CapabilityRunResult | null>(null)
  const [err, setErr] = useState('')

  const [countries, setCountries] = useState<GlobalCountryRow[]>([])
  const [countryRegion, setCountryRegion] = useState('ALL')
  const [countryQ, setCountryQ] = useState('')
  const [countrySummary, setCountrySummary] = useState<{ totalCountries: number; residentBangladeshMissions: number; concurrentMissions: number } | null>(null)

  useEffect(() => {
    let active = true
    fetchAllCapabilities('ALL', '')
      .then((res) => {
        if (!active) return
        setCaps(res.capabilities)
        const firstInPillar =
          initialPillar === 'ALL'
            ? res.capabilities[0]
            : res.capabilities.find((c) => c.pillarId === initialPillar) ?? res.capabilities[0]
        if (firstInPillar) {
          setSelected(firstInPillar)
          setToolInput(firstInPillar.sampleInput)
        }
      })
      .catch(() => {
        if (active) setErr(bi('টুল তালিকা লোড করা যায়নি।', 'Failed to load 200-feature registry.'))
      })

    fetchGlobalCountries('ALL', '')
      .then((res) => {
        if (!active) return
        setCountries(res.countries)
        setCountrySummary(res.summary)
      })
      .catch(() => {})
    return () => { active = false }
  }, [bi, initialPillar])

  const visibleCaps = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return caps.filter((c) => {
      if (pillar !== 'ALL' && c.pillarId !== pillar) return false
      if (nq && !`#${c.num} ${c.nameBn} ${c.nameEn} ${c.descBn} ${c.descEn}`.toLowerCase().includes(nq)) return false
      return true
    })
  }, [caps, pillar, q])

  const visibleCountries = useMemo(() => {
    const r = countryRegion.toLowerCase()
    const cq = countryQ.trim().toLowerCase()
    return countries.filter((c) => {
      if (r !== 'all' && c.region.toLowerCase() !== r && !c.region.toLowerCase().includes(r)) return false
      if (cq && !`${c.nameEn} ${c.iso2} ${c.currency} ${c.bangladeshMission.station}`.toLowerCase().includes(cq)) return false
      return true
    })
  }, [countries, countryRegion, countryQ])

  async function runDirect(target: CapabilityDefRow, overrideInput?: string) {
    if (busy) return
    setBusy(true); setErr('')
    const payload = overrideInput !== undefined ? overrideInput : target.sampleInput
    try {
      setRunOut(await runCapabilityTool(target.id, payload))
    } catch {
      setErr(bi('টুল চালানো যায়নি, পুনরায় চেষ্টা করুন।', 'Execution failed, please retry.'))
    } finally {
      setBusy(false)
    }
  }

  function executeForm(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    void runDirect(selected, toolInput)
  }

  return (
    <div id="global-workbench" className="space-y-6">
      {/* Top Workbench Banner & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand/25 bg-[var(--color-surface)] p-5 shadow-xs sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-latin text-[11px] font-extrabold uppercase tracking-wider">
            <span className="rounded-full bg-brand/10 px-3 py-1 text-brand">
              {caps.length || 200} LIVE EXECUTABLE FEATURES
            </span>
            <span className="rounded-full bg-safe/10 px-3 py-1 text-safe">
              {countrySummary?.totalCountries ?? 195} COUNTRIES · {countrySummary?.residentBangladeshMissions ?? 61} RESIDENT BD MISSIONS
            </span>
          </div>
          <h2 className="font-display mt-2 text-xl font-extrabold text-ink sm:text-2xl">
            {bi('প্রবাসীশিল্ড v2.0: ২০০টি ইন্টারেক্টিভ ফিচার ও ১৯৫ দেশের ডাটাবেজ', 'ProbashiShield v2.0: 200 Interactive Features & 195-Country Database')}
          </h2>
          <p className="mt-1 text-xs text-ink/65 sm:text-sm">
            {bi(
              'যেকোনো ফিচারে ক্লিক করে সরাসরি ব্যাকএন্ড থেকে লাইভ রেজাল্ট ও সাইটেশন দেখুন, অথবা ১৯৫ দেশের দূতাবাস ও ফি সীমা খুঁজুন।',
              'Click any numbered tool (#001-#200) to execute live on our edge engine, or filter all 195 countries and diplomatic missions.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-[var(--color-surface-2)] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('features')}
              className={`rounded-lg px-3.5 py-2 transition ${viewMode === 'features' ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:text-brand'}`}
            >
              {bi('২০০টি লাইভ ফিচার', '200 Live Tools')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('countries')}
              className={`rounded-lg px-3.5 py-2 transition ${viewMode === 'countries' ? 'bg-safe text-white shadow-xs' : 'text-ink/75 hover:text-safe'}`}
            >
              {bi('১৯৫ দেশ ও দূতাবাস', '195 Countries DB')}
            </button>
          </div>
          {embedded && (
            <Link
              to="/tools"
              className="rounded-xl border border-brand/30 bg-brand/5 px-3.5 py-2.5 text-xs font-bold text-brand hover:bg-brand/10"
            >
              {bi('পূর্ণ স্ক্রিন খুলুন ->', 'Full Screen ->')}
            </Link>
          )}
        </div>
      </div>

      {viewMode === 'features' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Live Runner */}
          <div className="space-y-4 lg:col-span-5">
            <div className="lg:sticky lg:top-20 rounded-2xl border border-brand/30 bg-[var(--color-surface)] p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <span className="font-latin text-[10px] font-extrabold uppercase tracking-wider text-brand">
                    {selected ? `FEATURE #${String(selected.num).padStart(3, '0')} · LIVE EDGE RUNNER` : 'LIVE EDGE RUNNER'}
                  </span>
                  <h3 className="mt-0.5 text-base font-extrabold text-ink sm:text-lg">
                    {selected ? bi(selected.nameBn, selected.nameEn) : bi('ডানদিক থেকে যেকোনো ফিচার বাছাই করুন', 'Select any tool on the right')}
                  </h3>
                </div>
                <Link to="/verify" className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1 font-latin text-[10px] font-bold text-brand hover:border-brand/40">
                  {'QR / RL Verify ->'}
                </Link>
              </div>

              {selected && (
                <>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink/75">{bi(selected.descBn, selected.descEn)}</p>
                  <form onSubmit={executeForm} className="mt-3 space-y-2.5">
                    <textarea
                      rows={3}
                      value={toolInput}
                      onChange={(e) => setToolInput(e.target.value)}
                      placeholder={bi(selected.placeholderBn, selected.placeholderEn)}
                      className="w-full rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3 text-xs text-ink outline-none focus:border-brand focus:bg-[var(--color-surface)]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[42px] flex-1 rounded-xl bg-brand px-4 text-xs font-bold text-white transition hover:bg-brand-strong disabled:opacity-50"
                      >
                        {busy ? bi('লাইভ চলছে...', 'Running on Worker...') : bi('লাইভ চালান (Run Backend)', 'Run Live Backend')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolInput(selected.sampleInput)}
                        className="min-h-[42px] rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 font-latin text-xs font-bold text-ink hover:border-brand"
                      >
                        Sample
                      </button>
                    </div>
                  </form>
                </>
              )}

              {err && <div className="mt-3 rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger">{err}</div>}

              {runOut && (
                <div className={`mt-4 space-y-2.5 rounded-2xl border p-4 text-xs ${
                  runOut.verdict === 'ALERT'
                    ? 'border-danger/35 bg-danger/5'
                    : runOut.verdict === 'WARN'
                      ? 'border-warn/35 bg-warn/5'
                      : 'border-safe/35 bg-safe/5'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-extrabold">
                    <span className={runOut.verdict === 'ALERT' ? 'text-danger' : runOut.verdict === 'WARN' ? 'text-warn' : 'text-safe'}>
                      #{String(runOut.num).padStart(3, '0')} · {runOut.verdict} · SCORE {runOut.score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => speakText(bi(runOut.resultBn, runOut.resultEn), { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                      className="rounded-lg bg-brand px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      {bi('ভয়েসে শুনুন', 'Listen')}
                    </button>
                  </div>
                  <p className="text-sm font-semibold leading-relaxed text-ink">{bi(runOut.resultBn, runOut.resultEn)}</p>
                  <div className="rounded-xl border border-line bg-[var(--color-surface)] p-2.5 font-latin text-[10px] text-ink/75">
                    <div><strong>Citation:</strong> {runOut.citation}</div>
                    <div className="mt-0.5 text-safe">
                      Telemetry: {runOut.telemetry.engine} · {runOut.telemetry.durationMs}ms · {runOut.telemetry.privacyMode} · Token Save {runOut.telemetry.tokenSavedPct}%
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: 10-Pillar Filter & Full Searchable 200-Feature Grid */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-line bg-[var(--color-surface)] p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={bi('২০০টি ফিচার খুঁজুন (যেমন passport, escrow, EWA, Italy, Germany, SOS)...', 'Search across all 200 features (passport, escrow, EWA, Germany, SOS)...')}
                  className="min-h-[44px] flex-1 rounded-xl border border-line bg-[var(--color-surface-2)]/50 px-4 text-xs text-ink outline-none focus:border-brand focus:bg-[var(--color-surface)]"
                />
                <span className="flex min-h-[44px] items-center justify-center rounded-xl bg-brand/10 px-4 font-latin text-xs font-extrabold text-brand">
                  {visibleCaps.length} / {caps.length || 200} Features
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {PILLAR_SHORT_LABELS.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setPillar(pl.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      pillar === pl.id
                        ? 'bg-brand text-white'
                        : 'border border-line bg-[var(--color-surface-2)] text-ink/75 hover:border-brand/40'
                    }`}
                  >
                    {bi(pl.bn, pl.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className={`grid gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 ${embedded ? 'max-h-[460px]' : 'max-h-[680px]'}`}>
              {visibleCaps.map((c) => {
                const isSel = selected?.id === c.id
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setSelected(c)
                      setToolInput(c.sampleInput)
                      void runDirect(c, c.sampleInput)
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelected(c)
                        setToolInput(c.sampleInput)
                        void runDirect(c, c.sampleInput)
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                      isSel ? 'border-brand bg-brand/8 shadow-xs' : 'border-line bg-[var(--color-surface)] hover:border-brand/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-latin text-[10px] font-bold text-brand">
                      <span>#{String(c.num).padStart(3, '0')} · {c.pillarEn.split('.')[0]}</span>
                      <span className="rounded bg-safe/15 px-1.5 py-0.5 text-safe">RUN LIVE</span>
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-ink">{bi(c.nameBn, c.nameEn)}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-ink/65">{bi(c.descBn, c.descEn)}</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Global 195-Country, Diplomatic Mission & Agency Registry */
        <div className="rounded-3xl border border-line bg-[var(--color-surface)] p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <span className="font-latin text-[11px] font-extrabold uppercase tracking-wider text-safe">
                GLOBAL {countries.length || 195}-COUNTRY MIGRATION, EMBASSY &amp; AGENCY REGISTRY DATABASE
              </span>
              <h3 className="mt-1 text-lg font-extrabold text-ink sm:text-xl">
                {bi('পৃথিবীর ১৯৫টি দেশ, ৬১ আবাসিক ও ১৩৪ সমবর্তী বাংলাদেশ দূতাবাস', 'All 195 Nations: Resident & Concurrent Bangladesh Missions, Fees & Emergency Dials')}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={countryQ}
                onChange={(e) => setCountryQ(e.target.value)}
                placeholder={bi('দেশ, মুদ্রা বা শহর (Germany, USA, KSA)...', 'Search country, currency, mission...')}
                className="min-h-[40px] rounded-xl border border-line bg-[var(--color-surface-2)]/50 px-3 text-xs text-ink outline-none focus:border-brand"
              />
              <select
                value={countryRegion}
                onChange={(e) => setCountryRegion(e.target.value)}
                className="min-h-[40px] rounded-xl border border-line bg-[var(--color-surface-2)] px-3 font-latin text-xs font-bold text-ink"
              >
                <option value="ALL">All Regions ({countries.length})</option>
                <option value="Middle East & GCC">Middle East &amp; GCC</option>
                <option value="Europe">Europe</option>
                <option value="Americas">Americas</option>
                <option value="South & Southeast Asia">Malaysia &amp; SE Asia</option>
                <option value="East Asia">East Asia</option>
                <option value="Central & South Asia">Central &amp; South Asia</option>
                <option value="Oceania">Oceania</option>
                <option value="Africa">Africa</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid max-h-[520px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCountries.map((cn) => (
              <article key={cn.iso2} className="rounded-2xl border border-line bg-[var(--color-surface-2)]/50 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-ink">{cn.nameEn} ({cn.iso2})</span>
                  <span className={`font-latin rounded-full px-2 py-0.5 text-[10px] font-bold ${cn.bangladeshMission.presence === 'RESIDENT_MISSION' ? 'bg-safe/15 text-safe' : 'bg-brand/10 text-brand'}`}>
                    {cn.bangladeshMission.presence === 'RESIDENT_MISSION' ? 'RESIDENT MISSION' : 'CONCURRENT'}
                  </span>
                </div>
                <div className="mt-1 font-latin text-[11px] font-semibold text-ink/65">
                  {cn.region} · {cn.currency} · Dial {cn.dialCode} · SOS: <strong className="text-danger">{cn.localEmergencyDial}</strong>
                </div>
                <div className="mt-2 text-[11px] text-ink/85">
                  <strong>{bi('বাংলাদেশ মিশন:', 'Mission:')}</strong> {cn.bangladeshMission.station}
                </div>
                <div className="mt-1 font-latin text-[10px] text-brand">
                  Portal: {cn.laborAndImmigration.immigrationPortal}
                </div>
                <div className="mt-1 text-[10px] text-ink/70">
                  Cap: {cn.laborAndImmigration.bdGovtFeeCeiling} · {cn.laborAndImmigration.statuteReference}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
