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
  { id: 'p1_global', bn: 'দূতাবাস ও দেশ', en: 'Embassies and countries' },
  { id: 'p2_agency', bn: 'এজেন্সি চেক', en: 'Agency check' },
  { id: 'p3_audit', bn: 'চুক্তি ও ভিসা', en: 'Contract and visa' },
  { id: 'p4_legal', bn: 'বিদেশের আইন', en: 'Labor laws' },
  { id: 'p5_fintech', bn: 'টাকা ও রেমিট্যান্স', en: 'Money and remittance' },
  { id: 'p6_jobs_vc', bn: 'চাকরি ও কার্ড', en: 'Jobs and wallet' },
  { id: 'p7_family_sos', bn: 'পরিবার ও বিপদ', en: 'Family and SOS' },
  { id: 'p8_health_doc', bn: 'পাসপোর্ট ও মেডিকেল', en: 'Passport and medical' },
  { id: 'p9_voice_bot', bn: 'ভয়েস সাহায্য', en: 'Voice help' },
  { id: 'p10_b2b_gov', bn: 'অফিস সেবা', en: 'Office tools' },
  { id: 'ALL', bn: 'সব একসাথে (২০০)', en: 'Show all (200)' },
]

export function GlobalToolsWorkbench({ embedded = false }: { embedded?: boolean }) {
  const { bi, lang, digits, fmtNum } = usePrefs()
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
    <div id="global-workbench" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-8">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-display text-ink">
            {bi(
              `সব ফ্রি সেবা ও ${digits(195)} দেশের দূতাবাস নম্বর`,
              'All free services and 195 country embassies',
            )}
          </h1>
          <p className="lead mt-3 text-ink-2">
            {bi(
              'যেকোনো সেবা বেছে আপনার তথ্য দিন, অথবা যে দেশে আছেন সেই দেশের বাংলাদেশ দূতাবাসের নম্বর দেখুন।',
              'Pick a service below to check your details, or browse Bangladesh embassy contacts across 195 countries.',
            )}
          </p>
        </div>

        <div role="tablist" aria-label={bi('সেবার ধরন', 'Service views')} className="inline-flex border border-ink bg-paper">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'features'}
            onClick={() => setViewMode('features')}
            className={`min-h-[44px] cursor-pointer px-5 text-sm font-medium transition-colors ${
              viewMode === 'features' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2'
            }`}
          >
            {bi('সব সেবা ও টুলস', 'All services')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'countries'}
            onClick={() => setViewMode('countries')}
            className={`min-h-[44px] cursor-pointer border-l border-ink px-5 text-sm font-medium transition-colors ${
              viewMode === 'countries' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2'
            }`}
          >
            {bi(`${digits(195)} দেশের দূতাবাস`, '195 embassies')}
          </button>
        </div>
      </div>

      {viewMode === 'features' ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 desktop:gap-12">
          <div className="lg:col-span-5 desktop:col-span-5">
            <div className="border border-ink bg-paper-2 p-6 lg:sticky lg:top-[84px]">
              <div className="flex items-baseline justify-between gap-3 border-b border-rule pb-4">
                <div className="min-w-0">
                  <div className="text-xs text-muted">{bi('নির্বাচিত সেবা', 'Selected tool')}</div>
                  <h2 className="mt-1 text-2xl text-ink">
                    {selected ? bi(selected.nameBn, selected.nameEn) : bi('তালিকা থেকে যেকোনো সেবা বেছে নিন', 'Choose a tool from the list')}
                  </h2>
                </div>
                <Link to="/verify" className="link-signal shrink-0 text-xs font-medium">
                  {bi('সার্টিফিকেট চেক', 'Verify ID')}
                </Link>
              </div>

              {selected && (
                <>
                  <p className="mt-3 text-sm leading-relaxed text-ink-2">{bi(selected.descBn, selected.descEn)}</p>
                  <form onSubmit={executeForm} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="tool-workbench-input" className="block text-sm font-medium text-ink">
                        {bi('এখানে আপনার তথ্য লিখুন', 'Enter your information')}
                      </label>
                      <textarea
                        id="tool-workbench-input"
                        rows={3}
                        value={toolInput}
                        onChange={(e) => setToolInput(e.target.value)}
                        placeholder={bi(selected.placeholderBn, selected.placeholderEn)}
                        className="field mt-2 py-3 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="btn flex-1">
                        {busy ? bi('দেখা হচ্ছে…', 'Checking…') : bi('ফলাফল দেখুন', 'Check now')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolInput(selected.sampleInput)}
                        className="btn btn--secondary"
                      >
                        {bi('উদাহরণ বসান', 'Fill sample')}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {err && (
                <div role="alert" className="mt-4 border border-danger bg-paper p-3 text-xs text-danger">
                  {err}
                </div>
              )}

              {runOut && (
                <div role="status" className="rule-double mt-6 border-b border-rule bg-paper p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        runOut.verdict === 'ALERT'
                          ? 'text-danger'
                          : runOut.verdict === 'WARN'
                            ? 'text-warn'
                            : 'text-safe'
                      }`}
                    >
                      {runOut.verdict === 'ALERT'
                        ? bi('সতর্কতা: উচ্চ ঝুঁকি', 'High risk warning')
                        : runOut.verdict === 'WARN'
                          ? bi('সাবধানতা প্রয়োজন', 'Caution advised')
                          : bi('যাচাই ফলাফল', 'Verified result')}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakText(bi(runOut.resultBn, runOut.resultEn), { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                      className="btn btn--quiet btn--compact"
                    >
                      {bi('বাংলায় শুনুন', 'Listen')}
                    </button>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink">{bi(runOut.resultBn, runOut.resultEn)}</p>
                  <details className="mt-4 border-t border-rule pt-3 text-xs text-muted">
                    <summary className="cursor-pointer font-medium text-ink-2">
                      {bi('আইনি সূত্র ও টেকনিক্যাল তথ্য', 'Legal citation and engine telemetry')}
                    </summary>
                    <div className="font-mono-fig mt-2 space-y-1 text-xs">
                      <div>{bi('সূত্র:', 'Reference:')} {runOut.citation}</div>
                      <div>
                        {bi('ইঞ্জিন:', 'Engine:')} {runOut.telemetry.engine}, {fmtNum(runOut.telemetry.durationMs)}{' '}
                        {bi('মি.সে.', 'ms')}, {runOut.telemetry.privacyMode}
                      </div>
                    </div>
                  </details>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7 desktop:col-span-7">
            <div className="border border-rule bg-paper-2 p-5">
              <label htmlFor="tools-search-input" className="visually-hidden">
                {bi('সেবা খুঁজুন', 'Search tools')}
              </label>
              <input
                id="tools-search-input"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={bi('কী খুঁজছেন লিখুন (পাসপোর্ট, বেতন, সৌদি, মালয়েশিয়া, ভিসা)…', 'Search tools (passport, salary, Saudi, Malaysia, visa)…')}
                className="field"
              />
              <div className="mt-4 flex flex-wrap gap-2">
                {SIMPLE_CATEGORIES.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setQ('')
                      setPillar(pl.id)
                    }}
                    className={`min-h-[44px] cursor-pointer border px-3 py-1.5 text-xs font-medium transition-colors lg:min-h-[36px] ${
                      !q && pillar === pl.id
                        ? 'border-ink bg-ink text-paper'
                        : 'border-rule bg-paper text-ink-2 hover:border-ink hover:text-ink'
                    }`}
                  >
                    {bi(pl.bn, pl.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className={`divide-y divide-rule overflow-y-auto border border-rule bg-paper ${embedded ? 'max-h-[460px]' : 'max-h-[680px]'}`}>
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
                    className={`flex min-h-[56px] w-full cursor-pointer items-start justify-between gap-4 px-5 py-4 text-left transition-colors ${
                      isSel ? 'bg-paper-2' : 'bg-paper hover:bg-paper-2'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`text-sm font-medium ${isSel ? 'text-accent' : 'text-ink'}`}>
                        {bi(c.nameBn, c.nameEn)}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-2">
                        {bi(c.descBn, c.descEn)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-accent">
                      {isSel ? bi('নির্বাচিত', 'Active') : bi('খুলুন', 'Open')}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-rule bg-paper p-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
            <div className="min-w-0">
              <h2 className="text-2xl text-ink">
                {bi(`${digits(195)} দেশের বাংলাদেশ দূতাবাস ও জরুরি নম্বর`, '195 countries: Bangladesh embassies and emergency numbers')}
              </h2>
              <p className="mt-1 text-sm text-ink-2">
                {bi('দেশের নাম লিখে বা অঞ্চল বেছে জরুরি পুলিশ নম্বর ও সরকারি ভিসা ফি সীমা দেখুন।', 'Filter by country name or region to inspect embassy missions and official fee limits.')}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <input
                type="search"
                aria-label={bi('দেশের নাম লিখুন', 'Search country')}
                value={countryQ}
                onChange={(e) => setCountryQ(e.target.value)}
                placeholder={bi('দেশের নাম লিখুন (Saudi, Malaysia, Italy)…', 'Type country name…')}
                className="field min-h-[44px] w-full text-sm sm:w-56"
              />
              <select
                aria-label={bi('অঞ্চল বেছে নিন', 'Filter by region')}
                value={countryRegion}
                onChange={(e) => setCountryRegion(e.target.value)}
                className="field min-h-[44px] w-full text-sm sm:w-auto"
              >
                <option value="ALL">{bi(`সব অঞ্চল (${digits(countries.length || 195)} দেশ)`, `All regions (${countries.length || 195})`)}</option>
                <option value="Middle East & GCC">{bi('মধ্যপ্রাচ্য (সৌদি, দুবাই, কাতার)', 'Middle East and GCC')}</option>
                <option value="South & Southeast Asia">{bi('মালয়েশিয়া, সিঙ্গাপুর ও দক্ষিণ এশিয়া', 'Malaysia and SE Asia')}</option>
                <option value="Europe">{bi('ইউরোপ (ইতালি, রোমানিয়া, যুক্তরাজ্য)', 'Europe')}</option>
                <option value="Americas">{bi('আমেরিকা ও কানাডা', 'Americas')}</option>
                <option value="East Asia">{bi('জাপান, কোরিয়া ও পূর্ব এশিয়া', 'East Asia')}</option>
                <option value="Oceania">{bi('অস্ট্রেলিয়া ও ওশেনিয়া', 'Oceania')}</option>
                <option value="Africa">{bi('আফ্রিকা অঞ্চল', 'Africa')}</option>
              </select>
            </div>
          </div>

          <div className="mt-6 grid max-h-[600px] grid-cols-1 gap-4 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-3 desktop:grid-cols-4">
            {visibleCountries.map((cn) => (
              <article key={cn.iso2} className="border border-rule bg-paper-2 p-4 text-xs">
                <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-2">
                  <h3 className="text-base text-ink">{cn.nameEn}</h3>
                  <span className={`text-xs font-medium ${cn.bangladeshMission.presence === 'RESIDENT_MISSION' ? 'text-safe' : 'text-accent'}`}>
                    {cn.bangladeshMission.presence === 'RESIDENT_MISSION'
                      ? bi('স্থায়ী দূতাবাস', 'Resident mission')
                      : bi('নিকটস্থ দূতাবাস', 'Concurrent mission')}
                  </span>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs text-ink-2">
                  <div>
                    <dt className="inline font-medium text-ink">{bi('জরুরি নম্বর: ', 'Emergency dial: ')}</dt>
                    <dd className="font-mono-fig inline text-danger">{digits(cn.localEmergencyDial)}</dd>
                    <span className="ml-2 text-muted">({cn.currency})</span>
                  </div>
                  <div>
                    <dt className="inline font-medium text-ink">{bi('দূতাবাস: ', 'Mission: ')}</dt>
                    <dd className="inline">{cn.bangladeshMission.station}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-ink">{bi('ভিসা ফি সীমা: ', 'Fee ceiling: ')}</dt>
                    <dd className="inline">{cn.laborAndImmigration.bdGovtFeeCeiling}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-ink">{bi('সরকারি পোর্টাল: ', 'Official portal: ')}</dt>
                    <dd className="font-mono-fig inline text-accent">{cn.laborAndImmigration.immigrationPortal}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
