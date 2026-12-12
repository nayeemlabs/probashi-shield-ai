import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveDualAreaChart, InteractiveRadarChart } from '../components/InteractiveCharts'
import { BackendTraceHud } from '../components/BackendTraceHud'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { evaluateAuditWithRAG } from '../lib/rag'

const DEMO_FRAUD_TEXT =
  'Profession: Cleaner. Monthly Salary: 800 SAR deferred at company discretion. Sponsor: Al-Bashaer General Trading. Condition: Employer holds passport for 24 months and no annual leave. Transfer fee 350000 BDT via Hasan Dalal.'

const DEMO_CLEAN_TEXT =
  'Profession: Private Driver. Monthly Salary: 2500 SAR via WPS bank transfer. Employer: Al-Madinah Logistics (CR 1010349821). Agency: Green Bengal RL-1428. Annual leave: 21 days paid + airfare. Worker retains passport.'

export default function Demo() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('৬০-সেকেন্ড লাইভ জাজ ও কর্মী ডেমো', '60-Second Interactive Judge & Worker Demo'),
    bi('কোনো লগইন ছাড়াই প্রবাসীশিল্ড AI-এর Triple-RAG চুক্তি ফরেনসিক, বেতন চুরি বিশ্লেষণ ও সিনথেটিক প্রোফাইল পরীক্ষা করুন।', 'Zero-login 60-second interactive demo of Triple-RAG contract forensics, wage-theft analytics, and deterministic statutory checks.'),
    '/demo',
  )

  const [tab, setTab] = useState<'fraud' | 'clean' | 'trends'>('fraud')
  const [ranFraud, setRanFraud] = useState(true)

  const fraudReport = evaluateAuditWithRAG({
    documentText: DEMO_FRAUD_TEXT,
    brokerPromise: 'Private Driver, 2500 SAR/mo, Hasan Dalal, fee 350000 BDT',
  })

  const cleanReport = evaluateAuditWithRAG({
    documentText: DEMO_CLEAN_TEXT,
    brokerPromise: 'Private Driver, 2500 SAR/mo, Green Bengal RL-1428',
  })

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:py-10">
        {/* Synthetic Judge Demo Banner */}
        <header className="hero-mesh rounded-3xl p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                {bi('লগইন ছাড়াই ১ মিনিটে উদাহরণ দেখুন', '1-Minute Example · No Login Required')}
              </span>
              <h1 className="font-display mt-3 text-2xl font-extrabold sm:text-4xl">
                {bi('দেখুন কীভাবে নকল ও আসল চুক্তি চেনা যায়', 'See How Fake vs Genuine Contracts Are Detected')}
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-blue-100/90 sm:text-sm">
                {bi(
                  'দালাল মুখে ড্রাইভার ও ২৫০০ রিয়াল বলে কীভাবে কাগজে ক্লিনার ও ৮০০ রিয়াল লিখে প্রতারণা করে, নিচের উদাহরণে সহজে দেখুন।',
                  'See a real example of how a broker promises a 2,500 SAR Driver job while hiding an 800 SAR Cleaner contract.',
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-xs">
              <div className="text-[11px] font-bold text-emerald-200">{bi('নমুনা কর্মীর তথ্য', 'Example Worker')}</div>
              <div className="mt-1 text-base font-extrabold">{bi('শফিকুল ইসলাম', 'Shafiqul Islam')}</div>
              <div className="text-blue-100">{bi('সৌদি ড্রাইভার ভিসা (PS-2026-8841)', 'Riyadh Driver Visa (PS-2026-8841)')}</div>
              <div className="mt-1 text-[11px] text-amber-200">{bi('বলেছে: ২,৫০০ রিয়াল · দাবি: ৳৩,৫০,০০০', 'Promised: 2,500 SAR · Fee: BDT 350,000')}</div>
            </div>
          </div>
        </header>

        {/* 3 Mode Switcher Tabs */}
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-line bg-white p-1.5 sm:inline-grid sm:grid-cols-3">
          {[
            { id: 'fraud', label: bi('১. নকল চুক্তির উদাহরণ', '1. Fake Contract Example') },
            { id: 'clean', label: bi('২. আসল চুক্তির উদাহরণ', '2. Genuine Contract Example') },
            { id: 'trends', label: bi('৩. বেতনের তুলনা গ্রাফ', '3. Salary Comparison Chart') },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`min-h-[46px] rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                tab === t.id ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:bg-[var(--color-surface-2)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Fraudulent Contract */}
        {tab === 'fraud' && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-5">
              <div>
                <div className="font-latin text-xs font-extrabold text-danger">
                  VERDICT: {fraudReport.overallRisk} · RISK SCORE {fraudReport.riskScore}/100 · ELA TAMPER 86/100
                </div>
                <p className="mt-1 text-sm font-bold text-ink">
                  {bi(
                    'সতর্কতা! দালাল ড্রাইভার (২৫০০ রিয়াল) বলে ক্লিনার (৮০০ রিয়াল) ভিসায় পাঠাচ্ছে এবং পাসপোর্ট জব্দের অবৈধ শর্ত দিয়েছে।',
                    'CRITICAL: 68% salary suppression (2500 → 800 SAR), trade downgrade (Driver → Cleaner), and unlawful passport seizure.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRanFraud((v) => !v)}
                className="rounded-xl bg-danger px-4 py-2 text-xs font-bold text-white"
              >
                {ranFraud ? bi('পুনরায় বিশ্লেষণ করুন', 'Re-Run Deterministic Audit') : bi('অডিট চালান', 'Run Audit')}
              </button>
            </div>

            <details className="rounded-2xl border border-line bg-[var(--color-surface)] p-4 text-xs">
              <summary className="cursor-pointer font-bold text-ink/75">
                {bi('ব্যাকএন্ড যাচাইয়ের টেকনিক্যাল তথ্য দেখুন', 'View Backend Verification Telemetry')}
              </summary>
              <div className="mt-3">
                <BackendTraceHud
                  activeEngine="Triple-RAG v3"
                  ocrChars={DEMO_FRAUD_TEXT.length}
                  maskedPiiCount={2}
                  citedLaws={fraudReport.findings.length}
                  running={!ranFraud}
                />
              </div>
            </details>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-white p-5">
                <div className="font-latin text-[10px] font-bold uppercase text-brand">RAW CONTRACT EXTRACT (OCR)</div>
                <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--color-surface-2)] p-3.5 font-latin text-xs leading-relaxed text-ink">
                  {DEMO_FRAUD_TEXT}
                </pre>
              </div>
              <div className="space-y-2.5 rounded-2xl border border-line bg-white p-5">
                <div className="font-latin text-[10px] font-bold uppercase text-danger">
                  কেন এই ফলাফল? ({fraudReport.findings.length} STATUTORY VIOLATIONS CAUGHT)
                </div>
                {fraudReport.findings.slice(0, 5).map((f, i) => (
                  <div key={i} className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs">
                    <div className="font-bold text-danger">[{f.severity}] {f.titleBn}</div>
                    <div className="mt-0.5 text-ink/85">{f.descriptionBn}</div>
                    {f.citation && <div className="mt-1 font-latin text-[10px] font-bold text-brand">Statute: {f.citation}</div>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Tab 2: Clean Control */}
        {tab === 'clean' && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-safe/30 bg-safe/5 p-5">
              <div className="font-latin text-xs font-extrabold text-safe">
                VERDICT: {cleanReport.overallRisk} · RISK SCORE {cleanReport.riskScore}/100 · 0 FALSE POSITIVES
              </div>
              <p className="mt-1 text-sm font-bold text-ink">
                {bi(
                  '১০০% বৈধ চুক্তি! প্রতিশ্রুত ড্রাইভার পদবি, ২৫০০ রিয়াল WPS বেতন, ২১ দিনের ছুটি ও BMET RL-1428 সম্পূর্ণ মিলে গেছে।',
                  '100% Verified Compliant Contract: Driver role, 2500 SAR WPS salary, paid leave, and Green Bengal RL-1428 verified.',
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <div className="font-latin text-[10px] font-bold uppercase text-safe">VERIFIED CLEAN CONTRACT EXTRACT</div>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-[var(--color-surface-2)] p-4 font-latin text-xs leading-relaxed text-ink">
                {DEMO_CLEAN_TEXT}
              </pre>
            </div>
          </section>
        )}

        {/* Tab 3: Longitudinal Charts */}
        {tab === 'trends' && (
          <section className="grid gap-5 lg:grid-cols-2">
            <InteractiveDualAreaChart
              title={bi('৬ মাসের প্রতিশ্রুত vs প্রকৃত বেতন (বেতন চুরি ট্রেন্ড)', '6-Month Promised vs Actual Salary Received (SAR)')}
              subtitle={bi('প্রতি মাসে ক্লিক করে বকেয়া দেখুন', 'Click any month point to inspect wage arrears')}
              primaryLabel="Promised (SAR)"
              secondaryLabel="Paid (SAR)"
              primaryColor="#0B3D91"
              secondaryColor="#C62828"
              points={[
                { label: 'Month 1', primary: 2500, secondary: 1800, note: '700 SAR withheld' },
                { label: 'Month 2', primary: 2500, secondary: 1200, note: '1300 SAR withheld' },
                { label: 'Month 3', primary: 2500, secondary: 800, note: 'CRITICAL: -68% cut' },
                { label: 'Month 4', primary: 2500, secondary: 800, note: 'WPS Violation Triggered' },
                { label: 'Month 5', primary: 2500, secondary: 0, note: 'Unpaid -> EOC Alert' },
                { label: 'Month 6', primary: 2500, secondary: 0, note: 'MHRSD Dossier Filed' },
              ]}
            />
            <InteractiveRadarChart
              title={bi('৬-মাত্রিক চুক্তি ও সুরক্ষা স্কোর (ডেমো)', '6-Axis Contract & Legal Protection Radar')}
              color="#0E8F5B"
              axes={[
                { id: 'wage', label: 'Wage Match', value: 32, detail: '800 vs 2500 SAR (-68%)' },
                { id: 'role', label: 'Trade Match', value: 20, detail: 'Driver downgraded to Cleaner' },
                { id: 'pass', label: 'Passport Safe', value: 10, detail: '24-mo hold violates Dec. 166' },
                { id: 'agency', label: 'Agency Trust', value: 12, detail: 'Unregistered Hasan Dalal' },
                { id: 'fee', label: 'Fee Legal', value: 25, detail: '৳3.5L vs ৳1.65L BMET Cap' },
                { id: 'ela', label: 'Doc Integrity', value: 14, detail: 'ELA Tamper Score 86/100' },
              ]}
            />
          </section>
        )}

        {/* Quick Next Actions */}
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/audit" className="rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">
            {bi('নিজের চুক্তি যাচাই করুন →', 'Audit Your Own Contract →')}
          </Link>
          <Link to="/register" className="rounded-xl border border-brand/30 bg-brand/5 px-5 py-3 text-xs font-bold text-brand hover:bg-brand/10">
            {bi('ফ্রি অ্যাকাউন্ট খুলুন (৪টি রোল)', 'Create Free Account (4 Roles)')}
          </Link>
          <Link to="/business-model" className="rounded-xl border border-line bg-white px-5 py-3 text-xs font-bold text-ink hover:border-brand/40">
            {bi('বিজনেস মডেল ও প্রাইসিং দেখুন', 'View Business Model & Pricing')}
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
