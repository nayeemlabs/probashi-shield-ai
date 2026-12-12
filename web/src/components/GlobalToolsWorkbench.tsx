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

const SIMPLE_CATEGORIES: Array<{ id: string; bn: string; en: string }> = [
  { id: 'p1_global', bn: 'দূতাবাস ও দেশ', en: 'Embassies & Countries' },
  { id: 'p2_agency', bn: 'এজেন্সি চেক', en: 'Agency Check' },
  { id: 'p3_audit', bn: 'চুক্তি ও ভিসা', en: 'Contract & Visa' },
  { id: 'p4_legal', bn: 'বিদেশের আইন', en: 'Labor Laws' },
  { id: 'p5_fintech', bn: 'টাকা ও রেমিট্যান্স', en: 'Money & Remittance' },
  { id: 'p6_jobs_vc', bn: 'চাকরি ও কার্ড', en: 'Jobs & Wallet' },
  { id: 'p7_family_sos', bn: 'পরিবার ও বিপদ', en: 'Family & SOS' },
  { id: 'p8_health_doc', bn: 'পাসপোর্ট ও মেডিকেল', en: 'Passport & Medical' },
  { id: 'p9_voice_bot', bn: 'ভয়েস সাহায্য', en: 'Voice Help' },
  { id: 'p10_b2b_gov', bn: 'অফিস সেবা', en: 'Office Tools' },
  { id: 'ALL', bn: 'সব একসাথে (২০০)', en: 'Show All (200)' },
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
        if (active) setErr(bi('সেবার তালিকা লোড করা যায়নি।', 'Could not load services right now.'))
      })

    fetchGlobalCountries('ALL', '')
      .then((res) => {
        if (active) setCountries(res.countries)
      })
      .catch(() => {})
    return () => { active = false }
  }, [bi, initialPillar])

  const visibleCaps = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return caps.filter((c) => {
      if (!nq && pillar !== 'ALL' && c.pillarId !== pillar) return false
      if (nq && !`${c.nameBn} ${c.nameEn} ${c.descBn} ${c.descEn}`.toLowerCase().includes(nq)) return false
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
    setBusy(true)
    setErr('')
    const payload = overrideInput !== undefined ? overrideInput : target.sampleInput
    try {
      setRunOut(await runCapabilityTool(target.id, payload))
    } catch {
      setErr(bi('এই মুহূর্তে ফলাফল আনা যায়নি, আবার চেষ্টা করুন।', 'Could not fetch result, please try again.'))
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
      {/* Simple, Calm Header + 2 Clear Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-[var(--color-surface)] p-6 shadow-xs">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            {bi('সব ফ্রি সেবা ও ১৯৫ দেশের দূতাবাস নম্বর', 'All Free Services & 195 Country Embassies')}
          </h1>
          <p className="mt-1 text-sm text-ink/65">
            {bi(
              'নিচ থেকে যেকোনো সেবা বেছে তথ্য দিন, অথবা যে দেশে আছেন সেই দেশের বাংলাদেশ দূতাবাসের নম্বর দেখুন।',
              'Pick any service below to check your details, or look up Bangladesh embassy contacts for any country.',
            )}
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-line bg-[var(--color-surface-2)] p-1 text-xs font-bold sm:text-sm">
          <button
            type="button"
            onClick={() => setViewMode('features')}
            className={`rounded-xl px-4 py-2.5 transition ${viewMode === 'features' ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:text-brand'}`}
          >
            {bi('সব সেবা ও টুলস', 'All Services')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('countries')}
            className={`rounded-xl px-4 py-2.5 transition ${viewMode === 'countries' ? 'bg-safe text-white shadow-xs' : 'text-ink/75 hover:text-safe'}`}
          >
            {bi('১৯৫ দেশের দূতাবাস', '195 Embassies')}
          </button>
        </div>
      </div>

      {viewMode === 'features' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Clean Step-2 Result Box */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-20 rounded-3xl border border-brand/25 bg-[var(--color-surface)] p-5 shadow-xs sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <span className="text-xs font-bold text-brand">
                    {bi('নির্বাচিত সেবা', 'Selected Service')}
                  </span>
                  <h2 className="mt-0.5 text-lg font-bold text-ink">
                    {selected ? bi(selected.nameBn, selected.nameEn) : bi('ডানদিক থেকে যেকোনো সেবা বেছে নিন', 'Choose a service on the right')}
                  </h2>
                </div>
                <Link to="/verify" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-bold text-brand hover:border-brand/40">
                  {bi('সার্টিফিকেট চেক', 'Verify ID')}
                </Link>
              </div>

              {selected && (
                <>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink/75">{bi(selected.descBn, selected.descEn)}</p>
                  <form onSubmit={executeForm} className="mt-4 space-y-3">
                    <label className="block text-xs font-bold text-ink/80">
                      {bi('এখানে আপনার তথ্য লিখুন:', 'Enter your information:')}
                      <textarea
                        rows={3}
                        value={toolInput}
                        onChange={(e) => setToolInput(e.target.value)}
                        placeholder={bi(selected.placeholderBn, selected.placeholderEn)}
                        className="mt-1.5 w-full rounded-2xl border border-line bg-[var(--color-surface-2)]/50 p-3.5 text-sm text-ink outline-none focus:border-brand focus:bg-[var(--color-surface)]"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[46px] flex-1 rounded-xl bg-brand px-5 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                      >
                        {busy ? bi('দেখা হচ্ছে...', 'Checking...') : bi('ফলাফল দেখুন', 'Check Now')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolInput(selected.sampleInput)}
                        className="min-h-[46px] rounded-xl border border-line bg-[var(--color-surface-2)] px-4 text-xs font-bold text-ink hover:border-brand"
                      >
                        {bi('উদাহরণ বসান', 'Try Example')}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {err && <div className="mt-3 rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger">{err}</div>}

              {runOut && (
                <div className={`mt-4 space-y-3 rounded-2xl border p-4 ${
                  runOut.verdict === 'ALERT'
                    ? 'border-danger/35 bg-danger/5'
                    : runOut.verdict === 'WARN'
                      ? 'border-warn/35 bg-warn/5'
                      : 'border-safe/35 bg-safe/5'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-xs font-extrabold ${runOut.verdict === 'ALERT' ? 'text-danger' : runOut.verdict === 'WARN' ? 'text-warn' : 'text-safe'}`}>
                      {runOut.verdict === 'ALERT'
                        ? bi('সতর্ক হোন (উচ্চ ঝুঁকি)', 'High Risk Warning')
                        : runOut.verdict === 'WARN'
                          ? bi('সাবধানতা প্রয়োজন', 'Caution Needed')
                          : bi('যাচাই ফলাফল', 'Verified Result')}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakText(bi(runOut.resultBn, runOut.resultEn), { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                      className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {bi('বাংলায় শুনুন', 'Listen')}
                    </button>
                  </div>
                  <p className="text-sm font-semibold leading-relaxed text-ink">{bi(runOut.resultBn, runOut.resultEn)}</p>
                  <details className="rounded-xl border border-line bg-[var(--color-surface)] px-3 py-2 text-[11px] text-ink/70">
                    <summary className="cursor-pointer font-bold text-ink/75">
                      {bi('আইনি সূত্র ও টেকনিক্যাল তথ্য দেখুন', 'Legal Reference & Technical Details')}
                    </summary>
                    <div className="mt-1.5 space-y-0.5 font-latin text-[10px]">
                      <div>Reference: {runOut.citation}</div>
                      <div>Engine: {runOut.telemetry.engine} · {runOut.telemetry.durationMs}ms · {runOut.telemetry.privacyMode}</div>
                    </div>
                  </details>
                </div>
              )}
            </div>
          </div>

          {/* Right: Simple Category Buttons & Easy Cards */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-3xl border border-line bg-[var(--color-surface)] p-4 sm:p-5">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={bi('কী খুঁজছেন লিখুন (যেমন: পাসপোর্ট, বেতন, সৌদি, মালয়েশিয়া, ভিসা)...', 'Search services (e.g. passport, salary, Saudi, Malaysia, visa)...')}
                className="min-h-[46px] w-full rounded-2xl border border-line bg-[var(--color-surface-2)]/50 px-4 text-sm text-ink outline-none focus:border-brand focus:bg-[var(--color-surface)]"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SIMPLE_CATEGORIES.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setQ('')
                      setPillar(pl.id)
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      !q && pillar === pl.id
                        ? 'bg-brand text-white'
                        : 'border border-line bg-[var(--color-surface-2)] text-ink/80 hover:border-brand/40'
                    }`}
                  >
                    {bi(pl.bn, pl.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className={`grid gap-3 overflow-y-auto pr-1 sm:grid-cols-2 ${embedded ? 'max-h-[460px]' : 'max-h-[680px]'}`}>
              {visibleCaps.map((c) => {
                const isSel = selected?.id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelected(c)
                      setToolInput(c.sampleInput)
                      void runDirect(c, c.sampleInput)
                    }}
                    className={`rounded-2xl border p-4 text-left transition ${
                      isSel ? 'border-brand bg-brand/8 shadow-xs' : 'border-line bg-[var(--color-surface)] hover:border-brand/45'
                    }`}
                  >
                    <div className="text-sm font-bold text-ink">{bi(c.nameBn, c.nameEn)}</div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink/65">{bi(c.descBn, c.descEn)}</p>
                    <div className="mt-2.5 text-xs font-bold text-brand">
                      {isSel ? bi('চালু আছে', 'Selected') : bi('ব্যবহার করুন ->', 'Use Tool ->')}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Simple 195-Country & Bangladesh Embassy Finder */
        <div className="rounded-3xl border border-line bg-[var(--color-surface)] p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="text-lg font-bold text-ink sm:text-xl">
                {bi('১৯৫ দেশের বাংলাদেশ দূতাবাস ও জরুরি পুলিশ নম্বর', '195 Countries: Bangladesh Embassies & Emergency Numbers')}
              </h2>
              <p className="text-xs text-ink/65">
                {bi('দেশের নাম লিখে বা অঞ্চল বেছে নিয়ে জরুরি নম্বর ও সরকারি ভিসা ফি নিয়ম দেখুন।', 'Search your destination country to find embassy and emergency numbers.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={countryQ}
                onChange={(e) => setCountryQ(e.target.value)}
                placeholder={bi('দেশের নাম লিখুন (Saudi, Malaysia, Italy)...', 'Type country name...')}
                className="min-h-[44px] rounded-xl border border-line bg-[var(--color-surface-2)]/50 px-3.5 text-xs text-ink outline-none focus:border-brand"
              />
              <select
                value={countryRegion}
                onChange={(e) => setCountryRegion(e.target.value)}
                className="min-h-[44px] rounded-xl border border-line bg-[var(--color-surface-2)] px-3 text-xs font-bold text-ink"
              >
                <option value="ALL">{bi(`সব অঞ্চল (${countries.length || 195} দেশ)`, `All Regions (${countries.length || 195})`)}</option>
                <option value="Middle East & GCC">{bi('মধ্যপ্রাচ্য (সৌদি, দুবাই, কাতার...)', 'Middle East & GCC')}</option>
                <option value="South & Southeast Asia">{bi('মালয়েশিয়া, সিঙ্গাপুর ও দক্ষিণ এশিয়া', 'Malaysia & SE Asia')}</option>
                <option value="Europe">{bi('ইউরোপ (ইতালি, রোমানিয়া, যুক্তরাজ্য...)', 'Europe')}</option>
                <option value="Americas">{bi('আমেরিকা ও কানাডা', 'Americas')}</option>
                <option value="East Asia">{bi('জাপান, কোরিয়া ও পূর্ব এশিয়া', 'East Asia')}</option>
                <option value="Oceania">{bi('অস্ট্রেলিয়া ও ওশেনিয়া', 'Oceania')}</option>
                <option value="Africa">{bi('আফ্রিকা অঞ্চল', 'Africa')}</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid max-h-[560px] gap-3.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCountries.map((cn) => (
              <article key={cn.iso2} className="rounded-2xl border border-line bg-[var(--color-surface-2)]/45 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">{cn.nameEn}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cn.bangladeshMission.presence === 'RESIDENT_MISSION' ? 'bg-safe/15 text-safe' : 'bg-brand/10 text-brand'}`}>
                    {cn.bangladeshMission.presence === 'RESIDENT_MISSION'
                      ? bi('স্থায়ী দূতাবাস আছে', 'Resident Embassy')
                      : bi('নিকটস্থ দূতাবাস', 'Nearby Mission')}
                  </span>
                </div>
                <div className="mt-2 space-y-1 text-xs text-ink/85">
                  <div>
                    <strong>{bi('জরুরি পুলিশ/অ্যাম্বুলেন্স:', 'Local Emergency:')}</strong>{' '}
                    <span className="font-latin font-extrabold text-danger">{cn.localEmergencyDial}</span>
                    <span className="text-ink/55"> · {bi('মুদ্রা:', 'Currency:')} {cn.currency}</span>
                  </div>
                  <div>
                    <strong>{bi('বাংলাদেশ দূতাবাস:', 'BD Embassy:')}</strong> {cn.bangladeshMission.station}
                  </div>
                  <div>
                    <strong>{bi('সরকারি ভিসা খরচ:', 'Legal Fee Rule:')}</strong> {cn.laborAndImmigration.bdGovtFeeCeiling}
                  </div>
                  <div className="font-latin text-[11px] text-brand">
                    {bi('অফিসিয়াল ভিসা সাইট:', 'Official Visa Site:')} {cn.laborAndImmigration.immigrationPortal}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
