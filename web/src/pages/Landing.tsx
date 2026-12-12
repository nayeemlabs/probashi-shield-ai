import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { searchGlobalOsint, simulateSmartEscrow, type EscrowSimResult, type OsintSearchResponse } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'

const QUICK_ACTIONS = [
  {
    to: '/audit',
    accent: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    titleBn: 'চুক্তি বা ভিসার ছবি চেক করুন',
    titleEn: 'Check Contract or Visa Photo',
    descBn: 'দালালের দেওয়া কাগজে আসল বেতন ও কাজ ঠিক আছে কি না দেখুন',
    descEn: 'Verify actual salary, job role, and hidden terms before paying',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M9 13h6M9 17h4" />
      </svg>
    ),
  },
  {
    to: '/agency',
    accent: 'bg-blue-400/15 text-blue-200 border-blue-300/30',
    titleBn: 'এজেন্সি বা কোম্পানি যাচাই করুন',
    titleEn: 'Verify Agency or Company',
    descBn: 'লাইসেন্স নম্বর বা কোম্পানির নাম লিখে আসল কি না জানুন',
    descEn: 'Check agency RL license or foreign company authenticity',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M9 12l2 2 4-4" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    to: '/laws',
    accent: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
    titleBn: 'দেশের আইন, আরবি কথা ও হেল্পলাইন',
    titleEn: 'Country Laws, Arabic & Helplines',
    descBn: 'দূতাবাস নম্বর, জরুরি আরবি কথা ও বেতনের হিসাব দেখুন',
    descEn: 'Embassy numbers, spoken Arabic cards, and pay calculators',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4l3 2" />
      </svg>
    ),
  },
  {
    to: '/jobs',
    accent: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    titleBn: 'দালাল ছাড়া সরাসরি বিদেশি চাকরি',
    titleEn: 'Zero-Fee Direct Foreign Jobs',
    descBn: '০ টাকা খরচে যাচাইকৃত কোম্পানির চাকরির তালিকা দেখুন',
    descEn: 'Verified jobs where the employer pays all visa and flight costs',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <rect x="2" y="7" width="20" height="14" rx="2" />
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      </svg>
    ),
  },
]

const SERVICE_CATEGORIES = [
  { id: 'p1_global', bn: '১৯৫ দেশের দূতাবাস নম্বর', en: '195 Embassies & Helplines', subBn: 'জরুরি পুলিশ ও বাংলাদেশ দূতাবাসের ঠিকানা', subEn: 'Emergency numbers & Bangladesh missions' },
  { id: 'p2_agency', bn: 'এজেন্সি ও দালাল চেক', en: 'Agency & Broker Check', subBn: 'লাইসেন্স নম্বর ও ওয়েবসাইটের সত্যতা যাচাই', subEn: 'Check RL licenses & suspicious websites' },
  { id: 'p3_audit', bn: 'চুক্তি ও ভিসার ছবি পরীক্ষা', en: 'Contract & Visa Check', subBn: 'বেতন কমানো বা লুকানো শর্ত ধরা', subEn: 'Spot altered salaries & unfair terms' },
  { id: 'p4_legal', bn: 'বিদেশের শ্রম আইন ও অধিকার', en: 'Foreign Labor Rights', subBn: 'সৌদি, মালয়েশিয়া, দুবাই ও ইউরোপের নিয়ম', subEn: 'Worker rights in Gulf, Asia & Europe' },
  { id: 'p5_fintech', bn: 'ভিসার খরচ ও রেমিট্যান্স হিসাব', en: 'Visa Cost & Remittance', subBn: 'সরকারি ফি সীমা ও ২.৫% বোনাস হিসাব', subEn: 'Official fee caps & 2.5% remittance bonus' },
  { id: 'p6_jobs_vc', bn: 'সরাসরি চাকরি ও ডিজিটাল কার্ড', en: 'Direct Jobs & Worker Card', subBn: 'দালাল ছাড়া চাকরি ও কাজের প্রস্তুতি', subEn: 'Zero-fee jobs & skill readiness' },
  { id: 'p7_family_sos', bn: 'পরিবার ও বিপদে জরুরি সাহায্য', en: 'Family & Emergency SOS', subBn: 'পরিবারকে অবস্থান জানানো ও দূতাবাস SOS', subEn: 'Share safe arrival & emergency SOS' },
  { id: 'p8_health_doc', bn: 'পাসপোর্ট মেয়াদ ও মেডিকেল গাইড', en: 'Passport & Medical Guide', subBn: 'পাসপোর্টের ৬ মাস মেয়াদ ও মেডিকেল প্রস্তুতি', subEn: 'Passport validity & medical check tips' },
  { id: 'p9_voice_bot', bn: 'বাংলা ভয়েস ও হটলাইন সাহায্য', en: 'Voice & Phone Help', subBn: 'পড়তে না পারলে বাংলায় শুনে বুঝুন', subEn: 'Listen in plain Bangla & Arabic' },
  { id: 'p10_b2b_gov', bn: 'এজেন্সি অফিস ও সিকিউরিটি সেবা', en: 'Agency Office & Security', subBn: 'বৈধ এজেন্সির সার্টিফিকেট ও অফিস পোর্টাল', subEn: 'Verified agency badges & bulk tools' },
]

export default function Landing() {
  const { t, lang, bi } = usePrefs()
  const [liveQuery, setLiveQuery] = useState('')
  const [liveBusy, setLiveBusy] = useState(false)
  const [liveOsint, setLiveOsint] = useState<OsintSearchResponse | null>(null)
  const [liveErr, setLiveErr] = useState('')
  const [liveListening, setLiveListening] = useState(false)

  const [escCountry, setEscCountry] = useState('Saudi Arabia')
  const [escAmount, setEscAmount] = useState('350000')
  const [escBusy, setEscBusy] = useState(false)
  const [escOut, setEscOut] = useState<EscrowSimResult | null>(null)

  async function runLandingSearch(queryText: string) {
    const q = queryText.trim()
    if (!q || liveBusy) return
    setLiveBusy(true)
    setLiveErr('')
    try {
      const res = await searchGlobalOsint(q)
      setLiveOsint(res)
    } catch {
      setLiveErr(bi('এই মুহূর্তে তথ্য আনা যায়নি, আবার চেষ্টা করুন।', 'Search unavailable right now, please try again.'))
    } finally {
      setLiveBusy(false)
    }
  }

  usePageSeo(
    bi('প্রবাসী নিরাপত্তা, চুক্তি ও এজেন্সি চেক', 'ProbashiShield AI - Simple Migrant Safety & Contract Check'),
    bi('বিদেশে যাওয়ার আগে চাকরির চুক্তি, ভিসা, এজেন্সি লাইসেন্স ও সরকারি খরচ সহজে বাংলায় চেক করুন। ১৯৫ দেশের দূতাবাস নম্বর ও জরুরি সাহায্য।', 'Easily check foreign job contracts, visas, agency licenses, and official fees in plain Bangla before paying anyone.'),
    '/',
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="flex-1">
        {/* 1. Simple, Friendly Hero + 4 Clear Everyday Action Cards */}
        <section className="hero-mesh relative overflow-hidden text-white">
          <div className="bg-grid-pattern absolute inset-0 opacity-40" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:py-16 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                <span className="text-xs font-semibold text-blue-100">
                  {bi('প্রবাসী ও পরিবারের জন্য ১০০% ফ্রি সেবা', '100% Free Service for Migrant Workers & Families')}
                </span>
              </div>

              <h1 className="font-display text-3xl font-bold leading-snug sm:text-5xl">
                {bi('বিদেশে যাওয়ার আগে প্রতারণা থেকে বাঁচুন', 'Stay Safe Before Paying Any Visa Broker')}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-blue-100/90 sm:text-base">
                {bi(
                  'দালালকে টাকা দেওয়ার আগে আপনার চাকরির কাগজ, ভিসা ও এজেন্সির নাম এখানে সহজে চেক করুন। পড়তে সমস্যা হলে বাংলায় ভয়েস শুনে বুঝে নিন।',
                  'Check your job contract, visa paper, and agency name in plain language before handing over your savings.',
                )}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/audit"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-safe px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-black/20 transition hover:brightness-110"
                >
                  <span>{bi('চুক্তি বা ভিসা চেক করুন', 'Check Contract or Visa')}</span>
                  <span aria-hidden="true">-&gt;</span>
                </Link>
                <Link
                  to="/demo"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-base font-bold text-[#071E4A] shadow-lg shadow-black/15 transition hover:bg-blue-50"
                >
                  {bi('১ মিনিটে উদাহরণ দেখুন', 'See 1-Minute Example')}
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100/85">
                <span>{bi('সরকারি হেল্পলাইন: ১৬১৩৫', 'Govt Helpline: 16135')}</span>
                <span>·</span>
                <span>{bi('১৯৫ দেশের দূতাবাস নম্বর', '195 Countries Covered')}</span>
                <span>·</span>
                <Link to="/verify" className="font-bold text-emerald-300 underline underline-offset-4 hover:text-white">
                  {bi('লাইসেন্স / সার্টিফিকেট চেক ->', 'Verify Certificate ->')}
                </Link>
              </div>
            </div>

            {/* Right: "What do you want to do today?" 4 Big Simple Action Cards */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-white/15 bg-white/8 p-4 backdrop-blur-md sm:p-5">
                <div className="mb-3 px-1 text-xs font-bold text-emerald-200">
                  {bi('আপনি আজ কী করতে চান? যেকোনো একটিতে চাপুন:', 'What would you like to do today? Tap any option:')}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {QUICK_ACTIONS.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-[#081A3A]/90 p-4 transition hover:border-emerald-300/50 hover:bg-[#0B234D]"
                    >
                      <div>
                        <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.accent}`}>
                          {item.icon}
                        </div>
                        <h2 className="mt-3 text-base font-bold text-white group-hover:text-emerald-200">
                          {bi(item.titleBn, item.titleEn)}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-blue-100/75">
                          {bi(item.descBn, item.descEn)}
                        </p>
                      </div>
                      <div className="mt-3 text-xs font-bold text-emerald-300">
                        {bi('শুরু করুন ->', 'Open ->')}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Single Clean Google-Style Search Box */}
        <section className="border-b border-line bg-[var(--color-surface)] py-10">
          <div className="mx-auto max-w-4xl px-4">
            <div className="text-center">
              <h2 className="text-xl font-bold text-ink sm:text-2xl">
                {bi('এজেন্সি, বিদেশি কোম্পানি বা ওয়েবসাইটের নাম লিখে খুঁজুন', 'Search Any Agency, Foreign Company, or Website')}
              </h2>
              <p className="mt-1 text-xs text-ink/65 sm:text-sm">
                {bi('লাইসেন্স নম্বর (যেমন RL-1428) বা কোম্পানির নাম লিখে দেখুন প্রতিষ্ঠানটি আসল কি না।', 'Type an RL license number or company name to check if it is genuine.')}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void runLandingSearch(liveQuery)
              }}
              className="mt-5 flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-[var(--color-surface-2)]/60 pr-2 focus-within:border-brand focus-within:bg-[var(--color-surface)]">
                <input
                  value={liveQuery}
                  onChange={(e) => setLiveQuery(e.target.value)}
                  placeholder={bi('যেমন: RL-1428, Qatar Airways অথবা aramco.com লিখুন...', 'Example: RL-1428, Qatar Airways, or aramco.com...')}
                  className="min-h-[52px] flex-1 bg-transparent px-4 py-3 text-sm text-ink outline-none"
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
                    className={`min-h-[40px] rounded-xl px-3 text-xs font-bold ${
                      liveListening ? 'bg-danger text-white animate-pulse' : 'bg-brand/10 text-brand hover:bg-brand/20'
                    }`}
                  >
                    {liveListening ? bi('শুনছি...', 'Listening...') : bi('মুখে বলুন', 'Speak')}
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={liveBusy || !liveQuery.trim()}
                className="min-h-[52px] rounded-2xl bg-brand px-7 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
              >
                {liveBusy ? bi('খোঁজা হচ্ছে...', 'Checking...') : bi('যাচাই করুন', 'Check Now')}
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-ink/55">{bi('এক ক্লিকে দেখুন:', 'Try an example:')}</span>
              {['Qatar Airways', 'aramco.com', 'Almarai', 'Bangladesh BMET'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setLiveQuery(sample)
                    void runLandingSearch(sample)
                  }}
                  className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-1 font-latin font-semibold text-ink/80 hover:border-brand/40 hover:text-brand"
                >
                  {sample}
                </button>
              ))}
            </div>

            {liveErr && <p className="mt-3 text-center text-xs font-bold text-danger">{liveErr}</p>}
            <LiveOsintPanel result={liveOsint} loading={liveBusy} compact />
          </div>
        </section>

        {/* 3. Simple 2-Input Safe-Money Calculator */}
        <section id="escrow" className="mx-auto max-w-6xl px-4 py-12 sm:py-14">
          <div className="grid items-center gap-8 rounded-3xl border border-line bg-[var(--color-surface)] p-6 shadow-xs sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-line bg-[var(--color-surface-2)]">
                <img
                  src="/brand/global-escrow-hero.jpg"
                  alt={bi('নিরাপদ ভিসা পেমেন্ট ও প্রবাসী সুরক্ষা', 'Safe Visa Fee Calculator and Protection')}
                  width={800}
                  height={450}
                  loading="lazy"
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <span className="inline-block rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
                {bi('সরকারি ভিসা খরচ হিসাব', 'Official Visa Cost Check')}
              </span>
              <h2 className="text-2xl font-bold text-ink sm:text-3xl">
                {bi('দালাল কি সরকারি নিয়মের চেয়ে বেশি টাকা চাচ্ছে?', 'Is Your Broker Asking More Than the Legal Limit?')}
              </h2>
              <p className="text-sm text-ink/70">
                {bi(
                  'দেশ ও টাকার পরিমাণ লিখলেই সাথে সাথে দেখতে পাবেন সরকার নির্ধারিত আসল খরচ কত এবং কত টাকা বেশি চাওয়া হচ্ছে।',
                  'Select your destination country and demanded amount to see the official government limit immediately.',
                )}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-ink/80">
                  {bi('কোন দেশে যেতে চান?', 'Destination Country')}
                  <select
                    value={escCountry}
                    onChange={(e) => setEscCountry(e.target.value)}
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-line px-3 text-sm font-semibold text-ink"
                  >
                    <option value="Saudi Arabia">{bi('সৌদি আরব (সরকারি সীমা ৳১,৬৫,০০০)', 'Saudi Arabia (Limit BDT 165,000)')}</option>
                    <option value="Malaysia">{bi('মালয়েশিয়া (সরকারি সীমা ৳৭৮,৯৯০)', 'Malaysia (Limit BDT 78,990)')}</option>
                    <option value="UAE">{bi('দুবাই / UAE (সরকারি সীমা ৳১,০৭,৭৮০)', 'UAE (Limit BDT 107,780)')}</option>
                    <option value="Qatar">{bi('কাতার (সরকারি সীমা ৳১,০০,৭৮০)', 'Qatar (Limit BDT 100,780)')}</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-ink/80">
                  {bi('কত টাকা চেয়েছে? (টাকায় লিখুন)', 'How Much Money Was Demanded? (BDT)')}
                  <input
                    type="number"
                    value={escAmount}
                    onChange={(e) => setEscAmount(e.target.value)}
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-line px-3.5 font-latin text-sm font-bold text-ink"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={escBusy}
                onClick={async () => {
                  setEscBusy(true)
                  try {
                    setEscOut(
                      await simulateSmartEscrow({
                        workerName: 'Migrant Worker',
                        agencyRl: 'RL-1428',
                        country: escCountry,
                        amountBdt: Number(escAmount) || 0,
                        hasValidVisa: true,
                        hasBmetClearance: true,
                        hasBoardingPass: false,
                      }),
                    )
                  } finally {
                    setEscBusy(false)
                  }
                }}
                className="min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
              >
                {escBusy ? bi('হিসাব হচ্ছে...', 'Calculating...') : bi('সঠিক খরচ হিসাব করুন', 'Calculate Official Cost')}
              </button>

              {escOut && (
                <div className={`space-y-2 rounded-2xl border p-4 text-sm ${escOut.autoRefundExcessBdt > 0 ? 'border-danger/30 bg-danger/5' : 'border-safe/30 bg-safe/5'}`}>
                  {escOut.autoRefundExcessBdt > 0 ? (
                    <div className="text-base font-extrabold text-danger">
                      {bi(
                        `সতর্ক হোন! সরকারি সীমার চেয়ে ৳${escOut.autoRefundExcessBdt.toLocaleString('en-US')} বেশি চাওয়া হচ্ছে।`,
                        `Warning: BDT ${escOut.autoRefundExcessBdt.toLocaleString('en-US')} above the official legal cap!`,
                      )}
                    </div>
                  ) : (
                    <div className="text-base font-extrabold text-safe">
                      {bi('টাকার পরিমাণ সরকারি সীমার ভেতরে আছে।', 'The amount is within the official government limit.')}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed text-ink/80">{bi(escOut.summaryBn, escOut.summaryEn)}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Clean 10-Category Everyday Service Directory */}
        <section id="global-workbench" className="border-y border-line bg-[var(--color-surface)] py-12 sm:py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-ink sm:text-3xl">
                  {bi('এক নজরে আমাদের সব ফ্রি সেবা', 'All Free Services at a Glance')}
                </h2>
                <p className="mt-1 text-sm text-ink/65">
                  {bi('সহজ ১০টি বিভাগে ২০০টির বেশি প্রবাসী সেবা ও ১৯৫ দেশের বাংলাদেশ দূতাবাসের তথ্য সাজানো আছে।', 'Over 200 worker tools and 195 country embassies organized into 10 simple categories.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/tools?tab=countries"
                  className="rounded-xl border border-safe/35 bg-safe/10 px-4 py-2.5 text-xs font-bold text-safe hover:bg-safe/15"
                >
                  {bi('১৯৫ দেশের দূতাবাস নম্বর ->', '195 Embassy Numbers ->')}
                </Link>
                <Link
                  to="/tools"
                  className="rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-dark"
                >
                  {bi('সব সেবা খুলুন ->', 'View All Services ->')}
                </Link>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
              {SERVICE_CATEGORIES.map((cat, idx) => (
                <Link
                  key={cat.id}
                  to={`/tools?pillar=${cat.id}`}
                  className="card-action group flex flex-col justify-between rounded-2xl border border-line bg-[var(--color-surface-2)]/45 p-4 hover:border-brand/45 hover:bg-[var(--color-surface)]"
                >
                  <div>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 font-latin text-xs font-extrabold text-brand">
                      {idx + 1}
                    </span>
                    <h3 className="mt-2.5 text-sm font-bold text-ink group-hover:text-brand">{bi(cat.bn, cat.en)}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink/65">{bi(cat.subBn, cat.subEn)}</p>
                  </div>
                  <div className="mt-3 text-xs font-bold text-brand">
                    {bi('দেখুন ->', 'Open ->')}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Calm 3-Question Everyday FAQ & Simple Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:py-14">
          <h2 className="mb-6 text-center text-2xl font-bold text-ink">
            {lang === 'bn' ? 'সাধারণ কিছু প্রশ্ন ও উত্তর' : 'Common Questions'}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                q: bi('এই সেবা ব্যবহার করতে কি কোনো টাকা লাগে?', 'Does it cost any money to use this?'),
                a: bi('না। প্রবাসী কর্মী ও তাদের পরিবারের জন্য চুক্তি যাচাই, এজেন্সি চেক এবং দূতাবাস নম্বর দেখা সম্পূর্ণ ফ্রি।', 'No. Checking contracts, agencies, and embassy numbers is 100% free for workers and families.'),
              },
              {
                q: bi('কফিল পাসপোর্ট আটকে রাখলে বা বেতন না দিলে কী করব?', 'What if my employer keeps my passport or stops paying?'),
                a: bi('পাসপোর্ট আটকে রাখা বেআইনি। "আইন ও হেল্প" মেনু থেকে জরুরি আরবি ভয়েস কার্ড, দূতাবাস নম্বর ও এক-ট্যাপে SOS সাহায্য নিন।', 'Keeping your passport is illegal. Open Laws & Help for Arabic voice cards, embassy hotlines, and 1-tap SOS.'),
              },
              {
                q: bi('আমি কি বাংলায় ভয়েস শুনে বুঝতে পারব?', 'Can I listen to the results in Bangla voice?'),
                a: bi('হ্যাঁ। চুক্তি চেক ও সব সেবার ফলাফল বড় অক্ষরে বাংলায় লেখা থাকে এবং বাটনে চাপ দিলে বাংলায় পড়ে শোনায়।', 'Yes. Every report and tool result is written in simple Bangla and includes a 1-tap voice reader button.'),
              },
            ].map((item) => (
              <div key={item.q} className="rounded-2xl border border-line bg-[var(--color-surface)] p-5">
                <h3 className="text-sm font-bold text-brand">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/75">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 rounded-3xl border border-line bg-[var(--color-surface)] p-7 text-center shadow-xs sm:p-10">
            <h2 className="text-xl font-bold text-ink sm:text-2xl">{t('cta.title')}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-ink/70">{t('cta.desc')}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/audit" className="rounded-xl bg-brand px-7 py-3 text-sm font-bold text-white transition hover:bg-brand-dark">
                {bi('ফ্রি চুক্তি চেক শুরু করুন', 'Start Free Contract Check')}
              </Link>
              <Link to="/tools" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-6 py-3 text-sm font-bold text-ink hover:border-brand/40">
                {bi('সব সেবা দেখুন', 'Browse All Services')}
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
