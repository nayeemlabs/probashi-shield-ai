import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function BusinessModel() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('বিজনেস মডেল, প্রাইসিং ও SaaS রোডম্যাপ', 'Business Model, Pricing & SaaS Rollout'),
    bi('শ্রমিকদের জন্য আজীবন ৳০ ফ্রি। B2B এজেন্সি SaaS, ভেরিফায়েড ট্রাস্ট ব্যাজ এবং গ্লোবাল ESG কমপ্লায়েন্স রেভিনিউ আর্কিটেকচার।', 'Always ৳0 forever for migrant workers. Funded via B2B agency SaaS, verified trust badges, and global supply-chain ESG compliance.'),
    '/business-model',
  )

  const [agencies, setAgencies] = useState(25)
  const [auditsPerMonth, setAuditsPerMonth] = useState(400)
  const monthlyMrr = agencies * 15000 + auditsPerMonth * 299
  const monthlyAiCost = auditsPerMonth * 3 + agencies * 120
  const grossMarginPct = Math.round(((monthlyMrr - monthlyAiCost) / Math.max(1, monthlyMrr)) * 100)

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:py-10">
        <header className="hero-mesh rounded-3xl p-6 text-white sm:p-10">
          <span className="font-latin inline-flex rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold">
            REVENUE ARCHITECTURE &amp; EXECUTION PLAN
          </span>
          <h1 className="font-display mt-3 text-3xl font-extrabold sm:text-4xl">
            {bi('শ্রমিকদের জন্য আজীবন ৳০ ফ্রি — B2B ও গ্লোবাল কমপ্লায়েন্স ফান্ডেড SaaS', '৳0 Forever for Workers. Partner & Enterprise-Funded Global SaaS.')}
          </h1>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-blue-100/90 sm:text-sm">
            {bi(
              'স্বচ্ছ আর্থিক ঘোষণা: বর্তমানে প্ল্যাটফর্মটি পাইলট ও প্রি-রেভিনিউ পর্যায়ে (Realized Revenue: ৳০) রয়েছে। নিচের মডেলটি আমাদের ৯০-দিনের পাইলট ও B2B/B2G স্কেলিং পরিকল্পনা।',
              'Transparent stage disclosure: Currently in free pilot & pre-revenue execution stage (Realized Revenue: ৳0). Below is our 90-day pilot and B2B/B2G monetization architecture.',
            )}
          </p>
        </header>

        {/* 3 Core Pricing & Revenue Tiers */}
        <section className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-safe/35 bg-white p-6">
            <span className="font-latin rounded-full bg-safe/10 px-2.5 py-0.5 text-[10px] font-bold text-safe">MIGRANT WORKERS &amp; FAMILIES</span>
            <div className="mt-3 font-latin text-3xl font-extrabold text-safe">৳0 Forever</div>
            <h2 className="mt-1 text-base font-bold text-ink">{bi('কোর শ্রমিক সুরক্ষা', 'Core Worker Protection')}</h2>
            <ul className="mt-3 space-y-2 text-xs text-ink/80">
              <li>✓ {bi('চুক্তি ও ভিসা OCR + ELA ফরেনসিক', 'Contract & Visa OCR + ELA Forensics')}</li>
              <li>✓ {bi('২৪/৭ বাংলা AI অভিভাবক ও আরবি ভয়েস কার্ড', '24/7 Bangla AI Guardian & Arabic Voice Cards')}</li>
              <li>✓ {bi('পাসপোর্ট ভল্ট ও ইমার্জেন্সি GPS SOS', 'Encrypted Passport Vault & GPS SOS')}</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-brand/35 bg-white p-6">
            <span className="font-latin rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">B2B AGENCY &amp; EMPLOYER SAAS</span>
            <div className="mt-3 font-latin text-3xl font-extrabold text-brand">৳15,000<span className="text-sm font-semibold text-ink/60">/mo*</span></div>
            <h2 className="mt-1 text-base font-bold text-ink">{bi('৯০-দিন ফ্রি পাইলট → প্রো প্ল্যান', '90-Day Free Pilot → Pro SaaS')}</h2>
            <ul className="mt-3 space-y-2 text-xs text-ink/80">
              <li>✓ {bi('বাল্ক চুক্তি কমপ্লায়েন্স ও Compliance API', 'Bulk Contract Audits & ps_live_ API Keys')}</li>
              <li>✓ {bi('লাইভ এম্বেডেবল SVG ভেরিফায়েড ব্যাজ', 'Live Embeddable SVG Verified Trust Badge')}</li>
              <li>✓ {bi('Kafil অভিযোগ-ইতিহাস ও WPS ড্যাশবোর্ড', 'Kafil History & WPS Tracking Dashboard')}</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-line bg-white p-6">
            <span className="font-latin rounded-full bg-warn/10 px-2.5 py-0.5 text-[10px] font-bold text-warn">B2C PREMIUM &amp; B2G ESG</span>
            <div className="mt-3 font-latin text-3xl font-extrabold text-ink">৳299<span className="text-sm font-semibold text-ink/60"> / dossier*</span></div>
            <h2 className="mt-1 text-base font-bold text-ink">{bi('ভেরিফায়েড সার্টিফিকেট ও গ্লোবাল ESG', 'QR Audit Certificate & EU CSDDD')}</h2>
            <ul className="mt-3 space-y-2 text-xs text-ink/80">
              <li>✓ {bi('~৳৩ AI খরচ বনাম ৳২৯৯ (৯৮% মার্জিন)', '~৳3 AI inference cost vs ৳299 (98% margin)')}</li>
              <li>✓ {bi('ইউরোপীয় বায়ারদের জন্য Forced-Labor-Free রিপোর্ট', 'EU CSDDD Forced-Labor-Free Audit Export')}</li>
              <li>✓ {bi('এমব্যাসি EOC কেস ও SLA লাইসেন্সিং', 'Embassy EOC & Welfare SLA Licensing')}</li>
            </ul>
          </div>
        </section>

        {/* Interactive SaaS Unit Economics Simulator */}
        <section className="rounded-2xl border border-brand/20 bg-white p-6">
          <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">INTERACTIVE UNIT ECONOMICS SIMULATOR</span>
          <h2 className="mt-1 text-lg font-extrabold text-ink">
            {bi('SaaS রেভিনিউ ও গ্রস মার্জিন ক্যালকুলেটর', 'Projected Monthly SaaS Revenue & Gross Margin Simulator')}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-ink/80">
              {bi(`পেইড B2B এজেন্সি সংখ্যা: ${agencies}`, `Paid B2B Agencies: ${agencies}`)}
              <input type="range" min={1} max={200} value={agencies} onChange={(e) => setAgencies(Number(e.target.value))} className="mt-2 w-full accent-[#0B3D91]" />
            </label>
            <label className="block text-xs font-bold text-ink/80">
              {bi(`মাসিক প্রিমিয়াম QR সার্টিফিকেট: ${auditsPerMonth}`, `Monthly Verified Dossiers: ${auditsPerMonth}`)}
              <input type="range" min={50} max={5000} step={50} value={auditsPerMonth} onChange={(e) => setAuditsPerMonth(Number(e.target.value))} className="mt-2 w-full accent-[#0E8F5B]" />
            </label>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--color-surface-2)] p-4 text-center">
              <div className="font-latin text-2xl font-extrabold text-brand">৳{monthlyMrr.toLocaleString('en-US')}</div>
              <div className="text-xs font-semibold text-ink/65">{bi('সম্ভাব্য মাসিক আয় (MRR)', 'Projected Monthly Revenue')}</div>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-2)] p-4 text-center">
              <div className="font-latin text-2xl font-extrabold text-ink">৳{monthlyAiCost.toLocaleString('en-US')}</div>
              <div className="text-xs font-semibold text-ink/65">{bi('AI ও এজ সার্ভার ব্যয়', 'Edge + AI Inference Cost')}</div>
            </div>
            <div className="rounded-xl bg-safe/10 p-4 text-center">
              <div className="font-latin text-2xl font-extrabold text-safe">{grossMarginPct}%</div>
              <div className="text-xs font-semibold text-safe">{bi('গ্রস মার্জিন', 'Gross Margin')}</div>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link to="/demo" className="rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white hover:bg-brand-dark">
            ⚡ {bi('৬০-সেকেন্ড লাইভ ডেমো দেখুন', 'Launch 60-Second Judge Demo')}
          </Link>
          <Link to="/app" className="rounded-xl border border-line bg-white px-5 py-3 text-xs font-bold text-ink hover:border-brand/40">
            🏢 {bi('B2B এজেন্সি ওয়ার্কস্পেস খুলুন →', 'Open B2B Agency Workspace →')}
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
