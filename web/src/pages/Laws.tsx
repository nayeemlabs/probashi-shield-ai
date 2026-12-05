import { useMemo, useState } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { GULF_LABOR_LAW_CORPUS, type LaborLawArticle } from '../lib/rag'
import { usePrefs } from '../lib/prefs'

const TOPIC_LABEL: Record<string, string> = {
  all: 'সব আইন',
  profession: 'পেশা পরিবর্তন',
  wage: 'বেতন ও WPS',
  passport: 'পাসপোর্ট আটক',
  leave: 'ছুটি ও টিকিট',
  recruitment_fee: 'অতিরিক্ত ফি',
}

const CURRENCY_RATE: Record<string, { label: string; bdt: number }> = {
  SAR: { label: 'সৌদি রিয়াল (SAR)', bdt: 32.0 },
  AED: { label: 'দিরহাম (AED)', bdt: 32.7 },
  QAR: { label: 'কাতারি রিয়াল (QAR)', bdt: 33.0 },
  OMR: { label: 'ওমানি রিয়াল (OMR)', bdt: 311.0 },
  MYR: { label: 'মালয়েশিয়ান রিঙ্গিত (MYR)', bdt: 27.2 },
}

const HOTLINES = [
  { country: 'বাংলাদেশ (BMET ও প্রবাসী কল্যাণ)', number: '16135', note: '২৪/৭ সরকারি প্রবাসী হেল্পলাইন (ফ্রি)' },
  { country: 'সৌদি আরব — বাংলাদেশ দূতাবাস (রিয়াদ)', number: '+966 11 419 5300', note: 'শ্রম উইং ও জরুরি পাসপোর্ট সহায়তা' },
  { country: 'সৌদি আরব — কনস্যুলেট জেনারেল (জেদ্দা)', number: '+966 12 687 8465', note: 'পশ্চিম অঞ্চল শ্রম ও আটক সহায়তা' },
  { country: 'সংযুক্ত আরব আমিরাত (আবুধাবি দূতাবাস)', number: '+971 2 446 5100', note: 'শ্রম ও কনস্যুলার ইমার্জেন্সি' },
  { country: 'কাতার (দোহা দূতাবাস)', number: '+974 4467 1927', note: 'জরুরি শ্রম কল্যাণ ডেস্ক' },
  { country: 'মালয়েশিয়া (কুয়ালালামপুর হাইকমিশন)', number: '+60 3 2604 0946', note: 'শ্রমিক সুরক্ষা ও বৈধতা সহায়তা' },
]

export default function Laws() {
  const { lang } = usePrefs()
  const [tab, setTab] = useState<'laws' | 'calc' | 'hotlines'>('laws')
  const [topic, setTopic] = useState<string>('all')
  const [search, setSearch] = useState('')

  // Calculator state
  const [currency, setCurrency] = useState('SAR')
  const [promisedWage, setPromisedWage] = useState('2500')
  const [contractWage, setContractWage] = useState('800')
  const [brokerFeeBDT, setBrokerFeeBDT] = useState('350000')
  const [govCeilingBDT] = useState(165000)

  const filteredLaws = useMemo(() => {
    const q = search.trim().toLowerCase()
    return GULF_LABOR_LAW_CORPUS.filter((art: LaborLawArticle) => {
      if (topic !== 'all' && art.topic !== topic) return false
      if (!q) return true
      return (
        art.article.toLowerCase().includes(q) ||
        art.lawName.toLowerCase().includes(q) ||
        art.legalTextBn.toLowerCase().includes(q) ||
        art.legalTextEn.toLowerCase().includes(q)
      )
    })
  }, [topic, search])

  const rate = CURRENCY_RATE[currency]?.bdt ?? 32
  const pWage = Math.max(0, Number(promisedWage) || 0)
  const cWage = Math.max(0, Number(contractWage) || 0)
  const fee = Math.max(0, Number(brokerFeeBDT) || 0)
  const monthlyLossFX = Math.max(0, pWage - cWage)
  const monthlyLossBDT = Math.round(monthlyLossFX * rate)
  const twoYearLossBDT = monthlyLossBDT * 24
  const excessFeeBDT = Math.max(0, fee - govCeilingBDT)
  const deficitPct = pWage > 0 ? Math.round((monthlyLossFX / pWage) * 100) : 0

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
              PROBASHISHIELD LEGAL & SAFETY HUB
            </span>
            <h1 className="mt-2 text-3xl font-bold text-brand">
              {lang === 'bn' ? 'শ্রম আইন, বেতন ক্যালকুলেটর ও হেল্পলাইন' : 'Labor Laws, Wage Calculator & Hotlines'}
            </h1>
            <p className="mt-1 text-sm text-ink/70">
              {lang === 'bn'
                ? 'বিদেশে যাওয়ার আগে আইনি অধিকার জানুন, দালালের ফি ও বেতনের আসল হিসাব যাচাই করুন।'
                : 'Know your statutory Gulf labor rights, calculate wage gaps, and access 24/7 embassy hotlines.'}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { id: 'laws', label: lang === 'bn' ? '⚖️ গালফ শ্রম আইন' : '⚖️ Gulf Labor Laws' },
            { id: 'calc', label: lang === 'bn' ? '🧮 ফি ও বেতন ক্যালকুলেটর' : '🧮 Fee & Wage Calculator' },
            { id: 'hotlines', label: lang === 'bn' ? '📞 দূতাবাস হেল্পলাইন' : '📞 Embassy Hotlines' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                tab === item.id
                  ? 'bg-brand text-white shadow-sm'
                  : 'border border-line bg-white text-ink/75 hover:border-brand/40'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Labor Law Corpus */}
        {tab === 'laws' && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(TOPIC_LABEL).map(([k, v]) => (
                  <button
                    key={k}
                    onClick={() => setTopic(k)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      topic === k ? 'bg-brand text-white' : 'bg-[var(--color-surface-2)] text-ink/75 hover:text-brand'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="আইন বা ধারা খুঁজুন…"
                className="rounded-lg border border-line px-3.5 py-2 text-sm outline-none focus:border-brand sm:w-60"
              />
            </div>

            <div className="grid gap-4">
              {filteredLaws.map((art) => (
                <article key={art.id} className="rounded-2xl border border-line bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-latin rounded-md bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">
                        {art.jurisdiction}
                      </span>
                      <span className="font-bold text-ink">{art.lawName} — {art.article}</span>
                    </div>
                    <span className={`rounded-full px-3 py-0.5 font-latin text-xs font-bold ${
                      art.violationSeverity === 'CRITICAL' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn'
                    }`}>
                      {art.violationSeverity}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-medium leading-relaxed text-ink">{art.legalTextBn}</p>
                  <p className="mt-2 font-latin text-xs leading-relaxed text-ink/65">{art.legalTextEn}</p>
                  {art.legalTextAr && (
                    <p dir="rtl" className="mt-3 rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-sm text-ink/85">
                      {art.legalTextAr}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Migration Cost & Wage Calculator */}
        {tab === 'calc' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
              <h2 className="text-lg font-bold text-ink">হিসাবের তথ্য দিন</h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">গন্তব্যের মুদ্রা</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand"
                >
                  {Object.entries(CURRENCY_RATE).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">দালালের প্রতিশ্রুত বেতন ({currency})</label>
                  <input
                    type="number"
                    value={promisedWage}
                    onChange={(e) => setPromisedWage(e.target.value)}
                    className="w-full rounded-lg border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">চুক্তিপত্রে লেখা বেতন ({currency})</label>
                  <input
                    type="number"
                    value={contractWage}
                    onChange={(e) => setContractWage(e.target.value)}
                    className="w-full rounded-lg border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">দালাল বা এজেন্সি কত টাকা চাইছে? (BDT)</label>
                <input
                  type="number"
                  value={brokerFeeBDT}
                  onChange={(e) => setBrokerFeeBDT(e.target.value)}
                  className="w-full rounded-lg border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand"
                />
                <p className="mt-1 text-xs text-ink/55">সরকারি রেফারেন্স সিলিং: ৳{govCeilingBDT.toLocaleString('en-US')}</p>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
              <h2 className="text-lg font-bold text-ink">সম্ভাব্য আর্থিক ক্ষতি বিশ্লেষণ</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className={`rounded-xl border p-4 ${deficitPct > 0 ? 'border-danger/30 bg-danger/5' : 'border-safe/30 bg-safe/5'}`}>
                  <div className="text-xs font-semibold text-ink/65">মাসিক বেতন ঘাটতি</div>
                  <div className={`mt-1 font-latin text-2xl font-extrabold ${deficitPct > 0 ? 'text-danger' : 'text-safe'}`}>
                    -{deficitPct}%
                  </div>
                  <div className="text-xs text-ink/70">মাসে ৳{monthlyLossBDT.toLocaleString('en-US')} কম</div>
                </div>
                <div className={`rounded-xl border p-4 ${excessFeeBDT > 0 ? 'border-warn/30 bg-warn/5' : 'border-safe/30 bg-safe/5'}`}>
                  <div className="text-xs font-semibold text-ink/65">অতিরিক্ত দালাল ফি</div>
                  <div className={`mt-1 font-latin text-2xl font-extrabold ${excessFeeBDT > 0 ? 'text-warn' : 'text-safe'}`}>
                    ৳{excessFeeBDT.toLocaleString('en-US')}
                  </div>
                  <div className="text-xs text-ink/70">সরকারি সীমার চেয়ে বেশি</div>
                </div>
              </div>
              <div className="rounded-xl border border-brand/20 bg-[var(--color-surface-2)] p-4">
                <div className="text-xs font-bold text-ink/65">২ বছরের চুক্তিতে মোট ক্ষতি (বেতন ঘাটতি + অতিরিক্ত ফি)</div>
                <div className="mt-1 font-latin text-3xl font-extrabold text-danger">
                  ৳{(twoYearLossBDT + excessFeeBDT).toLocaleString('en-US')}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink/70">
                  অভিবাসন আইন ২০১৩ (ধারা ১৯-২০) ও সৌদি শ্রম আইন (ধারা ৯০) অনুযায়ী, লিখিত চুক্তির বাইরে কম বেতন ও অতিরিক্ত ফি আদায় বেআইনি।
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Hotlines */}
        {tab === 'hotlines' && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {HOTLINES.map((h) => (
              <div key={h.number} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5">
                <div>
                  <div className="text-base font-bold text-ink">{h.country}</div>
                  <div className="mt-1 text-xs text-ink/65">{h.note}</div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <span className="font-latin text-lg font-extrabold text-brand">{h.number}</span>
                  <a
                    href={`tel:${h.number.replace(/\s+/g, '')}`}
                    className="rounded-lg bg-safe px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                  >
                    কল করুন
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
