import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

type SlideId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

interface SlideMeta {
  id: SlideId
  timeRange: string
  criterionBn: string
  criterionEn: string
  weight: string
  titleBn: string
  titleEn: string
  notesBn: string
  notesEn: string
}

const SLIDES: SlideMeta[] = [
  {
    id: 1,
    timeRange: '0:00-0:15',
    criterionBn: 'হুক ও ভিশন',
    criterionEn: 'Hook & Vision',
    weight: '3-Min Pitch',
    titleBn: 'প্রবাসীশিল্ড এআই',
    titleEn: 'ProbashiShield AI',
    notesBn: 'প্রতি বছর ১ কোটি ২০ লাখ প্রবাসী কর্মী ৩৫.৫৬ বিলিয়ন ডলার রেমিট্যান্স পাঠিয়ে বাংলাদেশের অর্থনীতি সচল রাখেন, অথচ বিদেশে যাওয়ার আগে দালালের প্রতারণা ধরার কোনো ডিজিটাল ঢাল তাঁদের নেই। আজ আমরা দেখাচ্ছি প্রবাসীশিল্ড এআই।',
    notesEn: 'Every year 1.2 crore Bangladeshi migrant workers send $35.56 billion home, yet they board the plane with zero digital shield against broker fraud. Meet ProbashiShield AI.',
  },
  {
    id: 2,
    timeRange: '0:15-0:35',
    criterionBn: 'রিয়েল-ওয়ার্ল্ড সমস্যা ও রিসার্চ ডেটা',
    criterionEn: 'The Crisis & Research Data',
    weight: 'Impact 20%',
    titleBn: 'অর্থনীতির মেরুদণ্ড, অথচ ৬০%+ প্রতারণার শিকার',
    titleEn: 'Economic Backbone, Yet 60%+ Face Broker Fraud',
    notesBn: 'ILO ও BBS-এর রিসার্চ অনুযায়ী একজন বাংলাদেশি কর্মীর গড় অভিবাসন খরচ ৪ লাখ ১৭ হাজার টাকা। ৫ জনে ১ জন অগ্রিম টাকা দিয়েও বিদেশে যেতে পারেন না, আর BMET সালিশে মাত্র ১২ থেকে ১৫ শতাংশ টাকা উদ্ধার হয়। তাই প্রতারণার পর নয়, টাকা দেওয়ার আগেই সুরক্ষা দরকার।',
    notesEn: 'ILO and BBS data show Bangladeshi workers pay an average of BDT 4.17 lakh to migrate. One in five who pay advance fees never depart, and formal BMET mediation recovers only 12 to 15 percent. Prevention before payment is the only real fix.',
  },
  {
    id: 3,
    timeRange: '0:35-0:58',
    criterionBn: 'ইনোভেশন ও এআই ডিফারেনশিয়েশন',
    criterionEn: 'Innovation & AI Differentiation',
    weight: 'Innovation 20%',
    titleBn: 'সাধারণ চ্যাটবট নয়: ৩-ধাপের ফরেনসিক এআই ঢাল',
    titleEn: 'Beyond Chatbots: 3-Stage Forensic AI Guardian',
    notesBn: 'আমাদের মূল ইনোভেশন হলো কম-শিক্ষিত কর্মীর জন্য বাংলা-ফার্স্ট ভয়েস ইউএক্স এবং ব্রাউজার-নেটিভ ELA ফটো ফরেনসিক + আরবি OCR + Triple-RAG। সাধারণ ChatGPT ছবির হোয়াইটনার ধরতে পারে না, কফিলের অভিযোগ গ্রাফ জানে না, বা সরকারি BMET লিমিট যাচাই করে না।',
    notesEn: 'Our core innovation pairs Bangla-first voice UX for semi-literate workers with browser-native ELA pixel forensics, client-side Arabic OCR, and Triple-RAG statutory verification, capabilities generic ChatGPT cannot deliver.',
  },
  {
    id: 4,
    timeRange: '0:58-1:25',
    criterionBn: 'টেকনিক্যাল এক্সিকিউশন ও এআই আর্কিটেকচার',
    criterionEn: 'Technical Execution & AI Depth',
    weight: 'Tech 20%',
    titleBn: 'জিরো-ইগ্রেস এজ আর্কিটেকচার, ৩-স্তরের এআই মেস ও ৫টি MCP',
    titleEn: 'Edge Architecture, 3-Tier AI Mesh & 5 MCP Servers',
    notesBn: 'ফোনেই Tesseract.js OCR ও ELA চলে, ফলে VLM শুধু ভেরিফিকেশনে টোকেন খরচ করে এবং আউটপুট টোকেন ৬০% কমে। ব্যাকএন্ডে Cloudflare Workers + R2-তে Gemini 2.5 Flash, Groq Llama 4 ও Workers AI LLaVA ফেইলওভার, ৬-সোর্স লাইভ OSINT এবং ৫টি Streamable HTTP MCP সার্ভার কাজ করে।',
    notesEn: 'Client-side Tesseract OCR and ELA cut VLM token overhead by 60 percent. On Cloudflare Workers and R2, our 3-tier AI failover (Gemini 2.5 Flash to Groq Llama 4 to Workers AI LLaVA), 6-source live OSINT, and 5 Streamable HTTP MCP servers run with zero server ops.',
  },
  {
    id: 5,
    timeRange: '1:25-1:50',
    criterionBn: '৬০-সেকেন্ড লাইভ ডেমো ও ৪-প্যানেল ইকোসিস্টেম',
    criterionEn: '60s Live Proof & 4-Panel Ecosystem',
    weight: 'Tech + Impact',
    titleBn: '৬০-সেকেন্ড ডেমো: ২.৫ লাখ টাকার ফাঁদ থেকে তাৎক্ষণিক সুরক্ষা',
    titleEn: '60-Second Proof: Catching Fraud With Zero False Positives',
    notesBn: 'আমাদের /demo পেজে বিচারকেরা লগইন ছাড়াই দেখতে পারবেন কীভাবে ভুয়া আরবি চুক্তি ৯৮/১০০ ঝুঁকি ও ৮৬/১০০ ELA স্কোরসহ ধরা পড়ে, আর বৈধ চুক্তি মাত্র ৪/১০০ স্কোরে ০ ফলস পজিটিভে পাস করে। কর্মী, পরিবার, দূতাবাস EOC ও অ্যাডমিনের ৪টি RBAC প্যানেল লাইভ রয়েছে।',
    notesEn: 'On /demo with zero login, judges see a forged Arabic offer flagged at Risk 98/100 and ELA 86/100, while a clean contract clears at Risk 4/100 with zero false positives, backed by 4 live RBAC panels and 23 Figma screens.',
  },
  {
    id: 6,
    timeRange: '1:50-2:15',
    criterionBn: 'বিজনেস মডেল ও গ্লোবাল রেডিনেস',
    criterionEn: 'Business Model & Global Readiness',
    weight: 'Business 20%',
    titleBn: 'কর্মীর জন্য ফ্রি কোর · ব্যাংক বাউন্টি ও EU CSDDD বিটুবি সাস',
    titleEn: 'Free Core for Workers · Bank Bounty & EU CSDDD SaaS',
    notesBn: 'বাংলাদেশের রেমিট্যান্স ৩ বছরে ২৩.৯১ বিলিয়ন থেকে ৩৫.৫৬ বিলিয়ন ডলারে পৌঁছেছে। বর্তমানে এটি ফ্রি পাইলট। প্রতি অডিটে আমাদের AI খরচ মাত্র ৩ টাকা, আর ব্যাংক বাউন্টি ৩০০-৫০০ টাকা, বিটুসি অডিট ২৯৯ টাকা ও এজেন্সি-CSDDD সাস মাসে ১৫-৪০ হাজার টাকা (প্রায় ৯৮% গ্রস মার্জিন)।',
    notesEn: 'Bangladesh remittances jumped from $23.91B to $35.56B in three years. Currently a free pre-revenue pilot, each AI audit costs ~BDT 3 against BDT 300-500 bank bounties, BDT 299 B2C audits, and BDT 15k-40k/month agency & EU CSDDD SaaS (~98% gross margin).',
  },
  {
    id: 7,
    timeRange: '2:15-2:35',
    criterionBn: 'রিয়েল-ওয়ার্ল্ড ইম্প্যাক্ট ও এথিক্যাল এআই',
    criterionEn: 'Real-World Impact & Ethical AI',
    weight: 'Ethics 20%',
    titleBn: 'দায়িত্বশীল এআই, ৯/৯ OWASP সিকিউরিটি ও PDPA ২০২৬',
    titleEn: 'Responsible AI Safeguards, 9/9 OWASP & PDPA 2026',
    notesBn: 'আমরা শুধু হাই-রিস্ক ওয়ার্নিংই দিই না, বাংলাদেশের Personal Data Protection Act 2026 (Act No. 63) অনুযায়ী প্রতিটি থার্ড-পার্টি প্রসেসর, কনসেন্ট উইথড্রয়াল এবং ৭ দিনের ডিলিশন পলিসি প্রকাশ করেছি। RS256 JWT, ওনার-স্কোপড R2 ভল্ট, SSRF ব্লকিং ও স্ট্রিক্ট রেজেক্সে ৯/৯ OWASP পাস।',
    notesEn: 'We enforce anti-hallucination statutory grounding, honest Live vs Beta vs Planned labels, Bangladesh PDPA 2026 (Act No. 63) processor and 7-day erasure disclosures, owner-scoped R2 vaults, RS256 JWT auth, and SSRF protection (9/9 OWASP pass).',
  },
  {
    id: 8,
    timeRange: '2:35-2:48',
    criterionBn: 'স্কেলেবিলিটি ও গ্লোবাল বিস্তার',
    criterionEn: 'Scalability & Global Expansion',
    weight: 'Scalability 10%',
    titleBn: 'বাংলাদেশ থেকে ১৬.৮ কোটি গ্লোবাল প্রবাসী কর্মী ($৬৮৫B বাজার)',
    titleEn: 'Scaling From Bangladesh to 168M Global Migrant Workers',
    notesBn: 'World Bank ও IOM অনুযায়ী বিশ্বে ১৬.৮ কোটি আন্তর্জাতিক প্রবাসী কর্মী ও ৬৮৫ বিলিয়ন ডলারের LMIC রেমিট্যান্স বাজার রয়েছে। আমাদের ১৯৫ দেশের দূতাবাস ডাটাবেজ, ১৪ করিডোরের স্ট্যাটিউট রুলপ্যাক এবং Cloudflare এজ আর্কিটেকচার সহজেই দক্ষিণ ও দক্ষিণ-পূর্ব এশিয়ায় স্কেল করতে পারে।',
    notesEn: 'World Bank and IOM track 168M international migrant workers and $685B in LMIC remittances. Our 195-country diplomatic registry, modular 14-corridor JSON rulepacks, MIT open-source core, and Cloudflare Edge scale effortlessly across South and Southeast Asia.',
  },
  {
    id: 9,
    timeRange: '2:48-2:55',
    criterionBn: 'ভেরিফায়েড ইঞ্জিনিয়ারিং ও QA স্কোরকার্ড',
    criterionEn: 'Verified Engineering & QA Proof',
    weight: 'Proof + QA',
    titleBn: 'কোনো মকআপ নয়: অটোমেটেড টেস্ট ও প্রোডাকশন ভেরিফায়েড',
    titleEn: 'Shipped & Verified: Automated Tests, SEO & Speed',
    notesBn: 'আমাদের প্রোডাকশন সাইটে ২৮/২৮ লাইভ স্মোক টেস্ট, ৫০/৫০ Triple-RAG বেঞ্চমার্ক, ০ এরর Hallmark sloplint, ২৬টি প্রিরেন্ডার্ড SEO/GEO রুট ও ২৩টি Figma স্ক্রিন সম্পূর্ণ ভেরিফায়েড।',
    notesEn: 'Our production deployment passes 28/28 live smoke tests, 50/50 Triple-RAG assertions, 0-fail Hallmark sloplint, 26+ prerendered SEO/GEO routes, and 23 editable Figma screens.',
  },
  {
    id: 10,
    timeRange: '2:55-3:00',
    criterionBn: 'টিম ক্লাইবো ও চূড়ান্ত আহ্বান',
    criterionEn: 'Team CLYBo & The Ask',
    weight: 'Closing',
    titleBn: 'টিম ক্লাইবো: ঢাকা থেকে রিয়াদ, প্রতিটি প্রবাসীর ঢাল',
    titleEn: 'Team CLYBo: Safeguarding Every Migrant Before Takeoff',
    notesBn: 'আমাদের ৬ সদস্যের টিমে ফুল-স্ট্যাক ইঞ্জিনিয়ার, ফিমেল ইউএক্স লিড এবং সৌদি আরবের NRB ডোমেইন এক্সপার্ট আছেন। আমরা চাই BMET/MoFA ডেটা MoU, ১টি ব্যাংক পাইলট ও ১টি দূতাবাস EOC পাইলট। ধন্যবাদ!',
    notesEn: 'Our 6-member team unites full-stack engineers, a female UX lead, and a Saudi Arabia NRB domain expert. We seek a BMET/MoFA data MoU, one bank remittance pilot, and one embassy EOC pilot. Thank you.',
  },
]

const REMITTANCE_BARS = [
  { yrBn: 'FY২৪', yrEn: 'FY24', pct: 67, label: '$23.91B' },
  { yrBn: 'FY২৫', yrEn: 'FY25', pct: 85, label: '$30.33B' },
  { yrBn: 'FY২৬', yrEn: 'FY26', pct: 100, label: '$35.56B (+17.25%)' },
]

export default function PitchDeck() {
  const { lang, setLang, theme, toggleTheme, bi, digits } = usePrefs()
  const [idx, setIdx] = useState(() => {
    if (typeof window === 'undefined') return 0
    const parsed = parseInt((window.location.hash || '').replace('#', ''), 10)
    return !Number.isNaN(parsed) && parsed >= 1 && parsed <= SLIDES.length ? parsed - 1 : 0
  })
  const [showNotes, setShowNotes] = useState(true)
  const [showGrid, setShowGrid] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(180)
  const [timerRunning, setTimerRunning] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stageWrapRef = useRef<HTMLDivElement | null>(null)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    const nextHash = `#${idx + 1}`
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash)
    }
  }, [idx])

  usePageSeo(
    bi('৩-মিনিটের অফিসিয়াল পিচ ডেক (ProbashiShield AI)', '3-Minute Official Pitch Deck (ProbashiShield AI)'),
    bi(
      'ক্লাউডক্যাম্প বাংলাদেশ ২০২৬ ফাইনালিস্ট ৩-মিনিটের ইন্টারেক্টিভ ওয়েব পিচ ডেক: ইনোভেশন, টেকনিক্যাল আর্কিটেকচার, বিজনেস মডেল, এথিক্যাল এআই ও স্কেলেবিলিটি।',
      'Interactive 3-minute competition pitch deck for ProbashiShield AI covering Innovation, Technical Execution, Business Model, Ethical AI, and Global Scalability.',
    ),
    '/pitch',
  )

  useEffect(() => {
    if (!timerRunning) return
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerRunning])

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void stageWrapRef.current?.requestFullscreen?.()
    } else {
      void document.exitFullscreen?.()
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault()
        setShowGrid(false)
        setIdx((i) => Math.min(SLIDES.length - 1, i + 1))
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        setShowGrid(false)
        setIdx((i) => Math.max(0, i - 1))
      } else if (e.key === 'Home') {
        setIdx(0)
      } else if (e.key === 'End') {
        setIdx(SLIDES.length - 1)
      } else if (e.key === 'n' || e.key === 'N') {
        setShowNotes((v) => !v)
      } else if (e.key === 'g' || e.key === 'G') {
        setShowGrid((v) => !v)
      } else if (e.key === 't' || e.key === 'T') {
        setTimerRunning((v) => !v)
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const current = SLIDES[idx]
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')
  const elapsed = 180 - secondsLeft
  const elapsedLabel = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`
  const progressPct = ((idx + 1) / SLIDES.length) * 100

  return (
    <div ref={stageWrapRef} className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="no-print sticky top-0 z-[var(--z-sticky-nav)] border-b border-rule bg-paper">
        <div className="container flex min-h-[60px] flex-wrap items-center justify-between gap-2 py-2">
          <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label={bi('মূল ওয়েবসাইটে ফিরুন', 'Return to main site')}>
            <img src="/brand/logo-v10.svg" alt="" width={36} height={44} className="h-10 w-8 shrink-0 object-contain" />
            <span className="flex flex-col">
              <span className="flex items-baseline gap-1.5">
                <span className="font-display text-lg leading-none font-bold text-ink">
                  {bi('প্রবাসীশিল্ড', 'ProbashiShield')}
                </span>
                <span className="font-mono-fig border border-accent bg-accent px-1.5 py-[2px] text-xs leading-none font-semibold text-accent-ink">
                  AI
                </span>
              </span>
              <span className="mt-0.5 text-xs leading-none text-muted">
                {bi('৩-মিনিট অফিসিয়াল পিচ ডেক · টিম ক্লাইবো', '3-Minute Pitch Deck · Team CLYBo')}
              </span>
            </span>
          </Link>

          <div className="hidden items-center gap-2 xl:flex">
            <a
              href="https://probashi-shield.equisaas-bd.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-fig border border-rule bg-paper-2 px-2.5 py-1 text-xs text-ink no-underline transition-colors hover:border-ink hover:text-accent"
            >
              probashi-shield.equisaas-bd.com
            </a>
            <a
              href="https://probashi-shield.pages.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-fig border border-rule bg-paper-2 px-2.5 py-1 text-xs text-muted no-underline transition-colors hover:border-ink hover:text-accent"
            >
              probashi-shield.pages.dev
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex h-[36px] items-center border border-rule-2 bg-paper-2 px-2 sm:h-[38px]">
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="font-mono-fig cursor-pointer border-0 bg-transparent px-1.5 text-xs font-semibold text-ink"
                title={bi('৩-মিনিট পিচ টাইমার চালু/বন্ধ (T)', 'Start or pause 3-min timer (T)')}
              >
                {timerRunning ? bi('বিরতি', 'Pause') : bi('টাইমার', 'Timer')} {digits(`${mm}:${ss}`)}
              </button>
              <button
                type="button"
                onClick={() => { setTimerRunning(false); setSecondsLeft(180) }}
                className="ml-1 cursor-pointer border-l border-rule bg-transparent pl-2 text-xs text-muted hover:text-ink"
                title={bi('রিসেট', 'Reset timer')}
              >
                {bi('রিসেট', 'Reset')}
              </button>
            </div>

            <div role="group" aria-label={bi('ভাষা নির্বাচন', 'Language switcher')} className="seg-switch">
              <button type="button" onClick={() => setLang('bn')} aria-pressed={lang === 'bn'} className="seg-switch__opt">
                বাংলা
              </button>
              <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className="seg-switch__opt">
                EN
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={toggleTheme}
              className="mode-switch"
              aria-label={theme === 'dark' ? bi('লাইট মোড', 'Light mode') : bi('ডার্ক মোড', 'Dark mode')}
            >
              <span className="mode-switch__track" aria-hidden="true">
                <span className={`mode-switch__cell ${theme === 'light' ? 'mode-switch__cell--on' : ''}`}>
                  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                  </svg>
                </span>
                <span className={`mode-switch__cell ${theme === 'dark' ? 'mode-switch__cell--on' : ''}`}>
                  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                </span>
              </span>
              <span className="hidden sm:inline">{theme === 'dark' ? bi('রাত', 'Dark') : bi('দিন', 'Light')}</span>
            </button>

            <button type="button" onClick={() => setShowGrid((v) => !v)} className="btn btn--quiet btn--compact">
              {showGrid ? bi('স্লাইড ভিউ', 'Slide View') : bi('সব স্লাইড (G)', 'All Slides')}
            </button>
            <button type="button" onClick={toggleFullscreen} className="btn btn--secondary btn--compact hidden md:inline-flex">
              {isFullscreen ? bi('এক্সিট', 'Exit FS') : bi('ফুলস্ক্রিন (F)', 'Fullscreen')}
            </button>
            <button type="button" onClick={() => window.print()} className="btn btn--compact hidden lg:inline-flex">
              {bi('PDF সেভ', 'Save PDF')}
            </button>
          </div>
        </div>
        <div className="h-[3px] w-full bg-paper-3">
          <div className="h-full bg-accent" style={{ width: `${progressPct}%` }} />
        </div>
      </header>

      <main id="main" className="container flex flex-1 flex-col justify-center py-5 sm:py-7">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setShowGrid(false); setIdx(i) }}
                className={`font-mono-fig cursor-pointer border px-2.5 py-1 text-xs transition-colors ${
                  i === idx
                    ? 'border-ink bg-ink text-paper'
                    : 'border-rule bg-paper-2 text-ink-2 hover:border-ink hover:text-ink'
                }`}
              >
                {digits(String(s.id).padStart(2, '0'))} · {s.weight}
              </button>
            ))}
          </div>
          <span className="font-mono-fig text-xs text-muted">
            {bi(`স্লাইড সময়: ${digits(current.timeRange)} · অতিক্রান্ত: ${digits(elapsedLabel)}`, `Target: ${current.timeRange} · Elapsed: ${elapsedLabel}`)}
          </span>
        </div>

        {showGrid ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setIdx(i); setShowGrid(false) }}
                className={`flex cursor-pointer flex-col justify-between border p-5 text-left transition-colors ${
                  i === idx ? 'border-accent bg-paper-2' : 'border-rule bg-paper hover:border-ink hover:bg-paper-2'
                }`}
              >
                <div>
                  <div className="font-mono-fig flex items-center justify-between text-xs text-accent">
                    <span>{digits(String(s.id).padStart(2, '0'))} / {digits('10')}</span>
                    <span>{digits(s.timeRange)} · {s.weight}</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl text-ink">{bi(s.titleBn, s.titleEn)}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">{bi(s.criterionBn, s.criterionEn)}</p>
                </div>
                <span className="mt-4 text-xs font-medium text-accent underline">{bi('এই স্লাইডে যান', 'Jump to slide')}</span>
              </button>
            ))}
          </div>
        ) : (
          <article
            aria-label={bi(`স্লাইড ${digits(current.id)}: ${current.titleBn}`, `Slide ${current.id}: ${current.titleEn}`)}
            onTouchStart={(e) => {
              touchStartX.current = e.changedTouches[0]?.clientX ?? null
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
              const delta = endX - touchStartX.current
              touchStartX.current = null
              if (delta < -50) setIdx((i) => Math.min(SLIDES.length - 1, i + 1))
              else if (delta > 50) setIdx((i) => Math.max(0, i - 1))
            }}
            className="flex min-h-[520px] flex-col justify-between border border-ink bg-paper p-5 sm:p-10 lg:min-h-[590px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-fig border border-accent bg-accent px-2 py-0.5 text-xs font-semibold text-accent-ink">
                  {current.weight}
                </span>
                <span className="text-xs font-semibold text-accent">
                  {bi(current.criterionBn, current.criterionEn)}
                </span>
              </div>
              <div className="font-mono-fig flex items-center gap-3 text-xs text-muted">
                <span>{digits(current.timeRange)}</span>
                <span>{digits(`${String(current.id).padStart(2, '0')} / 10`)}</span>
              </div>
            </div>

            <div className="my-auto py-6">
              {current.id === 1 && (
                <div className="grid items-center gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-8">
                    <div className="font-mono-fig text-xs font-semibold text-accent">
                      {bi('ক্লাউডক্যাম্প বাংলাদেশ ২০২৬ · সিভিকস্ফিয়ার এআই · আইডিয়া টু ইউনিকর্ন', 'International AI Builders Congress 2026 · CivicSphere AI · Idea to Unicorn')}
                    </div>
                    <h1 className="mt-3 font-display text-ink">
                      {bi('প্রবাসীশিল্ড এআই: ১.২ কোটি প্রবাসী কর্মীর এআই আইনি ঢাল', 'ProbashiShield AI: The AI Legal Guardian for 1.2 Cr Migrant Workers')}
                    </h1>
                    <p className="lead mt-4 text-ink-2">
                      {bi(
                        'বিদেশে যাওয়ার আগে আরবি চুক্তি ফরেনসিক যাচাই, ৬-সোর্স লাইভ OSINT এজেন্সি চেক, প্রবাসকালীন মাসিক কল্যাণ ট্র্যাকিং এবং বিপদে ১-ট্যাপ GPS দূতাবাস রেসকিউ, সম্পূর্ণ বাংলায়।',
                        'Pre-departure Arabic contract forensics, 6-source live OSINT agency verification, monthly welfare telemetry, and 1-tap GPS embassy rescue dossiers, built Bangla-first for semi-literate workers.',
                      )}
                    </p>
                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="border border-rule bg-paper-2 p-3">
                        <div className="font-mono-fig text-xl font-bold text-accent">{digits('$35.56B')}</div>
                        <div className="mt-0.5 text-xs text-muted">{bi('FY২৬ রেমিট্যান্স (BB)', 'FY26 Remittance (BB)')}</div>
                      </div>
                      <div className="border border-rule bg-paper-2 p-3">
                        <div className="font-mono-fig text-xl font-bold text-ink">{digits('200+')}</div>
                        <div className="mt-0.5 text-xs text-muted">{bi('লাইভ এআই ও ফিনটেক টুল', 'Live AI & FinTech Tools')}</div>
                      </div>
                      <div className="border border-rule bg-paper-2 p-3">
                        <div className="font-mono-fig text-xl font-bold text-ink">{digits('195')}</div>
                        <div className="mt-0.5 text-xs text-muted">{bi('দেশের দূতাবাস ডিরেক্টরি', 'Country Mission Registry')}</div>
                      </div>
                      <div className="border border-rule bg-paper-2 p-3">
                        <div className="font-mono-fig text-xl font-bold text-safe">{digits('50/50')}</div>
                        <div className="mt-0.5 text-xs text-muted">{bi('Triple-RAG নির্ভুলতা', 'Triple-RAG Benchmark')}</div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-center justify-center border border-ink bg-paper-2 p-6 text-center lg:col-span-4">
                    <img src="/brand/logo-v10.svg" alt="ProbashiShield AI Emblem" width={140} height={175} className="h-40 w-32 object-contain" />
                    <div className="mt-4 font-display text-2xl font-bold text-ink">
                      {bi('প্রবাসীশিল্ড এআই', 'ProbashiShield AI')}
                    </div>
                    <div className="mt-1 text-xs text-muted">{bi('টিম ক্লাইবো · প্রোডাকশন v2.0 (MIT)', 'Team CLYBo · Production v2.0 (MIT)')}</div>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <a href="https://probashi-shield.equisaas-bd.com" target="_blank" rel="noopener noreferrer" className="link-signal font-mono-fig text-xs">
                        equisaas-bd.com
                      </a>
                      <span className="text-muted">·</span>
                      <a href="https://probashi-shield.pages.dev" target="_blank" rel="noopener noreferrer" className="link-signal font-mono-fig text-xs">
                        pages.dev
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {current.id === 2 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'Bangladesh Bank, BMET, ILO এবং BBS-এর যাচাইকৃত পরিসংখ্যান প্রমাণ করে কেন প্রতারণার পর নয়, টাকা দেওয়ার আগেই ডিজিটাল যাচাই অপরিহার্য।',
                      'Verified data from Bangladesh Bank, BMET, ILO, and BBS prove why pre-departure verification is 10x more effective than post-crisis arbitration.',
                    )}
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="border border-ink bg-paper-2 p-4">
                      <div className="font-mono-fig text-3xl font-bold text-ink">{digits('11.3 Lakh')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('২০২৫ সালে বিদেশে যাওয়া কর্মী (BMET, +১১.২৭% YoY; ৭৫%+ স্বল্প-দক্ষ)', 'Outbound workers in 2025 (BMET, +11.27% YoY; >75% less-skilled)')}</div>
                    </div>
                    <div className="border border-danger bg-paper-2 p-4">
                      <div className="font-mono-fig text-3xl font-bold text-danger">{digits('৳4,17,000')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('একজন কর্মীর গড় অভিবাসন খরচ (~$৩,৮০০, ILO/BBS জরিপ)', 'Mean recruitment cost per worker (~$3,800 USD, ILO/BBS survey)')}</div>
                    </div>
                    <div className="border border-danger bg-paper-2 p-4">
                      <div className="font-mono-fig text-3xl font-bold text-danger">{bi('৫ জনে ১ জন', '1 in 5')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('অগ্রিম টাকা দেওয়ার পরও বিদেশে যেতেই পারেন না (সরকারি শ্বেতপত্র)', 'Workers who pay advance fees never depart at all (White Paper)')}</div>
                    </div>
                    <div className="border border-danger bg-paper-2 p-4">
                      <div className="font-mono-fig text-3xl font-bold text-danger">{digits('12%-15%')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('প্রতারণার পর BMET সালিশে গড়ে উদ্ধারকৃত অর্থের হার', 'Average share of stolen fees recovered via formal BMET mediation')}</div>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="border-y border-r border-l-4 border-rule border-l-danger bg-paper-2 p-5">
                      <h3 className="text-base font-semibold text-danger">{bi('দালালের বাস্তব ফাঁদ (চুক্তি বদল)', 'The Real Broker Trap (Contract Substitution)')}</h3>
                      <p className="mt-2 text-sm text-ink-2">
                        {bi(
                          'মুখে প্রতিশ্রুতি: "এসি টেকনিশিয়ান, ২,৫০০ রিয়াল বেতন"। আরবি চুক্তিতে বাস্তবে লেখা: "ক্লিনার, ৮০০ রিয়াল (-৬৮% বেতন)", পাসপোর্ট কফিলের কাছে জমা (সৌদি ডিসিশন ১৬৬ লঙ্ঘন), এবং সরকারি সীমা ৳১,৬৫,০০০-এর বদলে ৳৩,৫০,০০০ দাবি।',
                          'Verbal promise: "AC Technician, SAR 2,500". Arabic contract reality: "Cleaner, SAR 800 (-68% pay)", illegal passport retention (violates KSA Decision 166), and BDT 3,50,000 fee vs BMET cap BDT 1,65,000.',
                        )}
                      </p>
                    </div>
                    <div className="border-y border-r border-l-4 border-rule border-l-accent bg-paper-2 p-5">
                      <h3 className="text-base font-semibold text-accent">{bi('প্রবাসীদের সুরক্ষা গ্যাপ', 'The Unsolved Pre-Departure Gap')}</h3>
                      <p className="mt-2 text-sm text-ink-2">
                        {bi(
                          'বিদ্যমান হেল্পলাইন (১৬১৩৫ বা ব্র্যাক) বিপদে পড়ার পরে কাজ করে। অর্ধ-শিক্ষিত কর্মীর হাতে টাকা দেওয়ার আগে আরবি চুক্তি, ছবি এডিটিং ও এজেন্সি লাইসেন্স বাংলায় যাচাই করার কোনো সহজ টুল নেই।',
                          'Existing portals and helplines react only after abuse occurs. Semi-literate workers have no Bangla voice tool to verify Arabic contracts, image tampering, and sponsor history before paying.',
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {current.id === 3 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'ইনোভেশন (২০%): শুধু LLM প্রম্পট নয়, ব্রাউজার-নেটিভ পিক্সেল ফরেনসিক, ভয়েস-ফার্স্ট বাংলা UX এবং ৩-স্তরের আইনি RAG-এর অনন্য সমন্বয়।',
                      'Innovation (20%): Original convergence of client-side pixel forensics, Bangla voice UX for semi-literate users, and Triple-RAG statutory grounding.',
                    )}
                  </p>
                  <div className="mt-5 overflow-x-auto border border-ink">
                    <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-ink bg-ink text-paper">
                          <th className="p-3">{bi('সক্ষমতা', 'Capability')}</th>
                          <th className="p-3">{bi('সাধারণ AI (ChatGPT)', 'Generic AI (ChatGPT)')}</th>
                          <th className="p-3">{bi('পুরোনো পোর্টাল / NGO', 'Legacy Portals / NGO')}</th>
                          <th className="p-3">{bi('প্রবাসীশিল্ড এআই (v2.0)', 'ProbashiShield AI (v2.0)')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        <tr className="bg-paper">
                          <td className="p-3 font-medium">{bi('ছবি এডিটিং / হোয়াইটনার শনাক্ত', 'Photo Tampering / ELA Forensics')}</td>
                          <td className="p-3 text-muted">{bi('সম্ভব নয়', 'Not supported')}</td>
                          <td className="p-3 text-muted">{bi('ম্যানুয়াল চোখ দিয়ে দেখা', 'Manual visual check')}</td>
                          <td className="p-3 font-semibold text-safe">{bi('HTML5 Canvas ELA (ব্রাউজারেই ০.৪ সেকেন্ডে)', 'Browser-Native Canvas ELA (0.4s local)')}</td>
                        </tr>
                        <tr className="bg-paper-2">
                          <td className="p-3 font-medium">{bi('আরবি চুক্তি → বাংলা ভয়েস অডিট', 'Arabic Contract -> Bangla Voice')}</td>
                          <td className="p-3 text-muted">{bi('হ্যালুসিনেশন ও ইংরেজি প্রম্পট ঝামেলা', 'OCR hallucinations & complex prompts')}</td>
                          <td className="p-3 text-muted">{bi('নেই', 'None')}</td>
                          <td className="p-3 font-semibold text-safe">{bi('Tesseract OCR + VLM ভেরিফিকেশন + ১-ট্যাপ বাংলা অডিও', 'Tesseract OCR + VLM Verify + 1-Tap Bangla Audio')}</td>
                        </tr>
                        <tr className="bg-paper">
                          <td className="p-3 font-medium">{bi('এজেন্সি ও কফিল ট্রাস্ট গ্রাফ', 'Agency & Sponsor Trust Graph')}</td>
                          <td className="p-3 text-muted">{bi('লাইভ ডেটা বা গ্রাফ নেই', 'No live registry or graph')}</td>
                          <td className="p-3 text-muted">{bi('স্ট্যাটিক PDF তালিকা', 'Static PDF lists')}</td>
                          <td className="p-3 font-semibold text-safe">{bi('৬-সোর্স লাইভ OSINT + Agency-Kafil নলেজ গ্রাফ', '6-Source Live OSINT + Agency-Kafil Graph RAG')}</td>
                        </tr>
                        <tr className="bg-paper-2">
                          <td className="p-3 font-medium">{bi('প্রবাসকালীন ও জরুরি উদ্ধার', 'Post-Arrival Welfare & Rescue')}</td>
                          <td className="p-3 text-muted">{bi('নেই', 'None')}</td>
                          <td className="p-3 text-muted">{bi('বিপদের পর ধীর প্রক্রিয়া', 'Slow reactive paperwork')}</td>
                          <td className="p-3 font-semibold text-safe">{bi('ফ্যামিলি হার্টবিট + GPS দূতাবাস EOC ডসিয়ার + ১৬১৩৫', 'Family Heartbeat + GPS Embassy EOC Dossier')}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {current.id === 4 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'টেকনিক্যাল এক্সিকিউশন (২০%): দুই-ধাপের প্রম্পট চেইন, ৬০% টোকেন অপ্টিমাইজেশন, ৩-স্তরের AI ফেইলওভার এবং ৫টি MCP সার্ভার।',
                      'Technical Execution (20%): Two-stage versioned prompt chains, 60% output token reduction, 3-tier resilient failover, and 5 Streamable HTTP MCP servers.',
                    )}
                  </p>
                  <div className="mt-6 grid gap-3 md:grid-cols-4">
                    <div className="border border-ink bg-paper-2 p-4">
                      <div className="font-mono-fig text-xs text-accent">{bi('ধাপ ০১ · ক্লায়েন্ট এজ', 'Stage 01 · Client Edge')}</div>
                      <h3 className="mt-1 text-base font-semibold text-ink">{bi('ELA + Tesseract OCR', 'ELA + Tesseract OCR')}</h3>
                      <p className="mt-1.5 text-xs text-ink-2">
                        {bi('ছবির পিক্সেল ফরেনসিক, ICAO পাসপোর্ট MRZ এবং আরবি/ইংরেজি OCR (৩,০০০ ক্যারেক্টার ক্যাপ) ইউজারের ডিভাইসেই চলে।', 'Canvas ELA tampering scan, ICAO MRZ validation, and Tesseract.js OCR (capped at 3,000 chars) run locally in browser.')}
                      </p>
                    </div>
                    <div className="border border-ink bg-paper-2 p-4">
                      <div className="font-mono-fig text-xs text-accent">{bi('ধাপ ০২ · ৩-স্তরের AI মেস', 'Stage 02 · 3-Tier AI Mesh')}</div>
                      <h3 className="mt-1 text-base font-semibold text-ink">{bi('Gemini → Groq → LLaVA', 'Gemini -> Groq -> LLaVA')}</h3>
                      <p className="mt-1.5 text-xs text-ink-2">
                        {bi('Tier 1: Gemini 2.5 Flash; Tier 2: Groq Llama 4 Scout (500+ tps); Tier 3: Workers AI LLaVA (জিরো-কস্ট ফেইলওভার)।', 'Tier 1: Gemini 2.5 Flash; Tier 2: Groq Llama 4 Scout (500+ tps); Tier 3: Workers AI LLaVA zero-cost edge failover.')}
                      </p>
                    </div>
                    <div className="border border-ink bg-paper-2 p-4">
                      <div className="font-mono-fig text-xs text-accent">{bi('ধাপ ০৩ · Triple-RAG', 'Stage 03 · Triple-RAG')}</div>
                      <h3 className="mt-1 text-base font-semibold text-ink">{bi('আইন + গ্রাফ + লাইভ OSINT', 'Law + Graph + OSINT')}</h3>
                      <p className="mt-1.5 text-xs text-ink-2">
                        {bi('Contextual RAG (গালফ শ্রম আইন), Graph RAG (এজেন্সি→কফিল→মামলা), এবং ৬-সোর্স OSINT (GLEIF, RDAP, DoH, Wikidata, OSM, FX)।', 'Contextual RAG (GCC/ILO law), Graph RAG (agency-kafil complaints), and 6-source live OSINT (GLEIF, RDAP, DoH, Wikidata, OSM, FX).')}
                      </p>
                    </div>
                    <div className="border border-accent bg-ink p-4 text-paper">
                      <div className="font-mono-fig text-xs text-paper/80">{bi('ধাপ ০৪ · ৫টি MCP সার্ভার', 'Stage 04 · 5 MCP Servers')}</div>
                      <h3 className="mt-1 text-base font-semibold text-paper">{bi('১৮টি স্ট্রিমেবল এন্ডপয়েন্ট', '18 Streamable Endpoints')}</h3>
                      <p className="mt-1.5 text-xs text-paper/85">
                        {bi('probashi-mcp, auth-mcp, notify-mcp, welfare-mcp ও content-mcp, Cloudflare Workers + R2 + Firebase RBAC।', 'probashi-mcp, auth-mcp, notify-mcp, welfare-mcp & content-mcp on Cloudflare Workers, R2 zero-egress storage & Firebase.')}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-rule bg-paper-2 px-4 py-3 text-xs">
                    <span>{bi('প্রোডাকশন স্ট্যাক: React 19 + Vite 8 + Tailwind v4 · Cloudflare Pages (২৬ প্রিরেন্ডার্ড রুট) · Worker API + KV + R2 · OpenAPI 3.1 (v2.0.0)', 'Production Stack: React 19 + Vite 8 + Tailwind v4 · Cloudflare Pages (26 Prerendered Routes) · Worker API + KV + R2 · OpenAPI 3.1 (v2.0.0)')}</span>
                    <Link to="/opensource" className="link-signal font-medium">{bi('API স্যান্ডবক্স দেখুন', 'Open API Sandbox')}</Link>
                  </div>
                </div>
              )}

              {current.id === 5 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'শুধু স্লাইড নয়, প্রোডাকশন ওয়েবসাইটে ২৬+ রুট, ৪টি RBAC প্যানেল (কর্মী, পরিবার, দূতাবাস EOC, অ্যাডমিন) এবং ২৩টি Figma স্ক্রিন লাইভ রয়েছে।',
                      'Not mockups: 26+ live routes, 4 RBAC panels (Worker, Family, Embassy EOC, Admin), 23 editable Figma screens, and an interactive zero-login judge demo.',
                    )}
                  </p>
                  <div className="mt-5 grid gap-5 md:grid-cols-2">
                    <div className="border-y border-r border-l-4 border-rule border-l-danger bg-paper-2 p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-fig text-xs font-semibold text-danger">CASE PS-2026-8841 · FRAUD TRAP</span>
                        <span className="font-mono-fig border border-danger bg-paper px-2.5 py-0.5 text-sm font-bold text-danger">{bi('ঝুঁকি ৯৮/১০০', 'RISK 98/100')}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold text-ink">{bi('ভুয়া চুক্তি শনাক্ত (ELA ফরেনসিক ৮৬/১০০)', 'Forged Offer Caught (ELA Tampering 86/100)')}</h3>
                      <ul className="mt-3 divide-y divide-rule text-xs text-ink-2">
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('পেশা পরিবর্তন: AC Technician -> Cleaner (KSA Art. 38)', 'Profession swap: AC Technician -> Cleaner (KSA Art. 38)')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('বেতন কম: ২,৫০০ -> ৮০০ SAR (২ বছরে ৳১৫.৩৯ লাখ ক্ষতি)', 'Wage cut: SAR 2,500 -> SAR 800 (BDT 15.39L 2-year loss)')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('পাসপোর্ট আটক শর্ত (Decision 166) + ৳১,৮৫,০০০ অতিরিক্ত ফি', 'Passport retention clause (Decision 166) + BDT 1,85,000 overcharge')}</li>
                      </ul>
                    </div>
                    <div className="border-y border-r border-l-4 border-rule border-l-safe bg-paper-2 p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-fig text-xs font-semibold text-safe">BENCHMARK #2 · CLEAN CONTRACT</span>
                        <span className="font-mono-fig border border-safe bg-paper px-2.5 py-0.5 text-sm font-bold text-safe">{bi('ঝুঁকি ০৪/১০০', 'RISK 04/100')}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold text-ink">{bi('বৈধ চুক্তি পাস (০ ফলস পজিটিভ)', 'Verified Clean Contract (0 False Positives)')}</h3>
                      <ul className="mt-3 divide-y divide-rule text-xs text-ink-2">
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('Al-Madinah Logistics (CR 1010349821) + এজেন্সি RL-1428 (৯৬/১০০)', 'Al-Madinah Logistics (CR 1010349821) + Agency RL-1428 (96/100)')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('২,৫০০ SAR বেতন, ২১ দিন সবেতন ছুটি, WPS ও GOSI যাচাইকৃত', 'SAR 2,500 salary, 21 days paid leave, WPS & GOSI verified')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('নোট: /demo সিন্থেটিক রুল-বেজড বেঞ্চমার্কে ৫০/৫০ (১০০%) পাস করে।', 'Note: /demo runs synthetic rule-based scoring passing 50/50 assertions (100%).')}</li>
                      </ul>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to="/demo" className="btn btn--compact">{bi('৬০-সেকেন্ড ডেমো খুলুন (/demo)', 'Open 60s Demo (/demo)')}</Link>
                    <Link to="/agency" className="btn btn--secondary btn--compact">{bi('লাইভ OSINT (/agency)', 'Live OSINT (/agency)')}</Link>
                    <Link to="/tools" className="btn btn--quiet btn--compact">{bi('২০০+ টুল ও ১৯৫ দেশ (/tools)', '200+ Tools & 195 Countries')}</Link>
                    <a href="https://www.figma.com/design/orynuKiu2kb6yBMXXZ1T31" target="_blank" rel="noopener noreferrer" className="btn btn--quiet btn--compact">
                      {bi('২৩-স্ক্রিন Figma ডিজাইন', '23-Screen Figma Design')}
                    </a>
                  </div>
                </div>
              )}

              {current.id === 6 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'বিজনেস মডেল (২০%): বর্তমানে ফ্রি পাইলট (Realized Revenue: ৳০)। প্রতি অডিটে AI খরচ ~৳৩ হওয়ায় স্কেলে ~৯৮% গ্রস মার্জিন সম্ভব।',
                      'Business Model (20%): Currently free pre-revenue pilot (BDT 0 realized). At ~BDT 3 AI cost per audit, monetization yields ~98% gross margin at scale.',
                    )}
                  </p>
                  <div className="mt-5 grid gap-5 lg:grid-cols-12">
                    <div className="border border-ink bg-paper-2 p-5 lg:col-span-5">
                      <div className="font-mono-fig text-xs font-semibold text-accent">
                        {bi('বাংলাদেশ ব্যাংক রেমিট্যান্স প্রবৃদ্ধি (FY২৪-FY২৬)', 'Bangladesh Bank Remittance Surge (FY24-FY26)')}
                      </div>
                      <div className="mt-4 space-y-4">
                        {REMITTANCE_BARS.map((b) => (
                          <div key={b.yrEn}>
                            <div className="font-mono-fig flex justify-between text-xs font-medium text-ink">
                              <span>{bi(b.yrBn, b.yrEn)}</span>
                              <span className="text-accent">{digits(b.label)}</span>
                            </div>
                            <div className="mt-1.5 h-5 w-full border border-rule bg-paper">
                              <div className="h-full bg-accent" style={{ width: `${b.pct}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="mt-4 text-xs text-muted">
                        {bi('ব্যাংকগুলো বৈধ রেমিট্যান্স অ্যাকাউন্ট পেতে প্রতি কর্মীতে ৳৩০০-৳৫০০ অধিগ্রহণ বাউন্টি দিতে আগ্রহী।', 'Banks pay BDT 300-500 customer acquisition bounties per verified formal remittance account.')}
                      </p>
                    </div>

                    <div className="space-y-3 lg:col-span-7">
                      <div className="border border-rule bg-paper-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink">{bi('১. ব্যাংক ও MFS রেমিট্যান্স বাউন্টি (B2B2C)', '1. Bank & MFS Remittance Bounty (B2B2C)')}</h3>
                          <span className="font-mono-fig shrink-0 text-xs font-bold text-accent">{bi('৳৩০০-৳৫০০ / অ্যাকাউন্ট', 'BDT 300-500 / acct')}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-2">{bi('২ লাখ ভেরিফায়েড কর্মী -> বার্ষিক ৳৬-১০ কোটি রেভিনিউ পটেনশিয়াল (কর্মীর জন্য সম্পূর্ণ ফ্রি)।', '2 lakh verified migrants/yr -> BDT 6-10 Cr annual revenue potential while staying 100% free for workers.')}</p>
                      </div>
                      <div className="border border-rule bg-paper-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink">{bi('২. এজেন্সি ও EU CSDDD কমপ্লায়েন্স SaaS (B2B)', '2. Verified Agency & EU CSDDD Supply-Chain SaaS (B2B)')}</h3>
                          <span className="font-mono-fig shrink-0 text-xs font-bold text-accent">{bi('৳১৫k-৳৪০k / মাস', 'BDT 15k-40k / mo')}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-2">{bi('বাল্ক চুক্তি অডিট, ভেরিফায়েড SVG ট্রাস্ট ব্যাজ এবং ইউরোপীয় বায়ারদের জন্য জিরো-ফোর্সড-লেবার CSDDD সার্টিফিকেট।', 'Bulk contract audits, verifiable SVG trust badges, and cryptographic EU CSDDD / US UFLPA compliance certificates for global brands.')}</p>
                      </div>
                      <div className="border border-rule bg-paper-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink">{bi('৩. প্রিমিয়াম ফরেনসিক অডিট ও এসক্রো ফি (B2C)', '3. Premium Forensic Audit & Escrow Verification (B2C)')}</h3>
                          <span className="font-mono-fig shrink-0 text-xs font-bold text-accent">{bi('৳২৯৯ / রিপোর্ট', 'BDT 299 / report')}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-2">{bi('AI ইনফারেন্স খরচ ~৳৩ বনাম ৳২৯৯ ফি, প্রায় ৯৮% গ্রস মার্জিন (লাইভ ক্যালকুলেটর: /business-model)।', '~BDT 3 AI inference cost vs BDT 299 fee, ~98% gross margin (interactive calculator at /business-model).')}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {current.id === 7 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'রিয়েল-ওয়ার্ল্ড ইম্প্যাক্ট ও এথিক্যাল এআই (২০%): হ্যালুসিনেশন প্রতিরোধ, সৎ পাইলট লেবেলিং এবং বাংলাদেশ PDPA ২০২৬ কমপ্লায়েন্স।',
                      'Real-World Impact & Ethical AI (20%): Anti-hallucination guardrails, honest pilot transparency, hardened OWASP security, and Bangladesh PDPA 2026 compliance.',
                    )}
                  </p>
                  <div className="mt-6 grid gap-4 md:grid-cols-3">
                    <div className="border-y border-r border-l-4 border-rule border-l-safe bg-paper-2 p-5">
                      <h3 className="text-base font-semibold text-safe">{bi('দায়িত্বশীল এআই সেফগার্ড', 'Responsible AI Guardrails')}</h3>
                      <ul className="mt-2.5 divide-y divide-rule text-xs text-ink-2">
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('Retrieval-grounded: প্রতিটি ওয়ার্নিংয়ে নির্দিষ্ট আইনের ধারা (KSA Art. 38/90/109, Decision 166) উল্লেখ থাকে।', 'Retrieval-grounded: every flag cites exact labor statutes (KSA Art. 38/90/109, Decision 166).')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('নন-কাউন্সেল ডিসক্লেইমার ও ১৬১৩৫ মানবিক এসকেলেশন প্রতিটি রিপোর্টে।', 'Clear informational disclaimer & direct human escalation to BMET 16135 on every report.')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('সৎ স্ট্যাটাস: Live বনাম Beta বনাম Planned আলাদা করে দেখানো আছে।', 'Honest labeling: Live vs Beta vs Planned features transparently distinguished.')}</li>
                      </ul>
                    </div>
                    <div className="border-y border-r border-l-4 border-rule border-l-ink bg-paper-2 p-5">
                      <h3 className="text-base font-semibold text-ink">{bi('বাংলাদেশ PDPA ২০২৬ (আইন নং ৬৩)', 'Bangladesh PDPA 2026 (Act No. 63)')}</h3>
                      <ul className="mt-2.5 divide-y divide-rule text-xs text-ink-2">
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('ক্লায়েন্ট-সাইড OCR + ELA: সংবেদনশীল ডেটা প্রথমে ইউজারের ফোনেই প্রসেস হয়।', 'Client-side OCR + ELA minimize raw PII transfer.')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('/privacy পেজে Gemini, Groq, Cloudflare R2, Firebase প্রসেসর, ক্রস-বর্ডার ও ৭ কর্মদিবসে অ্যাকাউন্ট মুছে ফেলার অধিকার।', '/privacy explicitly discloses Gemini, Groq, Cloudflare R2, Firebase, cross-border transfers & 7-day erasure.')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('ওনার-স্কোপড R2 ভল্ট (contracts/{uid}/...)।', 'Owner-scoped private R2 vault (contracts/{uid}/...).')}</li>
                      </ul>
                    </div>
                    <div className="border-y border-r border-l-4 border-rule border-l-accent bg-paper-2 p-5">
                      <h3 className="text-base font-semibold text-accent">{bi('সিকিউরিটি ভেরিফায়েড (৯/৯ OWASP)', 'Hardened Security (9/9 OWASP)')}</h3>
                      <ul className="mt-2.5 divide-y divide-rule text-xs text-ink-2">
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('RS256 Firebase JWT (Google JWKS) ও Firestore ডিফল্ট-ডিনাই RBAC।', 'RS256 Firebase JWT (Google JWKS) + default-deny Firestore RBAC rules.')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('SSRF ব্লক (127.0.0.1 / metadata IP) + স্ট্রিক্ট রেজেক্স SQLi প্রোটেকশন।', 'SSRF blocking (127.0.0.1 / cloud metadata) + anchored regex SQLi defense.')}</li>
                        <li className="py-1.5 first:pt-0 last:pb-0">{bi('HSTS Preload, CSP, X-Frame DENY, KV রেট-লিমিট ও /.well-known/security.txt।', 'HSTS Preload, strict CSP, X-Frame DENY, KV rate limiting & /.well-known/security.txt.')}</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {current.id === 8 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'স্কেলেবিলিটি (১০%): জিরো-অপস Cloudflare এজ ইনফ্রাস্ট্রাকচার ও মডুলার কান্ট্রি রুলপ্যাক দিয়ে বিশ্বব্যাপী স্কেল করার জন্য ডিজাইনকৃত।',
                      'Scalability (10%): Zero-ops Cloudflare Edge compute and modular JSON corridor rulepacks built for global migrant protection.',
                    )}
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="border border-ink bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-accent">{digits('168M')}</div>
                      <div className="mt-1 text-sm font-semibold text-ink">{bi('গ্লোবাল প্রবাসী কর্মী (IOM / ILO)', 'Global Migrant Workers (IOM / ILO)')}</div>
                      <p className="mt-1 text-xs text-ink-2">{bi('বিশ্বব্যাপী ৩০.৪ কোটি আন্তর্জাতিক অভিবাসীর মধ্যে ১৬.৮ কোটি সরাসরি কর্মজীবী।', '168M active international migrant workers out of 304M global migrants.')}</p>
                    </div>
                    <div className="border border-ink bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-accent">{digits('$685B')}</div>
                      <div className="mt-1 text-sm font-semibold text-ink">{bi('LMIC রেমিট্যান্স প্রবাহ (World Bank)', 'LMIC Remittances (World Bank)')}</div>
                      <p className="mt-1 text-xs text-ink-2">{bi('মোট গ্লোবাল রেমিট্যান্স $৯০৫B, যা সম্মিলিত FDI ও ODA-এর চেয়েও বেশি।', '$905B total global remittances, exceeding combined FDI and ODA inflows.')}</p>
                    </div>
                    <div className="border border-ink bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-safe">{bi('১৯৫ দেশ', '195 Nations')}</div>
                      <div className="mt-1 text-sm font-semibold text-ink">{bi('কনফিগ-ড্রিভেন করিডোর বিস্তার', 'Config-Driven Corridor Scaling')}</div>
                      <p className="mt-1 text-xs text-ink-2">{bi('নতুন দেশ/ভাষা (হিন্দি, নেপালি, তাগালগ, উর্দু) যোগ করতে শুধু JSON রুলপ্যাক যোগ করলেই হয়।', 'Adding India, Nepal, Philippines, or Pakistan requires only new JSON corridor rulepacks & voice packs.')}</p>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 border-t-2 border-ink pt-4 text-xs sm:grid-cols-3">
                    <div>
                      <div className="font-mono-fig font-bold text-accent">{bi('ফেজ ১ (এখন লাইভ) · বাংলাদেশ', 'Phase 1 (Live) · Bangladesh')}</div>
                      <p className="mt-1 text-ink-2">{bi('সৌদি, UAE, কাতার, মালয়েশিয়া ও ইউরোপ (+৪৬% H1 ২০২৬) করিডোর, ওয়েব + প্রিরেন্ডার্ড PWA।', 'KSA, UAE, Qatar, Malaysia & EU (+46% H1 2026 growth) corridors on zero-cost Cloudflare Edge.')}</p>
                    </div>
                    <div>
                      <div className="font-mono-fig font-bold text-ink">{bi('ফেজ ২ (৬-১২ মাস) · WhatsApp + ব্যাংক', 'Phase 2 (6-12 Mo) · WhatsApp + Banks')}</div>
                      <p className="mt-1 text-ink-2">{bi('অফিশিয়াল WhatsApp Cloud Bot, ব্যাংক রেমিট্যান্স বাউন্টি ও অফলাইন দূতাবাস এজ (Ollama + Qwen2.5)।', 'WhatsApp Business Cloud Bot, bank remittance bounty API, and offline embassy edge (Ollama + Qwen2.5).')}</p>
                    </div>
                    <div>
                      <div className="font-mono-fig font-bold text-ink">{bi('ফেজ ৩ (১২-২৪ মাস) · গ্লোবাল সাউথ', 'Phase 3 (12-24 Mo) · Global South')}</div>
                      <p className="mt-1 text-ink-2">{bi('MIT ওপেন-সোর্স কোরের মাধ্যমে দক্ষিণ ও দক্ষিণ-পূর্ব এশিয়ার ৬টি মূল প্রেরণকারী দেশে বিস্তার।', 'MIT open-source core deployed across India, Nepal, Pakistan, Philippines & Indonesia corridors.')}</p>
                    </div>
                  </div>
                </div>
              )}

              {current.id === 9 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'প্রতিটি দাবি কোডবেস এবং অটোমেটেড ভেরিফিকেশন দিয়ে প্রমাণিত।',
                      'Every engineering claim is backed by automated live tests, benchmark suites, and production observability.',
                    )}
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="border border-safe bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-safe">{digits('30 / 30')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('অটোমেটেড লাইভ স্মোক টেস্ট পাস (tools/smoke-test.mjs)', 'Automated Live Smoke Tests Passing (tools/smoke-test.mjs)')}</div>
                    </div>
                    <div className="border border-safe bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-safe">{digits('50 / 50')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('Triple-RAG অডিট অ্যাসারশন পাস (১০০% নির্ভুলতা)', 'Triple-RAG Audit Assertions Passing (100% Accuracy)')}</div>
                    </div>
                    <div className="border border-ink bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-ink">{digits('0 FAIL')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('Hallmark sloplint · ২.০৮ MB ডেড ফন্ট ও ইমেজ সাশ্রয়', 'Hallmark sloplint clean · 2.08 MB dead assets trimmed')}</div>
                    </div>
                    <div className="border border-ink bg-paper-2 p-5">
                      <div className="font-mono-fig text-3xl font-bold text-accent">{digits('23')}</div>
                      <div className="mt-1 text-xs font-medium text-ink-2">{bi('এডিটেবল Figma স্ক্রিন ও ২৮+ SEO/GEO প্রিরেন্ডার্ড রুট', 'Editable Figma Screens & 28+ Prerendered SEO/GEO Routes')}</div>
                    </div>
                  </div>
                  <div className="mt-5 border border-rule bg-paper-2 p-4 text-xs leading-relaxed text-ink-2">
                    <strong className="text-ink">{bi('SEO, GEO ও AEO রেডিনেস:', 'SEO, GEO & AEO Readiness:')}</strong>{' '}
                    {bi(
                      'প্রাইমারি কাস্টম ডোমেইন probashi-shield.equisaas-bd.com, llms.txt + llms-full.txt, JSON-LD SearchAction + FAQPage + HowTo, সেন্টার-ফোকাসড 1200x630 ও 1080x1080 OG কার্ড এবং OpenAPI 3.1 (v2.0.0)।',
                      'Primary domain probashi-shield.equisaas-bd.com, llms.txt + llms-full.txt, JSON-LD SearchAction + FAQPage + HowTo, centered 1200x630 & 1080x1080 OG cards, and OpenAPI 3.1 (v2.0.0).',
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a href="/openapi.yaml" target="_blank" rel="noopener noreferrer" className="btn btn--quiet btn--compact">OpenAPI v2.0.0</a>
                    <a href="/.well-known/security.txt" target="_blank" rel="noopener noreferrer" className="btn btn--quiet btn--compact">security.txt</a>
                    <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="btn btn--quiet btn--compact">llms.txt</a>
                    <Link to="/privacy" className="btn btn--quiet btn--compact">{bi('PDPA ২০২৬ প্রাইভেসি', 'PDPA 2026 Privacy')}</Link>
                  </div>
                </div>
              )}

              {current.id === 10 && (
                <div>
                  <h2 className="font-display text-ink">{bi(current.titleBn, current.titleEn)}</h2>
                  <p className="mt-2 max-w-[75ch] text-sm text-ink-2">
                    {bi(
                      'প্রতিটি প্রবাসী কর্মী যেন বিমানে ওঠার আগেই নিরাপদ থাকেন, ঢাকা থেকে রিয়াদ পর্যন্ত আমাদের টিম প্রস্তুত।',
                      'Every migrant worker deserves a verified shield before boarding the plane, uniting Dhaka engineering with Riyadh corridor insight.',
                    )}
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { name: 'Jannatul Nayeem', role: bi('টিম লিড · সিস্টেম, AI মেস ও সিকিউরিটি', 'Team Lead · Architecture, AI Mesh & Security'), tag: 'BD · Physical' },
                      { name: 'Sanzida Rahman', role: bi('প্রোডাক্ট ও ইউএক্স ডিজাইনার · Figma সিস্টেম', 'Product / UX Lead · Bangla UX & Figma'), tag: 'BD · Female' },
                      { name: 'Abdul Awal Ibn Rafi', role: bi('ফুল-স্ট্যাক ডেভেলপার · React & Firebase', 'Full-Stack Developer · React & Firebase'), tag: 'BD · Physical' },
                      { name: 'Omar Faruk Sajid', role: bi('এসইও, জিইও ও গ্রোথ স্ট্র্যাটেজিস্ট', 'SEO, GEO & Growth Strategist'), tag: 'BD · Virtual' },
                      { name: 'Abu Bakr Siddiq', role: bi('ভিজ্যুয়াল মিডিয়া ও ১৮০ সেকেন্ড পিচ ভিডিও', 'Visual Design & 180s Pitch Production'), tag: 'BD · Physical' },
                      { name: 'Rakibul Islam', role: bi('NRB ডোমেইন এক্সপার্ট · সৌদি করিডোর', 'NRB Domain Expert · Saudi Corridor'), tag: 'KSA · NRB' },
                    ].map((m) => (
                      <div key={m.name} className="border border-rule bg-paper-2 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink">{m.name}</span>
                          <span className="font-mono-fig border border-accent/40 bg-paper px-1.5 py-0.5 text-xs text-accent">{m.tag}</span>
                        </div>
                        <div className="mt-1 text-xs text-ink-2">{m.role}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 grid gap-4 border-t-2 border-ink pt-4 md:grid-cols-2">
                    <div className="border border-accent bg-paper-2 p-4">
                      <div className="font-mono-fig text-xs font-semibold text-accent">{bi('আমাদের আহ্বান (The Ask)', 'The Ask')}</div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink">
                        {bi(
                          '১. সরকারি BMET/MoFA লাইভ ভেরিফিকেশন MoU · ২. একটি ব্যাংক রেমিট্যান্স পাইলট ও একটি দূতাবাস EOC পাইলট · ৩. ভেরিফিকেশন অপারেশনের জন্য সীড গ্রান্ট।',
                          '1. Official BMET/MoFA data-sharing MoU · 2. One Bank Remittance pilot & one Embassy EOC pilot · 3. Seed capital for verification ops & outreach.',
                        )}
                      </p>
                    </div>
                    <div className="border border-ink bg-ink p-4 text-paper">
                      <div className="font-mono-fig text-xs text-paper/80">{bi('লাইভ লিংকসমূহ (উভয় ডোমেইন চালু)', 'Live Production Links (Both Domains Active)')}</div>
                      <div className="font-mono-fig mt-1.5 space-y-1 text-xs">
                        <div>Primary: <a href="https://probashi-shield.equisaas-bd.com" target="_blank" rel="noopener noreferrer" className="underline">https://probashi-shield.equisaas-bd.com</a></div>
                        <div>Mirror: <a href="https://probashi-shield.pages.dev" target="_blank" rel="noopener noreferrer" className="underline">https://probashi-shield.pages.dev</a></div>
                        <div>Figma (23 Screens): <a href="https://www.figma.com/design/orynuKiu2kb6yBMXXZ1T31" target="_blank" rel="noopener noreferrer" className="underline">figma.com/design/orynuKiu2kb6yBMXXZ1T31</a></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="font-mono-fig flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted">
              <span>{bi('প্রবাসীশিল্ড এআই · টিম ক্লাইবো · probashi-shield.equisaas-bd.com', 'ProbashiShield AI · Team CLYBo · probashi-shield.equisaas-bd.com')}</span>
              <span>{bi('কীবোর্ড: ← / → নেভিগেট · T টাইমার · N নোটস · F ফুলস্ক্রিন', 'Keys: Left/Right Navigate · T Timer · N Notes · F Fullscreen')}</span>
            </div>
          </article>
        )}

        <div className="no-print mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => setIdx((i) => Math.max(0, i - 1))}
                className="btn btn--secondary btn--compact"
              >
                {bi('আগের স্লাইড', 'Previous')}
              </button>
              <button
                type="button"
                disabled={idx === SLIDES.length - 1}
                onClick={() => setIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
                className="btn btn--compact"
              >
                {bi('পরের স্লাইড', 'Next Slide')}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setShowNotes((v) => !v)} className="btn btn--quiet btn--compact">
                {showNotes ? bi('স্পিকার নোট লুকান (N)', 'Hide Notes (N)') : bi('স্পিকার নোট দেখুন (N)', 'Speaker Notes (N)')}
              </button>
              <Link to="/demo" className="btn btn--quiet btn--compact">
                {bi('লাইভ ডেমো (/demo)', 'Live Demo (/demo)')}
              </Link>
              <Link to="/" className="btn btn--quiet btn--compact">
                {bi('হোমপেজ', 'Home')}
              </Link>
            </div>
          </div>

          {showNotes && !showGrid && (
            <aside aria-label={bi('৩-মিনিটের স্পিকার স্ক্রিপ্ট', '3-minute speaker script')} className="border-y border-r border-l-4 border-rule border-l-accent bg-paper-2 p-4">
              <div className="font-mono-fig text-xs font-semibold text-accent">
                {bi(`স্পিকার স্ক্রিপ্ট (${digits(current.timeRange)})`, `Speaker Teleprompter (${current.timeRange})`)}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {bi(current.notesBn, current.notesEn)}
              </p>
            </aside>
          )}
        </div>
      </main>
    </div>
  )
}
