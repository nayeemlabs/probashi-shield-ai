import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { evaluateAuditWithRAG } from '../lib/rag'
import { searchGlobalOsint, simulateSmartEscrow, type EscrowSimResult, type OsintSearchResponse } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'
import { GlobalToolsWorkbench } from '../components/GlobalToolsWorkbench'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { RiskMeter } from '../ui/Primitives'

const pillars = [
  {
    to: '/audit',
    tone: 'bg-brand/10 text-brand border-brand/15',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/></svg>,
    titleKey: 'feat.1.title',
    descKey: 'feat.1.desc',
    tagBn: 'চুক্তি ও বেতন যাচাই',
    tagEn: 'Contract & Pay Check',
  },
  {
    to: '/agency',
    tone: 'bg-safe/10 text-safe border-safe/15',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>,
    titleKey: 'feat.2.title',
    descKey: 'feat.2.desc',
    tagBn: 'এজেন্সি ও ভিসা লিংক',
    tagEn: 'Agency & Visa Links',
  },
  {
    to: '/vault',
    tone: 'bg-brand/10 text-brand border-brand/15',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
    titleKey: 'feat.3.title',
    descKey: 'feat.3.desc',
    tagBn: 'পাসপোর্ট ও বেতন খাতা',
    tagEn: 'Passport & Wage Log',
  },
  {
    to: '/eoc',
    tone: 'bg-safe/10 text-safe border-safe/15',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
    titleKey: 'feat.4.title',
    descKey: 'feat.4.desc',
    tagBn: 'জরুরি SOS ও দূতাবাস',
    tagEn: 'Emergency SOS & Help',
  },
]

export default function Landing() {
  const { t, lang, bi } = usePrefs()
  const [previewMode, setPreviewMode] = useState<'fraud' | 'clean' | 'custom'>('fraud')
  const [liveQuery, setLiveQuery] = useState('')
  const [liveBusy, setLiveBusy] = useState(false)
  const [liveOsint, setLiveOsint] = useState<OsintSearchResponse | null>(null)
  const [liveErr, setLiveErr] = useState('')
  const [liveListening, setLiveListening] = useState(false)
  const [escCountry, setEscCountry] = useState('Saudi Arabia')
  const [escAmount, setEscAmount] = useState('350000')
  const [escVisaOk, setEscVisaOk] = useState(true)
  const [escBoarded, setEscBoarded] = useState(false)
  const [escBusy, setEscBusy] = useState(false)
  const [escOut, setEscOut] = useState<EscrowSimResult | null>(null)
  const [customText, setCustomText] = useState('Driver promised 2500 SAR, visa shows Cleaner 800 SAR, Al-Bashaer sponsor, Hasan Dalal fee 350000 BDT')
  const customRag = useMemo(
    () => evaluateAuditWithRAG({ documentText: customText, brokerPromise: customText }),
    [customText],
  )

  async function runLandingSearch(queryText: string) {
    const q = queryText.trim()
    if (!q || liveBusy) return
    setLiveBusy(true)
    setLiveErr('')
    try {
      const res = await searchGlobalOsint(q)
      setLiveOsint(res)
    } catch {
      setLiveErr(bi('লাইভ OSINT অনুসন্ধান ব্যর্থ হয়েছে - আবার চেষ্টা করুন।', 'Live OSINT lookup failed - please retry.'))
    } finally {
      setLiveBusy(false)
    }
  }
  usePageSeo(
    bi('২৪/৭ প্রবাসী নিরাপত্তা ও চুক্তি যাচাই', '24/7 AI Guardian for Migrant Workers'),
    bi('১.২ কোটি বাংলাদেশি প্রবাসী শ্রমিকের AI আইনি অভিভাবক: আরবি চুক্তি অডিট, BMET এজেন্সি যাচাই, পাসপোর্ট MRZ ও GPS SOS।', 'AI legal guardian for Bangladeshi migrant workers: Gulf contract audit, BMET agency verification, Passport MRZ, and GPS SOS.'),
    '/',
  )

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1">
        {/* Refined Unified Civic Cobalt Hero */}
        <section className="hero-mesh relative overflow-hidden text-white">
          <div className="bg-grid-pattern absolute inset-0 opacity-60" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white p-0.5">
                  <img src="/brand/logo-1024.png" alt="" className="h-5 w-5 object-contain" />
                </span>
                <span className="text-xs font-semibold tracking-wide text-blue-100">
                  {bi('v2.0 গ্লোবাল প্ল্যাটফর্ম · ১৯৫ দেশ · ৬১ মিশন · ২০০+ লাইভ ফিচার', 'v2.0 Global Shield · 195 Countries · 61 Missions · 200 Live Tools')}
                </span>
              </div>

              <h1 className="font-display text-3xl font-bold leading-tight sm:text-5xl">
                {t('hero.line1')}
              </h1>
              <p className="mt-3 text-base font-semibold text-emerald-300 sm:text-xl">
                {t('hero.line2')}
              </p>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-blue-100/85 sm:text-base">
                {t('hero.desc')}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/audit"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-safe px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:brightness-110 sm:text-base"
                >
                  <span>{t('hero.cta1')}</span>
                  <span aria-hidden="true">-&gt;</span>
                </Link>
                <Link
                  to="/tools"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-[#071E4A] shadow-lg shadow-black/20 transition hover:bg-blue-50 sm:text-base"
                >
                  <span>{bi('২০০+ ফিচার ও ১৯৫ দেশ', 'Explore 200 Tools & 195 DB')}</span>
                  <span aria-hidden="true">-&gt;</span>
                </Link>
                <Link
                  to="/demo"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  {bi('লাইভ ডেমো', '60s Live Demo')}
                </Link>
              </div>

              {/* Quick 4-Action Mobile-Friendly Tiles */}
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { to: '/audit', icon: '01', label: bi('চুক্তি যাচাই', 'Audit Contract') },
                  { to: '/agency', icon: '02', label: bi('এজেন্সি ও OSINT', 'Agency & OSINT') },
                  { to: '/tools', icon: '03', label: bi('২০০+ ফিচার', '200 Live Tools') },
                  { to: '/verify', icon: '04', label: bi('QR/RL যাচাই', 'Public Verifier') },
                ].map((tile) => (
                  <Link
                    key={tile.to}
                    to={tile.to}
                    className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
                  >
                    <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-latin text-[11px] font-extrabold text-emerald-200" aria-hidden="true">{tile.icon}</span>
                    <span className="truncate">{tile.label}</span>
                  </Link>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-blue-100/85">
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {t('hero.note')}</span>
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {bi('শ্রমিকদের জন্য আজীবন ফ্রি', 'Free Forever for Workers')}</span>
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {bi('সরকারি হেল্পলাইন ১৬১৩৫ যুক্ত', 'BMET Helpline 16135 Ready')}</span>
              </div>
            </div>

            {/* Clean Simulator Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-[#07152F]/90 p-5 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span className="text-xs font-bold tracking-wide text-blue-100">
                      {bi('লাইভ চুক্তি যাচাই প্রিভিউ', 'LIVE CONTRACT CHECK PREVIEW')}
                    </span>
                  </div>
                  <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] font-bold">
                    <button
                      onClick={() => setPreviewMode('fraud')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'fraud' ? 'bg-danger text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {bi('ভুয়া চুক্তি', 'Fraud')}
                    </button>
                    <button
                      onClick={() => setPreviewMode('clean')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'clean' ? 'bg-safe text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {bi('বৈধ চুক্তি', 'Clean')}
                    </button>
                    <button
                      onClick={() => setPreviewMode('custom')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'custom' ? 'bg-brand-light text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {bi('লাইভ টেস্ট', 'Try Live')}
                    </button>
                  </div>
                </div>

                {previewMode === 'fraud' ? (
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-400/25 bg-red-500/15 px-4 py-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-red-200">Risk Verdict</div>
                        <div className="font-latin text-xl font-extrabold text-white">98 / 100 <span className="text-xs text-red-200">CRITICAL</span></div>
                        <span className="mt-1 inline-block rounded-full bg-red-500/30 px-2.5 py-0.5 font-latin text-[11px] font-bold text-red-100">
                          7 Frauds Caught
                        </span>
                      </div>
                      <RiskMeter score={98} size="sm" />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">{bi('প্রতিশ্রুতি vs আসল পেশা', 'Promised vs Actual Job')}</div>
                        <div className="mt-1 font-latin font-bold text-white">Driver → <span className="text-red-300">Cleaner</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">KSA Art. 38 Violation</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">{bi('মাসিক বেতন (WPS)', 'Monthly Salary (WPS)')}</div>
                        <div className="mt-1 font-latin font-bold text-white">2,500 → <span className="text-red-300">800 SAR</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">-68% Wage Deficit</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-blue-100">
                      <span className="font-bold text-emerald-300">{bi('বাংলা সতর্কতা:', 'Bangla Voice:')}</span> “{bi('সতর্ক হোন! কন্ট্রাক্টে আপনার কাজ ক্লিনার এবং বেতন মাত্র ৮০০ রিয়াল লেখা আছে…', 'Warning! Your contract lists Cleaner at 800 SAR instead of Driver.')}”
                    </div>
                  </div>
                ) : previewMode === 'clean' ? (
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between rounded-xl border border-emerald-400/25 bg-emerald-500/15 px-4 py-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">Risk Verdict</div>
                        <div className="font-latin text-2xl font-extrabold text-white">04 <span className="text-xs font-semibold text-emerald-200">/ 100 LOW RISK</span></div>
                      </div>
                      <span className="rounded-full bg-emerald-500/30 px-3 py-1 font-latin text-xs font-bold text-emerald-100">
                        BMET Verified
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">{bi('আসল পেশা (Matched)', 'Actual Job (Matched)')}</div>
                        <div className="mt-1 font-latin font-bold text-emerald-200">Private Driver</div>
                        <div className="mt-0.5 font-latin text-[11px] text-blue-200/70">100% Consistent</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">{bi('মাসিক বেতন (WPS)', 'Monthly Salary (WPS)')}</div>
                        <div className="mt-1 font-latin font-bold text-emerald-200">2,500 SAR</div>
                        <div className="mt-0.5 font-latin text-[11px] text-blue-200/70">Al-Madinah (95/100)</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-blue-100">
                      <span className="font-bold text-emerald-300">{bi('নিরাপদ সামারি:', 'Safe Summary:')}</span> “{bi('এই চুক্তিটি নিরাপদ। পাসপোর্ট নিজের কাছে রাখা ও বার্ষিক ছুটির অধিকার সংরক্ষিত আছে।', 'Contract verified. Passport custody and annual leave rights are protected.')}”
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 text-sm">
                    <textarea
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      rows={2}
                      placeholder={bi('দালালের বার্তা বা ভিসার তথ্য লিখুন (যেমন: Cleaner 800 SAR Al-Bashaer)…', 'Paste broker offer or visa terms…')}
                      className="w-full rounded-xl border border-white/20 bg-white/10! px-3 py-2 font-latin text-xs text-white! placeholder:text-blue-200/60 outline-none focus:border-emerald-400"
                    />
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setCustomText('Driver promised 2500 SAR, visa shows Cleaner 800 SAR, Al-Bashaer sponsor, Hasan Dalal fee 350000 BDT')}
                        className="rounded-md bg-white/10 px-2 py-1 text-blue-100 hover:bg-white/20"
                      >
                        {bi('ভুয়া অফার', 'Trap Offer')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomText('Private Driver 2500 SAR via Green Bengal RL-1428, Al-Madinah Logistics, WPS paid, keep own passport')}
                        className="rounded-md bg-white/10 px-2 py-1 text-emerald-200 hover:bg-white/20"
                      >
                        {bi('বৈধ অফার', 'Clean Offer')}
                      </button>
                    </div>
                    <div className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${customRag.riskScore >= 60 ? 'border-red-400/30 bg-red-500/15' : 'border-emerald-400/30 bg-emerald-500/15'}`}>
                      <div>
                        <div className="font-latin text-[10px] font-bold uppercase text-blue-100/80">INSTANT TRIPLE-RAG ENGINE</div>
                        <div className="font-latin text-xl font-extrabold text-white">
                          {String(customRag.riskScore).padStart(2, '0')} <span className="text-xs font-semibold">/ 100 {customRag.overallRisk}</span>
                        </div>
                      </div>
                      <span className="font-latin rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white">
                        {customRag.findings.length} {bi('আইন ভঙ্গ', 'Flags')}
                      </span>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] leading-relaxed text-blue-100">
                      {customRag.findings[0] ? (
                        <><strong className="text-red-300">{customRag.findings[0].citation}:</strong> {customRag.findings[0].titleBn}</>
                      ) : (
                        <span className="text-emerald-300">{bi('তাৎক্ষণিক টেক্সটে কোনো বড় প্রতারণা বা নিষিদ্ধ ধারা মেলেনি।', 'No red-flag clauses detected in input snippet.')}</span>
                      )}
                    </div>
                  </div>
                )}

                <Link
                  to="/audit"
                  className="mt-4 block w-full rounded-xl bg-white py-2.5 text-center text-xs font-bold text-[#071E4A] transition hover:bg-blue-50"
                >
                  {bi('নিজের কন্ট্রাক্ট পরীক্ষা করুন →', 'Audit Your Own Contract →')}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Credibility & Metrics Strip */}
        <section className="border-b border-line bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 text-center lg:grid-cols-4">
            <div>
              <div className="text-2xl font-extrabold text-brand sm:text-3xl">{bi('১৯৫ দেশ', '195 Countries')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{bi('৬১ আবাসিক ও ১৩৪ সমবর্তী দূতাবাস', '61 Resident + 134 Concurrent Missions')}</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-safe sm:text-3xl">{bi('২০০+ ফিচার', '200+ Features')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{bi('১০ পিলারে প্রবাসী, এসক্রো ও AI টুল', '10 Pillars · Live Edge Worker')}</div>
            </div>
            <div>
              <div className="font-latin text-2xl font-extrabold text-brand sm:text-3xl">50 / 50</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">
                {bi('১০০% RAG একুরেসি বেঞ্চমার্ক', '100% RAG Benchmark Accuracy')}
              </div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-safe sm:text-3xl">{bi('MIT ওপেন-সোর্স', 'MIT Open Core')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{bi('শ্রমিকের জন্য ১০০% ফ্রি + B2B API', 'Free Worker Shield + B2B SaaS')}</div>
            </div>
          </div>
        </section>

        {/* v2.0 4-Role Guided Discovery + 195-Country Quick Launcher */}
        <section className="border-b border-line bg-[var(--color-surface)] py-5">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-latin text-[10px] font-bold uppercase tracking-wider text-brand">v2.0 Global Launch</span>
                <span className="text-xs font-bold text-ink">{bi('আপনার ভূমিকা অনুযায়ী শুরু করুন (১৯৫ দেশ · ২০০+ লাইভ টুলস)', 'Start by Role (195 Countries · 200 Live Features)')}</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <Link to="/verify" className="rounded-lg border border-brand/30 bg-brand/5 px-2.5 py-1 text-brand hover:bg-brand/10">
                  {bi('১-সেকেন্ড QR/RL যাচাই', '1-Sec Public Verifier')}
                </Link>
                <Link to="/tools" className="rounded-lg bg-brand px-2.5 py-1 text-white hover:bg-brand-strong">
                  {bi('২০০+ ফিচার ও দূতাবাস হাব', 'Explore 200+ Tools')}
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {[
                { to: '/audit', role: bi('প্রবাসী কর্মী', 'Migrant Worker'), title: bi('চুক্তি + PII গোপন রেখে অডিট', 'Contract + PII-Safe Audit'), meta: bi('ফ্রি AI + আইনি রেডলাইন', 'Free Triple-RAG Audit') },
                { to: '/family', role: bi('পরিবার ও অভিভাবক', 'Family Shield'), title: bi('ফ্লাইট, বেতন ও SOS ট্র্যাক', 'Flight, Pay & SOS Track'), meta: bi('২৪/৭ দূতাবাস অ্যালার্ট', '24/7 Mission Link') },
                { to: '/agency', role: bi('এজেন্সি ও বায়ার', 'Agency & Buyer'), title: bi('CSDDD, RL স্কোর ও জিরো-ফি', 'CSDDD, RL & Zero-Fee'), meta: bi('লাইভ ব্যাজ ও পাবলিক যাচাই', 'Verified Compliance') },
                { to: '/tools', role: bi('১৯৫-দেশ ও ২০০ ফিচার', '195 Countries & 200 Tools'), title: bi('দূতাবাস ডিরেক্টরি ও API', 'Mission DB & Calculators'), meta: bi('৬১ আবাসিক মিশন সংযুক্ত', '61 Resident BD Missions') },
              ].map((item) => (
                <Link
                  key={item.to + item.role}
                  to={item.to}
                  className="group rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3 transition hover:border-brand/50 hover:bg-brand/5"
                >
                  <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">{item.role}</div>
                  <div className="mt-1 text-xs font-bold text-ink group-hover:text-brand sm:text-sm">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-ink/60">{item.meta}</div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Embedded Interactive 200-Feature & 195-Country Command Workbench Directly on Homepage */}
        <section className="border-b border-line bg-[var(--color-surface-2)]/40 py-10">
          <div className="mx-auto max-w-7xl px-4">
            <GlobalToolsWorkbench embedded />
          </div>
        </section>

        {/* Instant Realistic Multi-Source Global Search Bar */}
        <section className="border-b border-line bg-[var(--color-surface-2)]/60 py-10">
          <div className="mx-auto max-w-5xl px-4">
            <div className="rounded-3xl border border-brand/20 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
                    REAL-TIME GLOBAL ENTITY &amp; DOMAIN SEARCH
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-ink sm:text-2xl">
                    {bi('যেকোনো বিদেশি কোম্পানি, এজেন্সি বা ওয়েবসাইট ডোমেইন যাচাই করুন', 'Verify Any Global Employer, Agency, or Offer Domain Live')}
                  </h2>
                </div>
                <Link to="/opensource" className="font-latin text-xs font-bold text-safe hover:underline">
                  API Docs &amp; Open-Source Hub →
                </Link>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void runLandingSearch(liveQuery)
                }}
                className="mt-4 flex flex-col gap-2 sm:flex-row"
              >
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-[var(--color-surface-2)]/40 pr-2 focus-within:border-brand focus-within:bg-white">
                  <input
                    value={liveQuery}
                    onChange={(e) => setLiveQuery(e.target.value)}
                    placeholder={bi('লিখুন: Qatar Airways, aramco.com, Almarai অথবা hr@visa-agency.xyz…', 'Try: Qatar Airways, aramco.com, Almarai, or hr@visa-agency.xyz…')}
                    className="min-h-[48px] flex-1 bg-transparent px-4 py-3 text-sm outline-none"
                  />
                  {supportsVoiceInput() && (
                    <button
                      type="button"
                      onClick={() => {
                        if (liveListening) return
                        setLiveListening(true)
                        startBanglaVoiceInput(
                          (txt) => setLiveQuery(txt),
                          () => setLiveListening(false),
                        )
                      }}
                      aria-label={bi('ভয়েস দিয়ে সার্চ করুন', 'Voice search')}
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg px-2.5 text-xs font-bold ${
                        liveListening ? 'bg-danger text-white animate-pulse' : 'bg-brand/10 text-brand hover:bg-brand/20'
                      }`}
                    >
                      {liveListening ? bi('শুনছি...', 'Listening...') : bi('ভয়েস', 'Speak')}
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={liveBusy || !liveQuery.trim()}
                  className="min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                >
                  {liveBusy ? bi('খোঁজা হচ্ছে…', 'Searching…') : bi('লাইভ যাচাই করুন →', 'Verify Live →')}
                </button>
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-2 font-latin text-xs">
                <span className="text-ink/55">{bi('দ্রুত টেস্ট:', 'Try live:')}</span>
                {['Qatar Airways', 'aramco.com', 'Almarai', 'Bangladesh BMET'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setLiveQuery(sample)
                      void runLandingSearch(sample)
                    }}
                    className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1 font-semibold text-ink/80 hover:border-brand/40 hover:text-brand"
                  >
                    {sample}
                  </button>
                ))}
                <Link to={liveQuery ? `/agency?q=${encodeURIComponent(liveQuery)}` : '/agency'} className="ml-auto font-bold text-brand hover:underline">
                  {bi('পূর্ণাঙ্গ এজেন্সি হাব খুলুন', 'Full Directory + BMET Graph')}
                </Link>
              </div>
              {liveErr && <p className="mt-3 text-xs font-bold text-danger">{liveErr}</p>}
              <LiveOsintPanel result={liveOsint} loading={liveBusy} compact />
            </div>
          </div>
        </section>

        {/* 4 Protection Pillars (Cohesive Cobalt & Emerald palette) */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
          <div className="mb-10 text-center">
            <span className="inline-block rounded-full border border-brand/20 bg-brand/5 px-3 py-1 font-latin text-xs font-bold text-brand">
              END-TO-END MIGRANT SHIELD
            </span>
            <h2 className="mt-3 text-2xl font-bold text-ink sm:text-3xl">{t('feat.title')}</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((p) => (
              <Link
                key={p.to}
                to={p.to}
                className="group flex flex-col justify-between rounded-2xl border border-line bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
              >
                <div>
                  <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border ${p.tone}`}>
                    {p.icon}
                  </div>
                  <h3 className="text-lg font-bold text-ink group-hover:text-brand">{t(p.titleKey)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{t(p.descKey)}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-xs font-semibold text-ink/60">
                  <span>{bi(p.tagBn, p.tagEn)}</span>
                  <span className="text-brand transition-transform group-hover:translate-x-1">→</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3-Step AI Architecture Strip */}
        <section className="border-y border-line bg-white py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-10 text-center">
              <h2 className="text-2xl font-bold text-ink sm:text-3xl">
                {bi('৩ ধাপে কীভাবে কাজ করে?', 'How the 3-Tier AI Mesh Works')}
              </h2>
              <p className="mt-2 text-sm text-ink/65">
                {bi('ব্রাউজার ফরেনসিকস + ক্লাউড ভিশন + গালফ শ্রম আইন নলেজ গ্রাফ', 'Browser forensics + Multi-tier vision AI + Gulf statutory knowledge graph')}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: bi('চুক্তি বা ভিসার ছবি দিন', 'Upload Contract or Visa Photo'),
                  desc: bi(
                    'আপলোডের সাথে সাথেই আপনার ফোনে ভুয়া এডিটিং ও আরবি/ইংরেজি লেখা পড়া শুরু হয়।',
                    'Instantly checks for edited digits and reads Arabic/English text & Passport MRZ right on your phone.',
                  ),
                },
                {
                  step: '02',
                  title: bi('একাধিক AI দিয়ে যাচাই', 'Verified by Multi-Model AI'),
                  desc: bi(
                    'আমাদের AI সিস্টেম চুক্তির আসল বেতন, পদবি ও লুকানো শর্তগুলো মিলিয়ে দেখে।',
                    'Multi-engine AI automatically cross-checks actual salary, job title, and hidden penalty clauses.',
                  ),
                },
                {
                  step: '03',
                  title: bi('সহজ বাংলা রিপোর্ট ও ভয়েস', 'Plain Verdict & Voice Guide'),
                  desc: bi(
                    'শ্রম আইন ও এজেন্সির রেকর্ড মিলিয়ে সহজ বাংলা/ইংরেজি রিপোর্ট এবং জরুরি সহায়তা দেয়।',
                    'Cross-checks labor laws and agency records into an easy-to-understand verdict and rescue plan.',
                  ),
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-line bg-[var(--color-surface-2)] p-6">
                  <span className="font-latin inline-block rounded-lg bg-brand px-2.5 py-1 text-xs font-extrabold text-white">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Smart Recruitment Fee Escrow Prototype + Editorial Visual */}
        <section className="mx-auto max-w-6xl px-4 pt-14">
          <div className="grid items-center gap-8 rounded-3xl border border-line bg-white p-6 shadow-xs sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-line bg-[var(--color-surface-2)]">
                <img
                  src="/brand/global-escrow-hero.jpg"
                  alt={bi('নিরাপদ ব্যাংক এসক্রো ও গ্লোবাল অভিবাসন সুরক্ষা', 'Smart Recruitment Fee Escrow and Global Workforce Protection')}
                  width={800}
                  height={450}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
              </div>
              <div className="mt-4 rounded-xl bg-[var(--color-surface-2)] p-4 text-xs leading-relaxed text-ink/75">
                <strong className="text-ink">{bi('কেন ব্যাংক এসক্রো জরুরি:', 'Why Smart Fee Escrow Matters:')}</strong>{' '}
                {bi(
                  'ভিসার টাকা সরাসরি দালালের হাতে না দিয়ে ব্যাংক এসক্রোতে রাখুন। সরকারি সীমার অতিরিক্ত টাকা সাথে সাথে ফেরত পাবেন এবং ফ্লাইট বোর্ডিং কনফার্ম হলেই এজেন্সি পেমেন্ট পাবে।',
                  'Never hand cash directly to brokers. Lock recruitment fees in regulated escrow: illegal overcharges refund instantly, and agency payout occurs only upon verified flight boarding.',
                )}
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div>
                <span className="font-latin inline-block rounded-full border border-safe/25 bg-safe/10 px-3 py-1 text-[11px] font-bold text-safe">
                  SMART RECRUITMENT FEE ESCROW
                </span>
                <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">
                  {bi('টাকা থাকবে নিরাপদ ব্যাংকে, দালালের হাতে নয়', 'Protect Recruitment Fees in Regulated Escrow')}
                </h2>
                <p className="mt-1 text-sm text-ink/70">
                  {bi('গন্তব্য দেশ ও দাবিকৃত টাকার পরিমাণ লিখে ১ ক্লিকে দেখুন এসক্রো কীভাবে আপনার টাকা রক্ষা করে।', 'Enter your destination and demanded fee to see how automated escrow blocks overcharging.')}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-ink/75">
                  {bi('গন্তব্য দেশ', 'Destination Country')}
                  <select value={escCountry} onChange={(e) => setEscCountry(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-line px-3 text-sm font-semibold">
                    <option value="Saudi Arabia">{bi('সৌদি আরব (সীমা ৳১,৬৫,০০০)', 'Saudi Arabia (Cap BDT 165,000)')}</option>
                    <option value="Malaysia">{bi('মালয়েশিয়া (সীমা ৳৭৮,৯৯০)', 'Malaysia (Cap BDT 78,990)')}</option>
                    <option value="UAE">{bi('সংযুক্ত আরব আমিরাত (সীমা ৳১,০৭,৭৮০)', 'UAE (Cap BDT 107,780)')}</option>
                    <option value="Qatar">{bi('কাতার (সীমা ৳১,০০,৭৮০)', 'Qatar (Cap BDT 100,780)')}</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-ink/75">
                  {bi('দালাল বা এজেন্সির দাবিকৃত টাকা (BDT)', 'Demanded Fee (BDT)')}
                  <input type="number" value={escAmount} onChange={(e) => setEscAmount(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-line px-3.5 font-latin text-sm" />
                </label>
              </div>

              <div className="flex flex-wrap gap-3 text-xs font-semibold text-ink">
                <label className="flex items-center gap-2 rounded-xl border border-line px-3.5 py-2.5">
                  <input type="checkbox" checked={escVisaOk} onChange={(e) => setEscVisaOk(e.target.checked)} className="h-4 w-4 accent-[#0E8F5B]" />
                  {bi('আসল ভিসা ও BMET কার্ড যাচাই হয়েছে', 'Official Visa & BMET Verified')}
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-line px-3.5 py-2.5">
                  <input type="checkbox" checked={escBoarded} onChange={(e) => setEscBoarded(e.target.checked)} className="h-4 w-4 accent-[#0E8F5B]" />
                  {bi('বিমানবন্দর বোর্ডিং সম্পন্ন', 'Airport Boarding Confirmed')}
                </label>
                <button
                  type="button"
                  disabled={escBusy}
                  onClick={async () => {
                    setEscBusy(true)
                    try {
                      setEscOut(await simulateSmartEscrow({
                        workerName: 'Migrant Worker',
                        agencyRl: 'RL-1428',
                        country: escCountry,
                        amountBdt: Number(escAmount) || 0,
                        hasValidVisa: escVisaOk,
                        hasBmetClearance: escVisaOk,
                        hasBoardingPass: escBoarded,
                      }))
                    } finally {
                      setEscBusy(false)
                    }
                  }}
                  className="min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                >
                  {escBusy ? bi('হিসাব হচ্ছে...', 'Checking...') : bi('এসক্রো সুরক্ষা দেখুন', 'Check Escrow Protection')}
                </button>
              </div>

              {escOut && (
                <div className="space-y-3 rounded-2xl border border-safe/30 bg-safe/5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-bold">
                    <span className="text-brand">{escOut.escrowId} · {escOut.state}</span>
                    {escOut.autoRefundExcessBdt > 0 && (
                      <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-danger">
                        {bi(`অতিরিক্ত ৳${escOut.autoRefundExcessBdt.toLocaleString('en-US')} অটো-রিফান্ড`, `Excess BDT ${escOut.autoRefundExcessBdt.toLocaleString('en-US')} Auto-Refunded`)}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-ink">{bi(escOut.summaryBn, escOut.summaryEn)}</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {escOut.milestones.map((m) => (
                      <div key={m.step} className={`rounded-xl border p-2.5 ${m.done ? 'border-safe/35 bg-white text-safe' : 'border-line bg-white/60 text-ink/60'}`}>
                        <div className="font-latin text-[10px] font-bold">STEP 0{m.step} · {m.done ? 'DONE' : 'PENDING'}</div>
                        <div className="mt-0.5 font-bold text-ink">{bi(m.labelBn, m.labelEn)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Visible GEO FAQ */}
        <section className="mx-auto max-w-6xl px-4 pb-6 pt-14">
          <div className="mb-8 text-center">
            <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-bold text-brand">
              FAQ · MIGRANT WORKER GUIDE
            </span>
            <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">
              {lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'Frequently Asked Questions'}
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                q: bi('ProbashiShield AI কীভাবে ভুয়া বিদেশি চাকরির চুক্তি ধরে?', 'How does ProbashiShield AI detect fake Gulf contracts?'),
                a: bi('HTML5 Canvas ELA ফরেনসিকস দিয়ে এডিট করা নম্বর ধরে, আরবি/ইংরেজি OCR ও Gemini Vision দিয়ে চুক্তি পড়ে এবং Triple-RAG দিয়ে সৌদি শ্রম আইন (ধারা ৩৮, ৯০, ১০৯ ও ডিসিশন ১৬৬) মিলিয়ে বাংলা ভয়েস ও রিস্ক স্কোর দেয়।', 'Canvas ELA detects whiteout tampering, OCR + Gemini Vision extract true job/salary, and Triple-RAG validates against Gulf labor laws.'),
              },
              {
                q: bi('কফিল পাসপোর্ট আটকে রাখলে বা বেতন না দিলে কী সাহায্য মেলে?', 'What if an employer withholds my passport or salary?'),
                a: bi('পাসপোর্ট আটক সৌদি ডিসিশন ১৬৬ অনুযায়ী অপরাধ। প্রবাসীশিল্ডে রয়েছে ২৪/৭ AI অভিভাবক, আরবি জরুরি ভয়েস কার্ড, বকেয়া বেতন খাতা ও এক-ট্যাপে GPS লোকেশনসহ দূতাবাস EOC-তে SOS পাঠানোর সুবিধা।', 'Retaining passports violates Decision 166. ProbashiShield offers a 24/7 AI Guardian, Arabic audio cards, Wage Ledger, and GPS SOS.'),
              },
              {
                q: bi('এজেন্সির লাইসেন্স (RL নম্বর) কীভাবে যাচাই করব?', 'How can I verify an agency RL license?'),
                a: bi('লগইন ছাড়াই /agency পেজে গিয়ে এজেন্সির নাম, RL নম্বর (যেমন RL-1428) অথবা কফিলের CR নম্বর লিখে ট্রাস্ট স্কোর, WPS কমপ্লায়েন্স ও অভিযোগের ইতিহাস দেখতে পারবেন।', 'Visit /agency (no login required) to search by RL number or Kafil CR and check trust bars, QR certificates, and scam alerts.'),
              },
            ].map((item) => (
              <div key={item.q} className="rounded-2xl border border-line bg-white p-5">
                <h3 className="text-sm font-bold text-brand">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/75">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-4xl px-4 py-14 text-center sm:py-16">
          <div className="rounded-3xl border border-line bg-white p-8 shadow-sm sm:p-12">
            <h2 className="text-2xl font-bold text-brand sm:text-3xl">{t('cta.title')}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink/70 sm:text-base">{t('cta.desc')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/audit" className="rounded-xl bg-brand px-8 py-3.5 font-bold text-white shadow-sm transition hover:bg-brand-dark">
                {t('cta.btn')}
              </Link>
              <Link to="/agency" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-6 py-3.5 font-bold text-ink transition hover:border-brand/40">
                {bi('লাইভ OSINT ও BMET যাচাই', 'Live OSINT & Agency Hub')}
              </Link>
              <Link to="/opensource" className="rounded-xl border border-safe/30 bg-safe/10 px-6 py-3.5 font-bold text-safe transition hover:bg-safe/15">
                {bi('ওপেন-সোর্স (MIT) ও API', 'Open-Source Hub (MIT)')}
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
