import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { parseLocaleNumber, toEnDigits, usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { searchGlobalOsint, simulateSmartEscrow, type EscrowSimResult, type OsintSearchResponse } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'

const QUICK_ACTIONS = [
  {
    to: '/audit',
    titleBn: 'চুক্তি বা ভিসার ছবি চেক',
    titleEn: 'Check contract or visa photo',
    descBn: 'দালালের দেওয়া কাগজে আসল বেতন ও শর্ত মিলিয়ে দেখুন।',
    descEn: 'Verify real salary, job role, and hidden clauses before paying.',
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0 text-accent">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M9 13h6M9 17h4" />
      </svg>
    ),
  },
  {
    to: '/agency',
    titleBn: 'এজেন্সি ও কোম্পানি যাচাই',
    titleEn: 'Verify agency or company',
    descBn: 'লাইসেন্স নম্বর বা কোম্পানির নাম লিখে সত্যতা জানুন।',
    descEn: 'Check BMET RL licenses and foreign company records.',
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0 text-accent">
        <path d="M9 12l2 2 4-4" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    to: '/laws',
    titleBn: 'আইন, আরবি কথা ও হেল্পলাইন',
    titleEn: 'Laws, Arabic and helplines',
    descBn: 'দূতাবাস নম্বর, জরুরি আরবি বাক্য ও বেতনের হিসাব।',
    descEn: 'Embassy numbers, spoken Arabic cards, and wage calculators.',
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0 text-accent">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4l3 2" />
      </svg>
    ),
  },
  {
    to: '/jobs',
    titleBn: 'দালাল ছাড়া সরাসরি চাকরি',
    titleEn: 'Zero-fee direct foreign jobs',
    descBn: '০ টাকা খরচে যাচাইকৃত বিদেশি কোম্পানির চাকরি।',
    descEn: 'Verified jobs where the employer pays visa and flight costs.',
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0 text-accent">
        <rect x="2" y="7" width="20" height="14" />
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      </svg>
    ),
  },
]

const SERVICE_CATEGORIES = [
  { id: 'p1_global', bn: '১৯৫ দেশের দূতাবাস নম্বর', en: '195 embassies and helplines', subBn: 'জরুরি পুলিশ ও বাংলাদেশ দূতাবাসের ঠিকানা', subEn: 'Emergency numbers and Bangladesh missions' },
  { id: 'p2_agency', bn: 'এজেন্সি ও দালাল চেক', en: 'Agency and broker check', subBn: 'লাইসেন্স নম্বর ও ওয়েবসাইটের সত্যতা যাচাই', subEn: 'Check RL licenses and suspicious websites' },
  { id: 'p3_audit', bn: 'চুক্তি ও ভিসার ছবি পরীক্ষা', en: 'Contract and visa inspection', subBn: 'বেতন কমানো বা লুকানো শর্ত ধরা', subEn: 'Spot altered salaries and unfair terms' },
  { id: 'p4_legal', bn: 'বিদেশের শ্রম আইন ও অধিকার', en: 'Foreign labor rights', subBn: 'সৌদি, মালয়েশিয়া, দুবাই ও ইউরোপের নিয়ম', subEn: 'Worker rights in Gulf, Asia and Europe' },
  { id: 'p5_fintech', bn: 'ভিসার খরচ ও রেমিট্যান্স হিসাব', en: 'Visa cost and remittance', subBn: 'সরকারি ফি সীমা ও ২.৫% বোনাস হিসাব', subEn: 'Official fee caps and 2.5% remittance bonus' },
  { id: 'p6_jobs_vc', bn: 'সরাসরি চাকরি ও ডিজিটাল কার্ড', en: 'Direct jobs and worker card', subBn: 'দালাল ছাড়া চাকরি ও কাজের প্রস্তুতি', subEn: 'Zero-fee jobs and skill readiness' },
  { id: 'p7_family_sos', bn: 'পরিবার ও বিপদে জরুরি সাহায্য', en: 'Family and emergency SOS', subBn: 'পরিবারকে অবস্থান জানানো ও দূতাবাস SOS', subEn: 'Share safe arrival and emergency SOS' },
  { id: 'p8_health_doc', bn: 'পাসপোর্ট মেয়াদ ও মেডিকেল গাইড', en: 'Passport and medical guide', subBn: 'পাসপোর্টের ৬ মাস মেয়াদ ও মেডিকেল প্রস্তুতি', subEn: 'Passport validity and medical check tips' },
  { id: 'p9_voice_bot', bn: 'বাংলা ভয়েস ও হটলাইন সাহায্য', en: 'Voice and phone help', subBn: 'পড়তে না পারলে বাংলায় শুনে বুঝুন', subEn: 'Listen in plain Bangla and Arabic' },
  { id: 'p10_b2b_gov', bn: 'এজেন্সি অফিস ও সিকিউরিটি সেবা', en: 'Agency office and security', subBn: 'বৈধ এজেন্সির সার্টিফিকেট ও অফিস পোর্টাল', subEn: 'Verified agency badges and bulk tools' },
]

export default function Landing() {
  const { t, lang, bi, digits, fmtNum } = usePrefs()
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
    bi('প্রবাসী নিরাপত্তা, চুক্তি ও এজেন্সি চেক', 'ProbashiShield AI - Simple Migrant Safety and Contract Check'),
    bi('বিদেশে যাওয়ার আগে চাকরির চুক্তি, ভিসা, এজেন্সি লাইসেন্স ও সরকারি খরচ সহজে বাংলায় চেক করুন। ১৯৫ দেশের দূতাবাস নম্বর ও জরুরি সাহায্য।', 'Check foreign job contracts, visas, agency licenses, and official fees in plain Bangla before paying anyone.'),
    '/',
  )

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />

      <main id="main" className="flex-1">
        {/* 1. Hero (Counter posture on warm oat paper, live verification counter beside editorial headline) */}
        <section className="border-b border-rule bg-paper py-12 sm:py-16 lg:flex lg:min-h-[calc(100dvh-68px)] lg:items-center lg:py-20">
          <div className="container">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-6">
                <h1 className="font-display text-ink">
                  {bi('বিদেশে যাওয়ার আগে প্রতারণা থেকে বাঁচুন', 'Verify every foreign contract before paying')}
                </h1>

                <p className="lead mt-6 text-ink-2">
                  {bi(
                    'দালালকে টাকা দেওয়ার আগে আপনার চাকরির কাগজ, ভিসা ও এজেন্সি বাংলায় যাচাই করুন। পড়তে সমস্যা হলে ভয়েস শুনে বুঝে নিন।',
                    'Check your job contract, visa paper, and recruiting agency in plain language before handing over your savings.',
                  )}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link to="/audit" className="btn">
                    {bi('চুক্তি বা ভিসা চেক করুন', 'Check contract or visa')}
                  </Link>
                  <Link to="/demo" className="btn btn--secondary">
                    {bi('১ মিনিটে উদাহরণ দেখুন', 'See 1-minute example')}
                  </Link>
                </div>

                <dl className="mt-10 grid grid-cols-3 border-t border-rule pt-5 text-sm">
                  <div className="pr-3">
                    <dt className="text-xs text-muted">{bi('সরকারি হেল্পলাইন', 'Official helpline')}</dt>
                    <dd className="font-mono-fig mt-1 text-base font-medium text-ink">{digits('16135')}</dd>
                  </div>
                  <div className="border-l border-rule px-3">
                    <dt className="text-xs text-muted">{bi('দূতাবাস ও হটলাইন', 'Countries covered')}</dt>
                    <dd className="font-mono-fig mt-1 text-base font-medium text-ink">{bi('১৯৫ দেশ', '195 nations')}</dd>
                  </div>
                  <div className="border-l border-rule pl-3">
                    <dt className="text-xs text-muted">{bi('তাৎক্ষণিক যাচাই', 'Instant lookup')}</dt>
                    <dd className="mt-1">
                      <Link to="/verify" className="link-signal text-sm font-medium">
                        {bi('সার্টিফিকেট চেক', 'Verify license')}
                      </Link>
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right 6 columns: Editorial Migrant Portrait Plate + Live Verification Counter */}
              <div className="lg:col-span-6">
                <div className="border border-ink bg-paper-2">
                  <figure className="m-0 border-b border-rule bg-paper">
                    <img
                      src="/brand/migrant-passport-hero.jpg"
                      alt={bi('হাসিমুখে বাংলাদেশি পাসপোর্ট ও চাকরির চুক্তিপত্র হাতে একজন প্রবাসী কর্মী', 'Smiling Bangladeshi migrant worker holding a green Bangladesh passport and job contract paper')}
                      width={1280}
                      height={720}
                      fetchPriority="high"
                      className="aspect-[16/9] w-full object-cover object-top"
                    />
                    <figcaption className="border-t border-rule bg-paper px-5 py-2.5 text-xs text-muted">
                      {bi(
                        'বিদেশে যাত্রার আগেই পাসপোর্ট, ভিসা ও চাকরির কাগজ নিরাপদে যাচাই করুন।',
                        'Verify your passport, visa, and job contract safely before departure.',
                      )}
                    </figcaption>
                  </figure>

                  <div className="border-b border-rule p-5 sm:p-6">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void runLandingSearch(liveQuery)
                      }}
                    >
                      <label htmlFor="landing-osint-input" className="block text-sm font-medium text-ink">
                        {bi('এজেন্সি, বিদেশি কোম্পানি বা ওয়েবসাইট যাচাই করুন', 'Check an agency, foreign employer, or domain')}
                      </label>
                      <p className="mt-1 text-xs text-muted">
                        {bi('লাইসেন্স নম্বর (যেমন RL-1428) বা কোম্পানির নাম লিখুন।', 'Enter a BMET RL number, company name, or website address.')}
                      </p>

                      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <input
                          id="landing-osint-input"
                          name="query"
                          type="search"
                          value={liveQuery}
                          onChange={(e) => setLiveQuery(e.target.value)}
                          placeholder={bi('RL-1428, Qatar Airways বা aramco.com', 'RL-1428, Qatar Airways, or aramco.com')}
                          className="field flex-1"
                        />
                        <div className="flex gap-2">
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
                              className="btn btn--quiet"
                            >
                              {liveListening ? bi('শুনছি…', 'Listening…') : bi('মুখে বলুন', 'Speak')}
                            </button>
                          )}
                          <button
                            type="submit"
                            disabled={liveBusy || !liveQuery.trim()}
                            className="btn btn--secondary flex-1 sm:flex-none"
                          >
                            {liveBusy ? bi('খোঁজা হচ্ছে…', 'Checking…') : bi('যাচাই করুন', 'Check')}
                          </button>
                        </div>
                      </div>
                    </form>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-muted">{bi('নমুনা:', 'Try:')}</span>
                      {['Qatar Airways', 'aramco.com', 'Almarai', 'Bangladesh BMET'].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => {
                            setLiveQuery(sample)
                            void runLandingSearch(sample)
                          }}
                          className="border border-rule bg-paper px-2.5 py-1 text-xs text-ink-2 transition-colors hover:border-ink hover:text-ink"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>

                    {liveErr && (
                      <p role="alert" className="mt-3 text-xs text-danger">
                        {liveErr}
                      </p>
                    )}
                    <LiveOsintPanel result={liveOsint} loading={liveBusy} compact />
                  </div>

                  {/* 4 Everyday Service Destinations separated strictly by 1px hairlines (no nested cards) */}
                  <div className="grid divide-y divide-rule bg-paper sm:grid-cols-2 sm:divide-y-0">
                    {QUICK_ACTIONS.map((item, index) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={`group flex flex-col justify-between p-5 no-underline transition-colors hover:bg-paper-2 ${
                          index >= 2 ? 'sm:border-t sm:border-rule' : ''
                        } ${index % 2 === 1 ? 'sm:border-l sm:border-rule' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5">{item.icon}</span>
                          <div className="min-w-0">
                            <div className="text-base font-medium text-ink group-hover:text-accent">
                              {bi(item.titleBn, item.titleEn)}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-2">
                              {bi(item.descBn, item.descEn)}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Official Visa Fee Calculator (Split composition on Paper-2 band) */}
        <section id="escrow" className="border-b border-rule bg-paper-2 py-[var(--section-gap-s)]">
          <div className="container">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <figure className="m-0 lg:col-span-5">
                <div className="specimen-plate">
                  <img
                    src="/brand/global-escrow-hero.jpg"
                    alt={bi('নিরাপদ ভিসা পেমেন্ট ও প্রবাসী সুরক্ষা', 'Safe visa fee calculation and migrant worker protection')}
                    width={800}
                    height={450}
                    loading="lazy"
                  />
                </div>
                <figcaption className="mt-3 text-xs text-muted">
                  {bi(
                    'সরকারি নির্ধারিত সর্বোচ্চ অভিবাসন ব্যয়সীমা বনাম দালালের দাবি করা টাকার তুলনা।',
                    'Official BMET migration cost ceilings compared against broker fee demands.',
                  )}
                </figcaption>
              </figure>

              <div className="lg:col-span-7">
                <h2 className="font-display text-ink">
                  {bi('দালাল কি সরকারি সীমার চেয়ে বেশি টাকা চাচ্ছে', 'Check if a broker asks above the legal fee cap')}
                </h2>
                <p className="lead mt-4 text-ink-2">
                  {bi(
                    'দেশ ও টাকার পরিমাণ লিখলেই দেখতে পাবেন সরকার নির্ধারিত আসল খরচ কত এবং কত টাকা অতিরিক্ত চাওয়া হচ্ছে।',
                    'Choose the destination country and enter the demanded fee to calculate any unlawful overcharge immediately.',
                  )}
                </p>

                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="escrow-country" className="block text-sm font-medium text-ink">
                      {bi('কোন দেশে যেতে চান', 'Destination country')}
                    </label>
                    <select
                      id="escrow-country"
                      name="country"
                      value={escCountry}
                      onChange={(e) => setEscCountry(e.target.value)}
                      className="field mt-2"
                    >
                      <option value="Saudi Arabia">{bi('সৌদি আরব (সরকারি সীমা ৳১,৬৫,০০০)', 'Saudi Arabia (cap BDT 165,000)')}</option>
                      <option value="Malaysia">{bi('মালয়েশিয়া (সরকারি সীমা ৳৭৮,৯৯০)', 'Malaysia (cap BDT 78,990)')}</option>
                      <option value="UAE">{bi('দুবাই / UAE (সরকারি সীমা ৳১,০৭,৭৮০)', 'UAE (cap BDT 107,780)')}</option>
                      <option value="Qatar">{bi('কাতার (সরকারি সীমা ৳১,০০,৭৮০)', 'Qatar (cap BDT 100,780)')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="escrow-amount" className="block text-sm font-medium text-ink">
                      {bi('কত টাকা চেয়েছে (টাকায়)', 'Amount demanded (BDT)')}
                    </label>
                    <input
                      id="escrow-amount"
                      name="amount"
                      type="text"
                      inputMode="numeric"
                      value={digits(escAmount)}
                      onChange={(e) => setEscAmount(toEnDigits(e.target.value).replace(/[^\d]/g, ''))}
                      className="field font-mono-fig mt-2"
                    />
                  </div>
                </div>

                <div className="mt-5">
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
                            amountBdt: parseLocaleNumber(escAmount),
                            hasValidVisa: true,
                            hasBmetClearance: true,
                            hasBoardingPass: false,
                          }),
                        )
                      } finally {
                        setEscBusy(false)
                      }
                    }}
                    className="btn btn--secondary"
                  >
                    {escBusy ? bi('হিসাব হচ্ছে…', 'Calculating…') : bi('সঠিক খরচ হিসাব করুন', 'Calculate official cost')}
                  </button>
                </div>

                {escOut && (
                  <div role="status" className="rule-double mt-6 border-b border-rule bg-paper p-5">
                    {escOut.autoRefundExcessBdt > 0 ? (
                      <div className="font-mono-fig text-lg font-medium text-danger">
                        {bi(
                          `সতর্কতা: সরকারি সীমার চেয়ে ৳${fmtNum(escOut.autoRefundExcessBdt)} বেশি চাওয়া হচ্ছে।`,
                          `Overcharge alert: BDT ${fmtNum(escOut.autoRefundExcessBdt)} above the legal ceiling.`,
                        )}
                      </div>
                    ) : (
                      <div className="text-lg font-medium text-safe">
                        {bi('টাকার পরিমাণ সরকারি সীমার ভেতরে আছে।', 'The quoted amount is within the official government ceiling.')}
                      </div>
                    )}
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">
                      {bi(escOut.summaryBn, escOut.summaryEn)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Ruled Index of 10 Service Pillars (Map / Diagram Index composition on warm oat paper) */}
        <section id="global-workbench" className="border-b border-rule bg-paper py-[var(--section-gap)]">
          <div className="container">
            <div className="grid items-end gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="font-display text-ink">
                  {bi('এক নজরে আমাদের সব ফ্রি সেবা', 'All free worker services by category')}
                </h2>
                <p className="lead mt-4 text-ink-2">
                  {bi(
                    'সহজ ১০টি বিভাগে ২০০টির বেশি প্রবাসী সেবা এবং ১৯৫ দেশের বাংলাদেশ দূতাবাসের তথ্য সাজানো আছে।',
                    'More than 200 verification tools and 195 country diplomatic directories arranged into 10 plain categories.',
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
                <Link to="/tools?tab=countries" className="btn btn--quiet">
                  {bi('১৯৫ দেশের দূতাবাস নম্বর', '195 embassy numbers')}
                </Link>
                <Link to="/tools" className="btn btn--secondary">
                  {bi('সব সেবা খুলুন', 'Open all services')}
                </Link>
              </div>
            </div>

            <ol className="mt-12 grid border-t-2 border-ink md:grid-cols-2">
              {SERVICE_CATEGORIES.map((cat, idx) => (
                <li
                  key={cat.id}
                  className={`border-b border-rule ${idx % 2 === 1 ? 'md:border-l md:border-rule' : ''}`}
                >
                  <Link
                    to={`/tools?pillar=${cat.id}`}
                    className="group flex items-baseline gap-4 px-2 py-5 no-underline transition-colors hover:bg-paper-2 sm:px-5"
                  >
                    <span className="font-mono-fig w-7 shrink-0 text-sm text-muted">
                      {digits(String(idx + 1).padStart(2, '0'))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-medium text-ink group-hover:text-accent">
                        {bi(cat.bn, cat.en)}
                      </span>
                      <span className="mt-1 block text-sm text-ink-2">
                        {bi(cat.subBn, cat.subEn)}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-accent underline-offset-4 group-hover:underline">
                      {bi('খুলুন', 'Open')}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 4. Common Questions (Rows composition) & Quiet Close (job: try) */}
        <section className="bg-paper py-[var(--section-gap-s)]">
          <div className="container">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="font-display text-ink">
                  {lang === 'bn' ? 'সাধারণ কিছু প্রশ্ন ও উত্তর' : 'Common questions'}
                </h2>
              </div>

              <div className="divide-y divide-rule border-t border-rule lg:col-span-8">
                {[
                  {
                    q: bi('এই সেবা ব্যবহার করতে কি কোনো টাকা লাগে?', 'Does it cost any money to use this?'),
                    a: bi(
                      'না। প্রবাসী কর্মী ও তাদের পরিবারের জন্য চুক্তি যাচাই, এজেন্সি চেক এবং দূতাবাস নম্বর দেখা সম্পূর্ণ ফ্রি।',
                      'No. Checking contracts, verifying agencies, and looking up embassy contacts is completely free for workers and families.',
                    ),
                  },
                  {
                    q: bi('কফিল পাসপোর্ট আটকে রাখলে বা বেতন না দিলে কী করব?', 'What if an employer holds my passport or withholds salary?'),
                    a: bi(
                      'পাসপোর্ট আটকে রাখা বেআইনি। আইন ও হেল্প পাতায় জরুরি আরবি ভয়েস কার্ড, দূতাবাস নম্বর ও এক-ট্যাপে SOS সাহায্য পাবেন।',
                      'Confiscating a worker passport is illegal. Open Laws and Help for Arabic voice cards, embassy hotlines, and one-tap SOS.',
                    ),
                  },
                  {
                    q: bi('আমি কি বাংলায় ভয়েস শুনে ফলাফল বুঝতে পারব?', 'Can I listen to results in Bangla voice?'),
                    a: bi(
                      'হ্যাঁ। চুক্তি চেক ও সব সেবার ফলাফল বড় অক্ষরে বাংলায় লেখা থাকে এবং শুনুন বাটনে চাপ দিলে বাংলায় পড়ে শোনায়।',
                      'Yes. Every audit report and tool result is written in clear Bangla and includes a one-tap voice reader.',
                    ),
                  },
                ].map((item) => (
                  <div key={item.q} className="grid gap-3 py-6 sm:grid-cols-12">
                    <h3 className="text-lg text-ink sm:col-span-5">{item.q}</h3>
                    <p className="text-sm leading-relaxed text-ink-2 sm:col-span-7">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rule-double mt-14 flex flex-col items-start justify-between gap-6 border-b border-rule bg-paper-2 p-6 sm:flex-row sm:items-center sm:p-10">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl text-ink sm:text-3xl">{t('cta.title')}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{t('cta.desc')}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/audit" className="btn btn--secondary">
                  {bi('ফ্রি চুক্তি চেক শুরু করুন', 'Start free contract check')}
                </Link>
                <Link to="/tools" className="btn btn--quiet">
                  {bi('সব সেবা দেখুন', 'Browse all services')}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
