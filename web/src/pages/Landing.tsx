import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { evaluateAuditWithRAG } from '../lib/rag'
import { searchGlobalOsint, simulateSmartEscrow, type EscrowSimResult, type OsintSearchResponse } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { RiskMeter } from '../ui/Primitives'

const JOURNEY_STEPS = [
  {
    step: '01',
    stageBn: 'বিদেশ যাওয়ার আগে',
    stageEn: 'Before Paying Anyone',
    titleBn: 'চুক্তি ও এজেন্সি যাচাই',
    titleEn: 'Audit Contract & Agency',
    descBn: 'দালালের দেওয়া চাকরির চুক্তি, বেতন ও BMET লাইসেন্স AI দিয়ে ফ্রি যাচাই করে প্রতারণা ধরুন।',
    descEn: 'Verify job offers, actual salary, hidden clauses, and agency BMET RL licenses before paying.',
    links: [
      { to: '/audit', bn: 'চুক্তি যাচাই', en: 'Audit Contract' },
      { to: '/agency', bn: 'এজেন্সি যাচাই', en: 'Check Agency' },
    ],
  },
  {
    step: '02',
    stageBn: 'ভিসা ও টাকা সুরক্ষা',
    stageEn: 'Visa & Safe Payment',
    titleBn: 'এসক্রো, জিরো-ফি চাকরি ও QR যাচাই',
    titleEn: 'Escrow, Direct Jobs & QR Check',
    descBn: 'দালালমুক্ত জিরো-ফি চাকরি খুঁজুন, ব্যাংক এসক্রো হিসাব করুন এবং ১ সেকেন্ডে QR বা ভিসা লিংক যাচাই করুন।',
    descEn: 'Browse BDT 0 worker-fee jobs, protect fees in escrow, and verify certificates in 1 second.',
    links: [
      { to: '/jobs', bn: 'জিরো-ফি চাকরি', en: 'Direct Jobs' },
      { to: '/verify', bn: 'QR/RL যাচাই', en: 'Public Verify' },
    ],
  },
  {
    step: '03',
    stageBn: 'বিদেশে কর্মস্থলে',
    stageEn: 'While Working Abroad',
    titleBn: '১৯৫ দেশের দূতাবাস, শ্রম আইন ও ভল্ট',
    titleEn: '195 Embassies, Labor Laws & Vault',
    descBn: 'পাসপোর্ট ও বেতন খাতা নিরাপদ ভল্টে রাখুন এবং আরবি/ইংরেজি শ্রম আইন ও রেমিট্যান্স গাইড ব্যবহার করুন।',
    descEn: 'Store encrypted documents, track monthly pay, and access labor laws & remittance calculators.',
    links: [
      { to: '/laws', bn: 'আইন ও আরবি', en: 'Laws & Help' },
      { to: '/vault', bn: 'নিরাপদ ভল্ট', en: 'Safe Vault' },
    ],
  },
  {
    step: '04',
    stageBn: 'জরুরি বিপদ ও পরিবার',
    stageEn: 'Family & Emergency SOS',
    titleBn: 'পরিবার ট্র্যাকিং ও ২৪/৭ দূতাবাস SOS',
    titleEn: 'Family Shield & 24/7 Embassy SOS',
    descBn: 'এক ট্যাপে GPS লোকেশনসহ পরিবার ও বাংলাদেশ দূতাবাসে SOS পাঠান এবং আইনি অভিযোগ নথিভুক্ত করুন।',
    descEn: 'Share live flight/arrival milestones with family and dispatch 1-tap GPS SOS to embassy desks.',
    links: [
      { to: '/family', bn: 'পরিবার ট্র্যাকিং', en: 'Family Shield' },
      { to: '/eoc', bn: 'দূতাবাস SOS', en: 'Embassy EOC' },
    ],
  },
]

const TEN_CATEGORIES = [
  { id: 'p1_global', num: '01', bn: '১৯৫ দেশ ও দূতাবাস ডিরেক্টরি', en: '195 Countries & BD Embassies', subBn: '৬১ আবাসিক + ১৩৪ সমবর্তী মিশন, জরুরি নম্বর ও ফি সীমা', subEn: '61 resident + 134 concurrent missions, emergency dials & fee caps' },
  { id: 'p2_agency', num: '02', bn: 'এজেন্সি, দালাল ও OSINT যাচাই', en: 'Agency, Broker & Live OSINT', subBn: 'BMET RL স্কোর, ভুয়া ওয়েবমেইল ও ডোমেইন ঝুঁকি যাচাই', subEn: 'BMET RL trust tiers, webmail red flags & GLEIF/RDAP checks' },
  { id: 'p3_audit', num: '03', bn: 'চুক্তি ও ভিসা AI ফরেনসিক', en: 'Contract & Visa AI Forensics', subBn: 'ELA টেম্পারিং ডিটেক্টর, OCR ও লুকানো শর্ত শনাক্তকরণ', subEn: 'ELA tamper detection, AR/EN OCR & illegal clause rewriting' },
  { id: 'p4_legal', num: '04', bn: 'গালফ ও গ্লোবাল শ্রম আইন', en: 'Gulf & Global Labor Law RAG', subBn: 'সৌদি, UAE, কাতার, ইউরোপ ও মালয়েশিয়ার আইনি অধিকার', subEn: 'Statutory rights across GCC, EU, UK, Malaysia & East Asia' },
  { id: 'p5_fintech', num: '05', bn: 'স্মার্ট এসক্রো ও রেমিট্যান্স', en: 'Smart Escrow & Remittance', subBn: 'সরকারি ফি সীমা সুরক্ষা, ২.৫% প্রণোদনা ও বকেয়া হিসাব', subEn: 'Fee-cap refund math, 2.5% legal incentive & wage calculators' },
  { id: 'p6_jobs_vc', num: '06', bn: 'জিরো-ফি চাকরি ও ডিজিটাল ওয়ালেট', en: 'Zero-Fee Jobs & W3C Wallet', subBn: 'Employer-Pays চাকরি, স্কিল অ্যাকাডেমি ও অফলাইন ক্রেডেনশিয়াল', subEn: 'Direct-hire jobs, trade readiness & W3C verifiable wallet' },
  { id: 'p7_family_sos', num: '07', bn: 'পরিবার সুরক্ষা ও জরুরি SOS', en: 'Family Tracking & Crisis SOS', subBn: 'GPS বিপদ সংকেত, মাসিক চেক-ইন ও দূতাবাস রেসকিউ ডসিয়ার', subEn: 'Live GPS SOS dispatch, welfare check-ins & rescue dossiers' },
  { id: 'p8_health_doc', num: '08', bn: 'পাসপোর্ট MRZ ও মেডিকেল প্রস্তুতি', en: 'Passport MRZ & GAMCA Health', subBn: 'ICAO পাসপোর্ট চেক-ডিজিট, ৬-মাস মেয়াদ ও মেডিকেল গাইড', subEn: 'ICAO TD3 check-digits, 6-month validity & GAMCA readiness' },
  { id: 'p9_voice_bot', num: '09', bn: 'বাংলা ভয়েস AI ও WhatsApp বট', en: 'Bangla Voice AI & Chatbots', subBn: 'আঞ্চলিক বাংলা ভয়েস, আরবি কার্ড ও ফিচার-ফোন IVR হটলাইন', subEn: 'Bangla TTS/STT, Arabic audio cards & toll-free IVR routing' },
  { id: 'p10_b2b_gov', num: '10', bn: 'B2B কমপ্লায়েন্স, MCP ও সিকিউরিটি', en: 'B2B CSDDD, MCP & Security', subBn: 'EU CSDDD সার্টিফিকেট, ৫টি MCP সার্ভার ও SSRF ফায়ারওয়াল', subEn: 'EU CSDDD audit certs, 5 MCP servers & live security probes' },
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
    bi('২৪/৭ প্রবাসী নিরাপত্তা, ১৯৫ দেশ ও ২০০+ AI টুল', '24/7 AI Guardian for Migrant Workers'),
    bi('১.২ কোটি বাংলাদেশি প্রবাসী শ্রমিকের AI আইনি অভিভাবক: ১৯৫ দেশের দূতাবাস, ২০০টি সুরক্ষা টুল, আরবি চুক্তি অডিট ও GPS SOS।', 'AI legal guardian for Bangladeshi migrant workers: 195-country missions, 200 protection tools, contract forensics & GPS SOS.'),
    '/',
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="flex-1">
        {/* 1. Focused, Calm Hero */}
        <section className="hero-mesh relative overflow-hidden text-white">
          <div className="bg-grid-pattern absolute inset-0 opacity-50" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white p-0.5">
                  <img src="/brand/logo-1024.png" alt="" className="h-5 w-5 object-contain" />
                </span>
                <span className="text-xs font-semibold tracking-wide text-blue-100">
                  {bi('প্রবাসীশিল্ড AI v2.0 · ১৯৫ দেশ · ২০০+ সুরক্ষা টুল', 'ProbashiShield AI v2.0 · 195 Countries · 200 Tools')}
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

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/audit"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-safe px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-black/20 transition hover:brightness-110"
                >
                  <span>{t('hero.cta1')}</span>
                  <span aria-hidden="true">-&gt;</span>
                </Link>
                <Link
                  to="/demo"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-bold text-[#071E4A] shadow-lg shadow-black/15 transition hover:bg-blue-50"
                >
                  {bi('১ মিনিটে লাইভ ডেমো দেখুন', 'Try 60-Second Live Demo')}
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-blue-100/85">
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {bi('শ্রমিকদের জন্য আজীবন ফ্রি', 'Free Forever for Workers')}</span>
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {bi('সরকারি হেল্পলাইন ১৬১৩৫ যুক্ত', 'BMET Helpline 16135 Ready')}</span>
                <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" /> {bi('পাসপোর্ট/তথ্য গোপন রাখা হয়', 'Privacy-First PII Masking')}</span>
              </div>
            </div>

            {/* Clean Contract Forensic Preview Card */}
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
                      type="button"
                      onClick={() => setPreviewMode('fraud')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'fraud' ? 'bg-danger text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {bi('ভুয়া চুক্তি', 'Fraud')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('clean')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'clean' ? 'bg-safe text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {bi('বৈধ চুক্তি', 'Clean')}
                    </button>
                    <button
                      type="button"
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
                        <div className="mt-1 font-latin font-bold text-white">Driver -&gt; <span className="text-red-300">Cleaner</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">KSA Art. 38 Violation</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">{bi('মাসিক বেতন (WPS)', 'Monthly Salary (WPS)')}</div>
                        <div className="mt-1 font-latin font-bold text-white">2,500 -&gt; <span className="text-red-300">800 SAR</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">-68% Wage Deficit</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-blue-100">
                      <span className="font-bold text-emerald-300">{bi('বাংলা সতর্কতা:', 'Bangla Voice:')}</span> &ldquo;{bi('সতর্ক হোন! কন্ট্রাক্টে আপনার কাজ ক্লিনার এবং বেতন মাত্র ৮০০ রিয়াল লেখা আছে।', 'Warning! Your contract lists Cleaner at 800 SAR instead of Driver.')}&rdquo;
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
                      <span className="font-bold text-emerald-300">{bi('নিরাপদ সামারি:', 'Safe Summary:')}</span> &ldquo;{bi('এই চুক্তিটি নিরাপদ। পাসপোর্ট নিজের কাছে রাখা ও বার্ষিক ছুটির অধিকার সংরক্ষিত আছে।', 'Contract verified. Passport custody and annual leave rights are protected.')}&rdquo;
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 text-sm">
                    <textarea
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      rows={2}
                      placeholder={bi('দালালের বার্তা বা ভিসার তথ্য লিখুন...', 'Paste broker offer or visa terms...')}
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
                  </div>
                )}

                <Link
                  to="/audit"
                  className="mt-4 block w-full rounded-xl bg-white py-2.5 text-center text-xs font-bold text-[#071E4A] transition hover:bg-blue-50"
                >
                  {bi('নিজের কন্ট্রাক্ট পরীক্ষা করুন ->', 'Audit Your Own Contract ->')}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Clean 4-Metric Trust Bar */}
        <section className="border-b border-line bg-[var(--color-surface)]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-7 text-center lg:grid-cols-4">
            <div>
              <div className="text-2xl font-extrabold text-brand sm:text-3xl">{bi('১৯৫ দেশ', '195 Countries')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65">{bi('৬১ আবাসিক + ১৩৪ সমবর্তী দূতাবাস', '61 Resident + 134 Concurrent Missions')}</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-safe sm:text-3xl">{bi('২০০+ টুল', '200+ Tools')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65">{bi('১০টি সাজানো ক্যাটাগরিতে বিভক্ত', 'Organized in 10 Clear Categories')}</div>
            </div>
            <div>
              <div className="font-latin text-2xl font-extrabold text-brand sm:text-3xl">50 / 50</div>
              <div className="mt-1 text-xs font-medium text-ink/65">{bi('১০০% RAG একুরেসি বেঞ্চমার্ক', '100% RAG Benchmark Accuracy')}</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-safe sm:text-3xl">{bi('১০০% ফ্রি', '100% Free')}</div>
              <div className="mt-1 text-xs font-medium text-ink/65">{bi('শ্রমিকের জন্য আজীবন ফ্রি + MIT', 'Free Worker Shield + MIT Core')}</div>
            </div>
          </div>
        </section>

        {/* 3. Single Unified Quick Verification Bar */}
        <section className="border-b border-line bg-[var(--color-surface-2)]/50 py-10">
          <div className="mx-auto max-w-5xl px-4">
            <div className="rounded-3xl border border-brand/20 bg-[var(--color-surface)] p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
                    INSTANT VERIFICATION SEARCH
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-ink sm:text-2xl">
                    {bi('যেকোনো বিদেশি কোম্পানি, এজেন্সি বা ওয়েবসাইট যাচাই করুন', 'Verify Any Employer, Agency, or Offer Domain Live')}
                  </h2>
                </div>
                <Link to="/verify" className="rounded-xl border border-brand/25 bg-brand/5 px-3.5 py-2 text-xs font-bold text-brand hover:bg-brand/10">
                  {bi('QR / RL সার্টিফিকেট যাচাই ->', 'QR / RL Verifier ->')}
                </Link>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void runLandingSearch(liveQuery)
                }}
                className="mt-4 flex flex-col gap-2 sm:flex-row"
              >
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-[var(--color-surface-2)]/40 pr-2 focus-within:border-brand focus-within:bg-[var(--color-surface)]">
                  <input
                    value={liveQuery}
                    onChange={(e) => setLiveQuery(e.target.value)}
                    placeholder={bi('লিখুন: Qatar Airways, aramco.com, RL-1428 অথবা hr@visa-agency.xyz...', 'Try: Qatar Airways, aramco.com, RL-1428, or hr@visa-agency.xyz...')}
                    className="min-h-[48px] flex-1 bg-transparent px-4 py-3 text-sm text-ink outline-none"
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
                  className="min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-strong disabled:opacity-50"
                >
                  {liveBusy ? bi('খোঁজা হচ্ছে...', 'Searching...') : bi('লাইভ যাচাই করুন', 'Verify Live')}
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
                  {bi('পূর্ণাঙ্গ এজেন্সি হাব ->', 'Full Agency Hub ->')}
                </Link>
              </div>
              {liveErr && <p className="mt-3 text-xs font-bold text-danger">{liveErr}</p>}
              <LiveOsintPanel result={liveOsint} loading={liveBusy} compact />
            </div>
          </div>
        </section>

        {/* 4. Clear 4-Step Migrant Journey */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="mb-10 text-center">
            <span className="inline-block rounded-full border border-brand/20 bg-brand/5 px-3 py-1 font-latin text-xs font-bold text-brand">
              SIMPLE 4-STEP MIGRANT JOURNEY
            </span>
            <h2 className="mt-3 text-2xl font-bold text-ink sm:text-3xl">
              {bi('আপনি কোন ধাপে আছেন? সহজ ৪ ধাপে সম্পূর্ণ সুরক্ষা', 'Where Are You in Your Journey? 4 Simple Steps')}
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_STEPS.map((item) => (
              <div key={item.step} className="flex flex-col justify-between rounded-2xl border border-line bg-[var(--color-surface)] p-6 shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-latin rounded-lg bg-brand px-2.5 py-1 text-xs font-extrabold text-white">
                      STEP {item.step}
                    </span>
                    <span className="text-[11px] font-bold text-safe">{bi(item.stageBn, item.stageEn)}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-ink">{bi(item.titleBn, item.titleEn)}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink/70">{bi(item.descBn, item.descEn)}</p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-3.5">
                  {item.links.map((lk) => (
                    <Link
                      key={lk.to}
                      to={lk.to}
                      className="rounded-lg border border-brand/25 bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-brand hover:text-white"
                    >
                      {bi(lk.bn, lk.en)}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Clean 10-Category Directory for 200 Tools & 195 Countries (No Clutter) */}
        <section id="global-workbench" className="border-y border-line bg-[var(--color-surface)] py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-latin inline-block rounded-full bg-safe/10 px-3 py-1 text-[11px] font-bold tracking-wider text-safe">
                  ORGANIZED 10-CATEGORY TOOLBOX · 200 FEATURES · 195 COUNTRIES
                </span>
                <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">
                  {bi('সাজানো ১০টি ক্যাটাগরিতে ২০০+ প্রবাসী টুলস ও ১৯৫ দেশের ডাটাবেজ', '200 Protection Tools & 195 Countries, Organized in 10 Categories')}
                </h2>
                <p className="mt-1 text-sm text-ink/65">
                  {bi('যেকোনো ক্যাটাগরিতে ক্লিক করে সরাসরি সেই বিভাগের ২০টি লাইভ টুল ও দূতাবাস তথ্য ব্যবহার করুন।', 'Click any category to open its 20 focused live tools without clutter.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/tools?tab=countries"
                  className="rounded-xl border border-safe/35 bg-safe/10 px-4 py-2.5 text-xs font-bold text-safe hover:bg-safe/15"
                >
                  {bi('১৯৫ দেশের দূতাবাস ডিরেক্টরি ->', '195 Countries & Missions ->')}
                </Link>
                <Link
                  to="/tools"
                  className="rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-strong"
                >
                  {bi('সব ২০০টি ফিচার খুলুন ->', 'Open All 200 Tools ->')}
                </Link>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
              {TEN_CATEGORIES.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/tools?pillar=${cat.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-line bg-[var(--color-surface-2)]/50 p-4 transition hover:border-brand/50 hover:bg-brand/5"
                >
                  <div>
                    <div className="flex items-center justify-between font-latin text-[10px] font-extrabold text-brand">
                      <span>CAT {cat.num}</span>
                      <span className="rounded bg-safe/15 px-1.5 py-0.5 text-safe">20 TOOLS</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-ink group-hover:text-brand">{bi(cat.bn, cat.en)}</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink/65">{bi(cat.subBn, cat.subEn)}</p>
                  </div>
                  <div className="mt-3 font-latin text-[11px] font-bold text-brand">
                    {bi('খুলুন ->', 'Open ->')}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Smart Recruitment Fee Escrow Interactive Simulator */}
        <section id="escrow" className="mx-auto max-w-6xl px-4 pt-14">
          <div className="grid items-center gap-8 rounded-3xl border border-line bg-[var(--color-surface)] p-6 shadow-xs sm:p-10 lg:grid-cols-12">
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
                  <select value={escCountry} onChange={(e) => setEscCountry(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-[var(--color-surface-2)]/40 px-3 text-sm font-semibold text-ink">
                    <option value="Saudi Arabia">{bi('সৌদি আরব (সীমা ৳১,৬৫,০০০)', 'Saudi Arabia (Cap BDT 165,000)')}</option>
                    <option value="Malaysia">{bi('মালয়েশিয়া (সীমা ৳৭৮,৯৯০)', 'Malaysia (Cap BDT 78,990)')}</option>
                    <option value="UAE">{bi('সংযুক্ত আরব আমিরাত (সীমা ৳১,০৭,৭৮০)', 'UAE (Cap BDT 107,780)')}</option>
                    <option value="Qatar">{bi('কাতার (সীমা ৳১,০০,৭৮০)', 'Qatar (Cap BDT 100,780)')}</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-ink/75">
                  {bi('দালাল বা এজেন্সির দাবিকৃত টাকা (BDT)', 'Demanded Fee (BDT)')}
                  <input type="number" value={escAmount} onChange={(e) => setEscAmount(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-xl border border-line bg-[var(--color-surface-2)]/40 px-3.5 font-latin text-sm text-ink" />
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
                  className="min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-strong disabled:opacity-50"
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
                      <div key={m.step} className={`rounded-xl border p-2.5 ${m.done ? 'border-safe/35 bg-[var(--color-surface)] text-safe' : 'border-line bg-[var(--color-surface)]/60 text-ink/60'}`}>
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

        {/* 7. Concise 3-Question FAQ & Final CTA */}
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
                a: bi('ছবির এডিটিং ধরে (ELA Forensics), আরবি/ইংরেজি OCR দিয়ে লেখা পড়ে এবং Triple-RAG দিয়ে শ্রম আইন মিলিয়ে সহজ বাংলা রিপোর্ট ও ভয়েস সতর্কতা দেয়।', 'Canvas ELA detects whiteout tampering, OCR + Vision AI extract true job/salary, and Triple-RAG validates against labor laws.'),
              },
              {
                q: bi('কফিল পাসপোর্ট আটকে রাখলে বা বেতন না দিলে কী সাহায্য মেলে?', 'What if an employer withholds my passport or salary?'),
                a: bi('পাসপোর্ট আটক বেআইনি। এখানে আছে ২৪/৭ AI অভিভাবক, আরবি জরুরি ভয়েস কার্ড, বকেয়া বেতন খাতা এবং এক-ট্যাপে GPS লোকেশনসহ দূতাবাস SOS।', 'Retaining passports is illegal. ProbashiShield offers a 24/7 AI Guardian, Arabic audio cards, Wage Ledger, and GPS SOS.'),
              },
              {
                q: bi('২০০টি ফিচার ও ১৯৫ দেশের দূতাবাস কোথায় পাব?', 'Where can I find all 200 features & 195 embassies?'),
                a: bi('উপরের "সব ফিচার (২০০+)" মেনু বা ১০টি সাজানো ক্যাটাগরি কার্ডে ক্লিক করলেই প্রতিটি বিভাগের লাইভ টুল ও ১৯৫ দেশের বাংলাদেশ দূতাবাসের তথ্য পাবেন।', 'Click "All Tools (200+)" in the top menu or any of the 10 category cards above to access every tool and embassy record.'),
              },
            ].map((item) => (
              <div key={item.q} className="rounded-2xl border border-line bg-[var(--color-surface)] p-5">
                <h3 className="text-sm font-bold text-brand">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/75">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-14 text-center sm:py-16">
          <div className="rounded-3xl border border-line bg-[var(--color-surface)] p-8 shadow-sm sm:p-12">
            <h2 className="text-2xl font-bold text-brand sm:text-3xl">{t('cta.title')}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink/70 sm:text-base">{t('cta.desc')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/audit" className="rounded-xl bg-brand px-8 py-3.5 font-bold text-white shadow-sm transition hover:bg-brand-strong">
                {t('cta.btn')}
              </Link>
              <Link to="/tools" className="rounded-xl border border-brand/30 bg-brand/5 px-6 py-3.5 font-bold text-brand transition hover:bg-brand/10">
                {bi('২০০+ ফিচার ও ১৯৫ দেশ', 'All 200 Tools & 195 DB')}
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
