import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { speakText } from '../lib/tts'
import {
  fetchAllCapabilities,
  fetchGlobalCountries,
  runCapabilityTool,
  type CapabilityDefRow,
  type CapabilityRunResult,
  type GlobalCountryRow,
} from '../lib/api'

export default function ToolsHub() {
  const { bi, lang } = usePrefs()
  usePageSeo(
    bi('২০০টি ওয়ার্ল্ড-ক্লাস প্রবাসী সুরক্ষা ফিচার ও ১৯৫ দেশ ডাটাবেজ (/tools)', '200 Global Migrant Protection Features & 195-Country Hub (/tools)'),
    bi('১৯৫ দেশের বাংলাদেশ দূতাবাস, এজেন্সি ও শ্রম আইন ডাটাবেজসহ ২০০টি প্রবাসী সুরক্ষা ও AI টুলস লাইভ চালান।', 'Run 200 world-class visible migrant protection tools backed by a 195-country diplomatic mission and labor-law database.'),
    '/tools',
  )

  const [caps, setCaps] = useState<CapabilityDefRow[]>([])
  const [pillar, setPillar] = useState('ALL')
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<CapabilityDefRow | null>(null)
  const [toolInput, setToolInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [runOut, setRunOut] = useState<CapabilityRunResult | null>(null)
  const [err, setErr] = useState('')

  // 195-Country & Embassy Drawer state
  const [countries, setCountries] = useState<GlobalCountryRow[]>([])
  const [countryRegion, setCountryRegion] = useState('ALL')
  const [countryQ, setCountryQ] = useState('')
  const [countrySummary, setCountrySummary] = useState<{ totalCountries: number; residentBangladeshMissions: number; concurrentMissions: number } | null>(null)

  useEffect(() => {
    fetchAllCapabilities('ALL', '')
      .then((res) => {
        setCaps(res.capabilities)
        if (res.capabilities[0]) {
          setSelected(res.capabilities[0])
          setToolInput(res.capabilities[0].sampleInput)
        }
      })
      .catch(() => setErr(bi('টুল তালিকা লোড করা যায়নি।', 'Failed to load 200-feature registry.')))

    fetchGlobalCountries('ALL', '')
      .then((res) => {
        setCountries(res.countries)
        setCountrySummary(res.summary)
      })
      .catch(() => {})
  }, [bi])

  const pillars = useMemo(() => {
    const map = new Map<string, { id: string; bn: string; en: string }>()
    for (const c of caps) {
      if (!map.has(c.pillarId)) map.set(c.pillarId, { id: c.pillarId, bn: c.pillarBn, en: c.pillarEn })
    }
    return Array.from(map.values())
  }, [caps])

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

  async function executeSelected(e?: FormEvent) {
    e?.preventDefault()
    if (!selected || busy) return
    setBusy(true); setErr('')
    try {
      setRunOut(await runCapabilityTool(selected.id, toolInput))
    } catch {
      setErr(bi('টুল চালানো যায়নি, পুনরায় চেষ্টা করুন।', 'Execution failed, please retry.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-mist">
      <Nav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
        {/* Hero */}
        <header className="hero-mesh rounded-3xl p-6 text-white sm:p-9">
          <div className="flex flex-wrap items-center gap-2 font-latin text-xs font-extrabold">
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-200 ring-1 ring-emerald-400/30">
              PROBASHISHIELD v2.0 ENGINE · {caps.length || 200} VISIBLE CAPABILITIES
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-blue-100">
              {countrySummary?.totalCountries ?? 195} COUNTRIES · {countrySummary?.residentBangladeshMissions ?? 61} RESIDENT BD MISSIONS
            </span>
          </div>
          <h1 className="font-display mt-3 text-2xl font-extrabold sm:text-4xl">
            {bi('২০০টি বিশ্বমানের প্রবাসী সুরক্ষা ফিচার ও ১৯৫ দেশের ডাটাবেজ', '200 Global Migrant Protection Features & 195-Country Hub')}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-blue-100/90">
            {bi(
              'পৃথিবীর ১৯৫টি দেশ (ইউরোপ, আমেরিকা, মধ্যপ্রাচ্য, মালয়েশিয়া ও প্রতিবেশী রাষ্ট্র), ৬১টি আবাসিক বাংলাদেশ দূতাবাস এবং ২০০টি ইন্টারেক্টিভ টুলস এখান থেকে সরাসরি চালান ও ভিজিবল টেলিমেট্রি দেখুন।',
              'Explore all 195 nations, Bangladesh diplomatic missions, and execute any of 200 modular migrant protection tools with live edge telemetry.',
            )}
          </p>
        </header>

        {/* Active Tool Runner Bench + Searchable 200-Feature Grid */}
        <section className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Left: Live Runner */}
          <div className="space-y-4 lg:col-span-5">
            <div className="sticky top-20 rounded-2xl border border-brand/30 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <span className="font-latin text-[10px] font-extrabold uppercase tracking-wider text-brand">
                    {selected ? `FEATURE #${selected.num} · ${selected.pillarEn.split('(')[0].trim()}` : 'LIVE TOOL RUNNER'}
                  </span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-ink">
                    {selected ? bi(selected.nameBn, selected.nameEn) : bi('যেকোনো ফিচার বেছে নিন', 'Pick any tool')}
                  </h2>
                </div>
              </div>

              {selected && (
                <>
                  <p className="mt-2 text-xs leading-relaxed text-ink/70">{bi(selected.descBn, selected.descEn)}</p>
                  <form onSubmit={executeSelected} className="mt-3 space-y-2.5">
                    <textarea
                      rows={3}
                      value={toolInput}
                      onChange={(e) => setToolInput(e.target.value)}
                      placeholder={bi(selected.placeholderBn, selected.placeholderEn)}
                      className="w-full rounded-xl border border-line bg-[var(--color-surface-2)]/50 p-3 text-xs outline-none focus:border-brand focus:bg-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[42px] flex-1 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        {busy ? bi('চালানো হচ্ছে...', 'Running...') : bi('লাইভ চালান', 'Execute Tool')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setToolInput(selected.sampleInput)}
                        className="min-h-[42px] rounded-xl border border-line px-3.5 font-latin text-xs font-bold text-ink hover:border-brand"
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
                      #{runOut.num} · {runOut.verdict} · SCORE {runOut.score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => speakText(bi(runOut.resultBn, runOut.resultEn), { lang: lang === 'en' ? 'en-US' : 'bn-BD' })}
                      className="rounded-lg bg-brand px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      {bi('শুনুন', 'Listen')}
                    </button>
                  </div>
                  <p className="text-sm font-semibold leading-relaxed text-ink">{bi(runOut.resultBn, runOut.resultEn)}</p>
                  <div className="rounded-xl border border-line bg-white p-2.5 font-latin text-[10px] text-ink/70">
                    <div><strong>Citation:</strong> {runOut.citation}</div>
                    <div className="mt-0.5 text-safe">
                      Telemetry: {runOut.telemetry.engine} · {runOut.telemetry.durationMs}ms · {runOut.telemetry.privacyMode} · Token Save {runOut.telemetry.tokenSavedPct}%
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Search & 10-Pillar Filterable 200-Feature Catalog */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={bi('২০০টি ফিচারের মধ্যে খুঁজুন (যেমন passport, escrow, EWA, Italy, Malaysia, IVR)...', 'Search across 200 features (e.g. passport, escrow, Italy, EWA)...')}
                  className="min-h-[44px] flex-1 rounded-xl border border-line px-4 text-xs outline-none focus:border-brand"
                />
                <span className="flex min-h-[44px] items-center justify-center rounded-xl bg-brand/10 px-4 font-latin text-xs font-extrabold text-brand">
                  Showing {visibleCaps.length} / {caps.length || 200}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPillar('ALL')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${pillar === 'ALL' ? 'bg-brand text-white' : 'border border-line bg-[var(--color-surface-2)] text-ink/75 hover:border-brand/40'}`}
                >
                  {bi('সব ২০০টি', 'All 200')}
                </button>
                {pillars.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setPillar(pl.id)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${pillar === pl.id ? 'bg-brand text-white' : 'border border-line bg-[var(--color-surface-2)] text-ink/75 hover:border-brand/40'}`}
                  >
                    {bi(pl.bn, pl.en)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid max-h-[680px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {visibleCaps.map((c) => {
                const isSel = selected?.id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelected(c)
                      setToolInput(c.sampleInput)
                      setRunOut(null)
                    }}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      isSel ? 'border-brand bg-brand/8 shadow-xs' : 'border-line bg-white hover:border-brand/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-latin text-[10px] font-bold text-brand">
                      <span>#{String(c.num).padStart(3, '0')} · {c.pillarEn.split('.')[0]}</span>
                      <span className="rounded bg-safe/15 px-1.5 py-0.5 text-safe">LIVE</span>
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-ink">{bi(c.nameBn, c.nameEn)}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-ink/65">{bi(c.descBn, c.descEn)}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Global 195-Country, Diplomatic Mission & Agency Database Explorer */}
        <section className="mt-10 rounded-3xl border border-line bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <span className="font-latin text-[11px] font-extrabold uppercase tracking-wider text-safe">
                GLOBAL {countries.length || 195}-COUNTRY MIGRATION, EMBASSY &amp; AGENCY REGISTRY DATABASE
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-ink">
                {bi('পৃথিবীর ১৯৫টি দেশ, বাংলাদেশ দূতাবাস ও শ্রম-আইন ডিরেক্টরি', '195 Nations: Diplomatic Missions, Emergency Numbers & Labor Law Portals')}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={countryQ}
                onChange={(e) => setCountryQ(e.target.value)}
                placeholder={bi('দেশ, মুদ্রা বা শহর খুঁজুন (Germany, USA, Malaysia)...', 'Search country, currency, mission...')}
                className="min-h-[40px] rounded-xl border border-line px-3 text-xs outline-none focus:border-brand"
              />
              <select
                value={countryRegion}
                onChange={(e) => setCountryRegion(e.target.value)}
                className="min-h-[40px] rounded-xl border border-line px-3 font-latin text-xs font-bold"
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

          <div className="mt-4 grid max-h-[540px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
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
        </section>
      </main>
      <Footer />
    </div>
  )
}
