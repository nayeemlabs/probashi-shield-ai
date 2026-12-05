import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

const pillars = [
  {
    to: '/audit',
    tone: 'bg-brand/10 text-brand border-brand/20',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/></svg>,
    titleKey: 'feat.1.title',
    descKey: 'feat.1.desc',
    tag: 'ELA + OCR + Triple-RAG',
  },
  {
    to: '/agency',
    tone: 'bg-safe/10 text-safe border-safe/20',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>,
    titleKey: 'feat.2.title',
    descKey: 'feat.2.desc',
    tag: 'BMET 3-Tier Graph',
  },
  {
    to: '/family',
    tone: 'bg-warn/10 text-warn border-warn/20',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    titleKey: 'nav.family',
    descKey: 'feat.3.desc',
    tag: '24/7 Welfare Telemetry',
  },
  {
    to: '/eoc',
    tone: 'bg-danger/10 text-danger border-danger/20',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>,
    titleKey: 'feat.4.title',
    descKey: 'feat.4.desc',
    tag: 'Embassy EOC Dossier',
  },
]

export default function Landing() {
  const { t, lang } = usePrefs()
  const [previewMode, setPreviewMode] = useState<'fraud' | 'clean'>('fraud')
  usePageSeo(
    lang === 'bn' ? '২৪/৭ প্রবাসী নিরাপত্তা ও চুক্তি যাচাই' : '24/7 AI Guardian for Migrant Workers',
    '১.২ কোটি বাংলাদেশি প্রবাসী শ্রমিকের AI আইনি অভিভাবক: আরবি চুক্তি অডিট, BMET এজেন্সি যাচাই, পাসপোর্ট MRZ ও GPS SOS।',
    '/',
  )

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1">
        {/* Hero */}
        <section className="hero-mesh relative overflow-hidden text-white">
          <div className="bg-grid-pattern absolute inset-0 opacity-60" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <div className="mb-5 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white p-0.5">
                  <img src="/brand/logo-1024.png" alt="" className="h-5 w-5 object-contain" />
                </span>
                <span className="font-latin text-xs font-semibold tracking-wide text-blue-100">
                  CloudCamp BD · CivicSphere & FinSphere AI
                </span>
              </div>

              <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
                {t('hero.line1')}
              </h1>
              <p className="mt-3 text-lg font-medium text-emerald-200 sm:text-xl">
                {t('hero.line2')}
              </p>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-blue-100/90 sm:text-base">
                {t('hero.desc')}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/audit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-safe px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:brightness-110"
                >
                  <span>{t('hero.cta1')}</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  to="/laws"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-base font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  {lang === 'bn' ? 'AI অভিভাবক ও আইন' : 'AI Guardian & Laws'}
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100/80">
                <span className="flex items-center gap-1.5"><span className="text-emerald-300">✓</span> {t('hero.note')}</span>
                <span className="flex items-center gap-1.5"><span className="text-emerald-300">✓</span> RS256 Zero-Trust Security</span>
                <span className="flex items-center gap-1.5"><span className="text-emerald-300">✓</span> 50/50 RAG Benchmark</span>
              </div>
            </div>

            {/* Right Interactive Live Fraud Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-[#06132B]/85 p-5 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span className="font-latin text-xs font-bold tracking-wide text-blue-100">
                      TRIPLE-RAG LIVE SIMULATOR
                    </span>
                  </div>
                  <div className="flex rounded-lg bg-white/10 p-0.5 text-xs font-bold">
                    <button
                      onClick={() => setPreviewMode('fraud')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'fraud' ? 'bg-danger text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {lang === 'bn' ? 'ভুয়া চুক্তি' : 'Fraud'}
                    </button>
                    <button
                      onClick={() => setPreviewMode('clean')}
                      className={`rounded-md px-2.5 py-1 transition ${previewMode === 'clean' ? 'bg-safe text-white' : 'text-blue-200 hover:text-white'}`}
                    >
                      {lang === 'bn' ? 'বৈধ চুক্তি' : 'Clean'}
                    </button>
                  </div>
                </div>

                {previewMode === 'fraud' ? (
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-red-200">Risk Verdict</div>
                        <div className="text-2xl font-extrabold text-white">98 <span className="text-xs font-semibold text-red-200">/ 100 CRITICAL</span></div>
                      </div>
                      <span className="rounded-full bg-red-500/30 px-3 py-1 font-latin text-xs font-bold text-red-100">
                        7 Frauds Caught
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">প্রতিশ্রুতি বনাম আসল পেশা</div>
                        <div className="mt-1 font-bold text-white">Driver → <span className="text-red-300">Cleaner</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">KSA Art. 38 Violation</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">মাসিক বেতন (WPS)</div>
                        <div className="mt-1 font-bold text-white">2,500 → <span className="text-red-300">800 SAR</span></div>
                        <div className="mt-0.5 font-latin text-[11px] text-red-200">-68% Wage Deficit</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                      <span className="font-bold">🔊 বাংলা অডিও সতর্কতা:</span> “সতর্ক হোন! কন্ট্রাক্টে আপনার কাজ ক্লিনার এবং বেতন মাত্র ৮০০ রিয়াল লেখা আছে…”
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">Risk Verdict</div>
                        <div className="text-2xl font-extrabold text-white">04 <span className="text-xs font-semibold text-emerald-200">/ 100 LOW RISK</span></div>
                      </div>
                      <span className="rounded-full bg-emerald-500/30 px-3 py-1 font-latin text-xs font-bold text-emerald-100">
                        BMET Verified
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">আসল পেশা (Matched)</div>
                        <div className="mt-1 font-bold text-emerald-200">Private Driver ✓</div>
                        <div className="mt-0.5 font-latin text-[11px] text-blue-200/70">100% Consistent</div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="text-[11px] text-blue-200/80">মাসিক বেতন (WPS)</div>
                        <div className="mt-1 font-bold text-emerald-200">2,500 SAR ✓</div>
                        <div className="mt-0.5 font-latin text-[11px] text-blue-200/70">Al-Madinah (95/100)</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
                      <span className="font-bold">✓ বাংলা সামারি:</span> “এই চুক্তিটি নিরাপদ। পাসপোর্ট নিজের কাছে রাখা ও বার্ষিক ছুটির অধিকার সংরক্ষিত আছে।”
                    </div>
                  </div>
                )}

                <Link
                  to="/audit"
                  className="mt-4 block w-full rounded-xl bg-white py-2.5 text-center text-xs font-bold text-brand-dark transition hover:bg-blue-50"
                >
                  {lang === 'bn' ? 'নিজের কন্ট্রাক্ট পরীক্ষা করুন →' : 'Test With Your Own Contract →'}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Credibility & Metrics Strip */}
        <section className="border-b border-line bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 text-center lg:grid-cols-4">
            <div>
              <div className="text-2xl font-extrabold text-brand sm:text-3xl">১.২ কোটি+</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{t('stats.migrants')}</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-safe sm:text-3xl">৩ সেকেন্ড</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{t('stats.audit')}</div>
            </div>
            <div>
              <div className="font-latin text-2xl font-extrabold text-brand sm:text-3xl">50 / 50</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">
                {lang === 'bn' ? '১০০% RAG একুরেসি বেঞ্চমার্ক' : '100% RAG Benchmark Accuracy'}
              </div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-danger sm:text-3xl">২৪/৭</div>
              <div className="mt-1 text-xs font-medium text-ink/65 sm:text-sm">{t('stats.guardian')}</div>
            </div>
          </div>
        </section>

        {/* 4 Protection Pillars */}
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
                <div className="mt-5 flex items-center justify-between border-t border-line pt-3 font-latin text-xs font-semibold text-ink/60">
                  <span>{p.tag}</span>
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
                {lang === 'bn' ? '৩ ধাপে কীভাবে কাজ করে?' : 'How the 3-Tier AI Mesh Works'}
              </h2>
              <p className="mt-2 text-sm text-ink/65">
                {lang === 'bn'
                  ? 'ব্রাউজার ফরেনসিকস + ক্লাউড ভিশন + গালফ শ্রম আইন নলেজ গ্রাফ'
                  : 'Browser forensics + Multi-tier vision AI + Gulf statutory knowledge graph'}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: lang === 'bn' ? 'ELA ফরেনসিক ও OCR' : 'ELA Forensics & OCR',
                  desc: lang === 'bn'
                    ? 'আপলোডের সাথে সাথেই ব্রাউজারে হোয়াইটনার/এডিটিং হিটম্যাপ এবং আরবি+ইংরেজি OCR তৈরি হয়।'
                    : 'Detects altered digits or spliced stamps via HTML5 Canvas ELA and extracts Arabic+English text locally.',
                },
                {
                  step: '02',
                  title: lang === 'bn' ? '৩-স্তরের ভিশন AI মেশ' : '3-Tier Vision AI Mesh',
                  desc: lang === 'bn'
                    ? 'Gemini 2.5 Flash → Groq Llama-4 Scout → Workers AI LLaVA স্বয়ংক্রিয়ভাবে আরবি কন্ট্রাক্ট পড়ে।'
                    : 'Automatic failover across Gemini 2.5 Flash, Groq Llama-4 Scout, and edge Workers AI LLaVA.',
                },
                {
                  step: '03',
                  title: lang === 'bn' ? 'Triple-RAG ও বাংলা ভয়েস' : 'Triple-RAG & Bangla Voice',
                  desc: lang === 'bn'
                    ? 'KSA শ্রম আইন, BMET এজেন্সি গ্রাফ ও দালালের কথা মিলিয়ে বাংলা অডিও এবং প্রিন্টযোগ্য ডসিয়ার দেয়।'
                    : 'Cross-checks KSA labor laws, BMET/Kafil graph, and broker claims into a spoken Bangla summary.',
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

        {/* Visible GEO FAQ (mirrors JSON-LD FAQPage schema) */}
        <section className="mx-auto max-w-5xl px-4 pb-6 pt-4">
          <div className="mb-8 text-center">
            <span className="font-latin inline-block rounded-full border border-safe/25 bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
              FAQ · MIGRANT WORKER GUIDE
            </span>
            <h2 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">
              {lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'Frequently Asked Questions'}
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                q: 'ProbashiShield AI কীভাবে ভুয়া বিদেশি চাকরির চুক্তি ধরে?',
                a: 'HTML5 Canvas ELA ফরেনসিকস দিয়ে এডিট করা নম্বর ধরে, আরবি/ইংরেজি OCR ও Gemini 2.5 Flash দিয়ে চুক্তি পড়ে এবং Triple-RAG দিয়ে সৌদি শ্রম আইন (ধারা ৩৮, ৯০, ১০৯ ও ডিসিশন ১৬৬) মিলিয়ে বাংলা ভয়েস ও রিস্ক স্কোর দেয়।',
              },
              {
                q: 'কফিল পাসপোর্ট আটকে রাখলে বা বেতন না দিলে কী সাহায্য মেলে?',
                a: 'পাসপোর্ট আটক সৌদি ডিসিশন ১৬৬ অনুযায়ী অপরাধ। প্রবাসীশিল্ডে রয়েছে ২৪/৭ AI অভিভাবক, আরবি জরুরি ভয়েস কার্ড, বকেয়া বেতন খাতা ও এক-ট্যাপে GPS লোকেশনসহ দূতাবাস EOC-তে SOS পাঠানোর সুবিধা।',
              },
              {
                q: 'এজেন্সির লাইসেন্স (RL নম্বর) কীভাবে যাচাই করব?',
                a: 'লগইন ছাড়াই /agency পেজে গিয়ে এজেন্সির নাম, RL নম্বর (যেমন RL-1428) অথবা কফিলের CR নম্বর লিখে ট্রাস্ট স্কোর, WPS কমপ্লায়েন্স ও অভিযোগের ইতিহাস দেখতে পারবেন।',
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
          <div className="rounded-3xl border border-brand/20 bg-white p-8 shadow-sm sm:p-12">
            <h2 className="text-2xl font-bold text-brand sm:text-3xl">{t('cta.title')}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink/70 sm:text-base">{t('cta.desc')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/audit" className="rounded-xl bg-brand px-8 py-3.5 font-bold text-white shadow-sm transition hover:bg-brand-dark">
                {t('cta.btn')}
              </Link>
              <Link to="/agency" className="rounded-xl border border-line bg-[var(--color-surface-2)] px-6 py-3.5 font-bold text-ink transition hover:border-brand/40">
                {lang === 'bn' ? 'এজেন্সি যাচাই করুন' : 'Verify Agency (BMET)'}
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
