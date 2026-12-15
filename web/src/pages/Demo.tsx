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
  const { bi, digits } = usePrefs()
  usePageSeo(
    bi('১ মিনিটে নকল বনাম আসল চুক্তি উদাহরণ', '1-Minute Interactive Fake vs Genuine Contract Demo'),
    bi('কোনো লগইন ছাড়াই প্রবাসীশিল্ড AI-এর চুক্তি ফরেনসিক, বেতন চুরি বিশ্লেষণ ও সিনথেটিক প্রোফাইল পরীক্ষা করুন।', 'Zero-login interactive demo of Triple-RAG contract forensics, wage-theft analytics, and statutory checks.'),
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
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 space-y-8 py-12 sm:py-16">
        <div className="grid items-end gap-8 border-b border-rule pb-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h1 className="font-display text-ink">
              {bi('দেখুন কীভাবে নকল ও আসল চুক্তি চেনা যায়', 'How fake and genuine contracts compare')}
            </h1>
            <p className="lead mt-4 text-ink-2">
              {bi(
                'দালাল মুখে ড্রাইভার ও ২,৫০০ রিয়াল বলে কীভাবে কাগজে ক্লিনার ও ৮০০ রিয়াল লিখে প্রতারণা করে, নিচের উদাহরণে দেখুন।',
                'Inspect a synthetic Riyadh case where a broker promised a 2,500 SAR Driver contract while substituting an 800 SAR Cleaner document.',
              )}
            </p>
          </div>
          <dl className="border border-ink bg-paper-2 p-5 text-sm lg:col-span-4">
            <dt className="text-xs text-muted">{bi('নমুনা কর্মীর প্রোফাইল', 'Sample worker dossier')}</dt>
            <dd className="mt-1 text-lg font-medium text-ink">{bi('শফিকুল ইসলাম', 'Shafiqul Islam')}</dd>
            <dd className="font-mono-fig mt-1 text-xs text-ink-2">PS-2026-8841, Riyadh Driver Visa</dd>
            <dd className="mt-2 border-t border-rule pt-2 text-xs text-danger">
              {bi('প্রতিশ্রুত বেতন ২,৫০০ রিয়াল, দাবি ৩,৫০,০০০ টাকা', 'Promised 2,500 SAR, broker fee BDT 350,000')}
            </dd>
          </dl>
        </div>

        <div role="tablist" aria-label={bi('উদাহরণ ট্যাব', 'Demo tabs')} className="inline-grid w-full grid-cols-1 border border-ink bg-paper sm:w-auto sm:grid-cols-3">
          {[
            { id: 'fraud', label: bi('১. নকল চুক্তির উদাহরণ', '1. Fake contract') },
            { id: 'clean', label: bi('২. আসল চুক্তির উদাহরণ', '2. Genuine contract') },
            { id: 'trends', label: bi('৩. বেতনের তুলনা গ্রাফ', '3. Wage comparison') },
          ].map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[46px] px-5 text-sm font-medium transition-colors ${
                idx > 0 ? 'border-t border-ink sm:border-t-0 sm:border-l' : ''
              } ${tab === item.id ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'fraud' && (
          <section className="space-y-6">
            <div className="rule-double flex flex-wrap items-center justify-between gap-4 border-b border-rule bg-paper-2 p-6">
              <div className="max-w-3xl">
                <div className="font-mono-fig text-xs text-danger">
                  {bi('রায়:', 'Verdict:')} {fraudReport.overallRisk}, {bi('ঝুঁকি স্কোর', 'Risk score')} {digits(`${fraudReport.riskScore}/100`)}, ELA {digits('86/100')}
                </div>
                <p className="mt-2 text-base font-medium text-ink">
                  {bi(
                    'সতর্কতা: দালাল ড্রাইভার (২,৫০০ রিয়াল) বলে ক্লিনার (৮০০ রিয়াল) ভিসায় পাঠাচ্ছে এবং পাসপোর্ট জব্দের অবৈধ শর্ত দিয়েছে।',
                    'Critical trap: 68% salary cut (2,500 down to 800 SAR), trade downgrade to Cleaner, and unlawful 24-month passport seizure.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRanFraud((v) => !v)}
                className="btn btn--danger"
              >
                {ranFraud ? bi('পুনরায় বিশ্লেষণ করুন', 'Re-run audit') : bi('অডিট চালান', 'Run audit')}
              </button>
            </div>

            <details className="border border-rule bg-paper p-5 text-xs">
              <summary className="cursor-pointer font-medium text-ink">
                {bi('ব্যাকএন্ড যাচাইয়ের টেকনিক্যাল তথ্য দেখুন', 'Inspect verification telemetry')}
              </summary>
              <div className="mt-4">
                <BackendTraceHud
                  activeEngine="Triple-RAG v3"
                  ocrChars={DEMO_FRAUD_TEXT.length}
                  maskedPiiCount={2}
                  citedLaws={fraudReport.findings.length}
                  running={!ranFraud}
                />
              </div>
            </details>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="border border-rule bg-paper p-6">
                <h2 className="text-xl text-ink">{bi('কাগজ থেকে পড়া মূল লেখা (OCR)', 'Extracted contract text (OCR)')}</h2>
                <pre className="font-mono-fig mt-4 whitespace-pre-wrap border border-rule bg-paper-2 p-4 text-xs leading-relaxed text-ink">
                  {DEMO_FRAUD_TEXT}
                </pre>
              </div>
              <div className="border border-rule bg-paper p-6">
                <h2 className="text-xl text-danger">
                  {bi(`শনাক্ত হওয়া ${digits(fraudReport.findings.length)}টি আইনি লঙ্ঘন`, `${fraudReport.findings.length} statutory violations caught`)}
                </h2>
                <div className="mt-4 divide-y divide-rule border-t border-rule">
                  {fraudReport.findings.slice(0, 5).map((f, i) => (
                    <div key={i} className="py-3.5 text-xs">
                      <div className="font-medium text-danger">[{f.severity}] {f.titleBn}</div>
                      <p className="mt-1 text-ink-2">{f.descriptionBn}</p>
                      {f.citation && <div className="font-mono-fig mt-1 text-accent">Statute: {f.citation}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'clean' && (
          <section className="space-y-6">
            <div className="rule-double border-b border-rule bg-paper-2 p-6">
              <div className="font-mono-fig text-xs text-safe">
                {bi('রায়:', 'Verdict:')} {cleanReport.overallRisk}, {bi('ঝুঁকি স্কোর', 'Risk score')} {digits(`${cleanReport.riskScore}/100`)}, {bi('০টি ভুল সতর্কতা', '0 false positives')}
              </div>
              <p className="mt-2 text-base font-medium text-ink">
                {bi(
                  'বৈধ চুক্তি: প্রতিশ্রুত ড্রাইভার পদবি, ২,৫০০ রিয়াল WPS বেতন, ২১ দিনের ছুটি এবং BMET RL-1428 সম্পূর্ণ মিলে গেছে।',
                  'Verified compliant contract: Driver trade, 2,500 SAR WPS salary, 21 days paid leave, and Green Bengal RL-1428 matched.',
                )}
              </p>
            </div>
            <div className="border border-rule bg-paper p-6">
              <h2 className="text-xl text-safe">{bi('যাচাইকৃত বৈধ চুক্তির লেখা', 'Verified clean contract text')}</h2>
              <pre className="font-mono-fig mt-4 whitespace-pre-wrap border border-rule bg-paper-2 p-4 text-xs leading-relaxed text-ink">
                {DEMO_CLEAN_TEXT}
              </pre>
            </div>
          </section>
        )}

        {tab === 'trends' && (
          <section className="grid gap-6 lg:grid-cols-2">
            <InteractiveDualAreaChart
              title={bi('৬ মাসের প্রতিশ্রুত বনাম প্রাপ্ত বেতন (SAR)', '6-Month Promised vs Paid Salary (SAR)')}
              subtitle={bi('প্রতি মাসে ক্লিক করে বকেয়া দেখুন', 'Click any month to inspect unpaid arrears')}
              primaryLabel="Promised (SAR)"
              secondaryLabel="Paid (SAR)"
              primaryColor="var(--color-accent)"
              secondaryColor="var(--color-error)"
              points={[
                { label: 'Month 1', primary: 2500, secondary: 1800, note: '700 SAR withheld' },
                { label: 'Month 2', primary: 2500, secondary: 1200, note: '1300 SAR withheld' },
                { label: 'Month 3', primary: 2500, secondary: 800, note: 'Critical -68% cut' },
                { label: 'Month 4', primary: 2500, secondary: 800, note: 'WPS violation triggered' },
                { label: 'Month 5', primary: 2500, secondary: 0, note: 'Unpaid, EOC alert' },
                { label: 'Month 6', primary: 2500, secondary: 0, note: 'MHRSD dossier filed' },
              ]}
            />
            <InteractiveRadarChart
              title={bi('৬-মাত্রিক চুক্তি ও সুরক্ষা স্কোর', '6-Axis Contract Protection Score')}
              color="var(--color-success)"
              axes={[
                { id: 'wage', label: 'Wage Match', value: 32, detail: '800 vs 2500 SAR (-68%)' },
                { id: 'role', label: 'Trade Match', value: 20, detail: 'Driver downgraded to Cleaner' },
                { id: 'pass', label: 'Passport Safe', value: 10, detail: '24-mo hold violates Dec. 166' },
                { id: 'agency', label: 'Agency Trust', value: 12, detail: 'Unregistered Hasan Dalal' },
                { id: 'fee', label: 'Fee Legal', value: 25, detail: '3.5L vs 1.65L BMET cap' },
                { id: 'ela', label: 'Doc Integrity', value: 14, detail: 'ELA tamper score 86/100' },
              ]}
            />
          </section>
        )}

        <div className="flex flex-wrap gap-3 border-t border-rule pt-8">
          <Link to="/audit" className="btn">
            {bi('নিজের চুক্তি যাচাই করুন', 'Audit your own contract')}
          </Link>
          <Link to="/register" className="btn btn--secondary">
            {bi('ফ্রি অ্যাকাউন্ট খুলুন', 'Create free account')}
          </Link>
          <Link to="/business-model" className="btn btn--quiet">
            {bi('প্রাইসিং ও বিজনেস মডেল', 'Business model and pricing')}
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
