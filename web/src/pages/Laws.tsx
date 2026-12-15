import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { GULF_LABOR_LAW_CORPUS, ILO_FORCED_LABOR_INDICATORS, type LaborLawArticle } from '../lib/rag'
import { usePrefs } from '../lib/prefs'
import { useAuth } from '../lib/auth'
import {
  askGuardianStream,
  assessTradeAcademy,
  checkMedicalPrep,
  fetchWorkplaceQuiz,
  getCountryMacroStats,
  getGlobalCorridors,
  getLiveFxRates,
  getSalaryBenchmarks,
  semanticLawSearch,
  simulateInterview,
  simulateIvrHotline,
  translateDialect,
  type AcademyAssessResult,
  type ChatTurn,
  type GlobalCorridorRow,
  type InterviewSimResult,
  type IvrSimResult,
  type MedicalPrepResult,
  type SalaryBenchmarkRow,
  type SemanticLawMatch,
  type VoiceTranslateResult,
  type WorkplaceQuizResult,
  type WorldBankMacroResponse,
} from '../lib/api'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { speakText, stopReading } from '../lib/tts'
import { usePageSeo } from '../lib/seo'
import { InteractiveDualAreaChart } from '../components/InteractiveCharts'

function extractLegalBadges(text: string): string[] {
  const patterns: Array<[RegExp, string]> = [
    [/Article\s*38|ধারা\s*৩৮/i, 'KSA Art. 38'],
    [/Article\s*90|ধারা\s*৯০|WPS/i, 'KSA Art. 90 (WPS)'],
    [/Article\s*109|ধারা\s*১০৯/i, 'KSA Art. 109'],
    [/Decision\s*(?:No\.?)?\s*166|166|১৬৬/i, 'Decision 166'],
    [/2013|২০১৩|Section\s*19|ধারা\s*১৯/i, 'Emigration Act 2013'],
    [/16135|১৬১৩৫/, 'BMET 16135'],
    [/19911|১৯৯১১/, 'MHRSD 19911'],
  ]
  return patterns.filter(([re]) => re.test(text)).map(([, label]) => label)
}

const TOPIC_LABEL: Record<string, { bn: string; en: string }> = {
  all: { bn: 'সব আইন', en: 'All Laws' },
  profession: { bn: 'পেশা পরিবর্তন', en: 'Job Swap' },
  wage: { bn: 'বেতন ও WPS', en: 'Wages & WPS' },
  passport: { bn: 'পাসপোর্ট আটক', en: 'Passport Hold' },
  leave: { bn: 'ছুটি ও টিকিট', en: 'Leave & Ticket' },
  recruitment_fee: { bn: 'অতিরিক্ত ফি', en: 'Illegal Fees' },
}

const CURRENCY_RATE: Record<string, { label: string; labelEn: string; bdt: number }> = {
  SAR: { label: 'সৌদি রিয়াল (SAR)', labelEn: 'Saudi Riyal (SAR)', bdt: 32.0 },
  AED: { label: 'দিরহাম (AED)', labelEn: 'UAE Dirham (AED)', bdt: 32.7 },
  QAR: { label: 'কাতারি রিয়াল (QAR)', labelEn: 'Qatari Riyal (QAR)', bdt: 33.0 },
  OMR: { label: 'ওমানি রিয়াল (OMR)', labelEn: 'Omani Rial (OMR)', bdt: 311.0 },
  MYR: { label: 'মালয়েশিয়ান রিঙ্গিত (MYR)', labelEn: 'Malaysian Ringgit (MYR)', bdt: 27.2 },
  SGD: { label: 'সিঙ্গাপুর ডলার (SGD)', labelEn: 'Singapore Dollar (SGD)', bdt: 90.0 },
  EUR: { label: 'ইউরো (EUR)', labelEn: 'Euro (EUR)', bdt: 129.0 },
  GBP: { label: 'পাউন্ড (GBP)', labelEn: 'British Pound (GBP)', bdt: 152.0 },
  USD: { label: 'মার্কিন ডলার (USD)', labelEn: 'US Dollar (USD)', bdt: 120.0 },
}

const HOTLINES = [
  { country: 'বাংলাদেশ (BMET ও প্রবাসী কল্যাণ)', countryEn: 'Bangladesh (BMET & Probashi Welfare)', number: '16135', note: '২৪/৭ সরকারি প্রবাসী হেল্পলাইন (ফ্রি)', noteEn: '24/7 Official Migrant Helpline (Free)' },
  { country: 'সৌদি আরব - বাংলাদেশ দূতাবাস (রিয়াদ)', countryEn: 'Saudi Arabia - Bangladesh Embassy (Riyadh)', number: '+966 11 419 5300', note: 'শ্রম উইং ও জরুরি পাসপোর্ট সহায়তা', noteEn: 'Labor Wing & Emergency Passport Support' },
  { country: 'সৌদি আরব - কনস্যুলেট জেনারেল (জেদ্দা)', countryEn: 'Saudi Arabia - Consulate General (Jeddah)', number: '+966 12 687 8465', note: 'পশ্চিম অঞ্চল শ্রম ও আটক সহায়তা', noteEn: 'Western Region Labor & Detention Help' },
  { country: 'সংযুক্ত আরব আমিরাত (আবুধাবি দূতাবাস)', countryEn: 'UAE - Bangladesh Embassy (Abu Dhabi)', number: '+971 2 446 5100', note: 'শ্রম ও কনস্যুলার ইমার্জেন্সি', noteEn: 'Labor & Consular Emergency Desk' },
  { country: 'কাতার (দোহা দূতাবাস)', countryEn: 'Qatar - Bangladesh Embassy (Doha)', number: '+974 4467 1927', note: 'জরুরি শ্রম কল্যাণ ডেস্ক', noteEn: 'Emergency Labor Welfare Desk' },
  { country: 'মালয়েশিয়া (কুয়ালালামপুর হাইকমিশন)', countryEn: 'Malaysia - High Commission (Kuala Lumpur)', number: '+60 3 2604 0946', note: 'শ্রমিক সুরক্ষা ও বৈধতা সহায়তা', noteEn: 'Worker Protection & Legalization Help' },
]

interface PhraseCard {
  id: string
  cat: string
  bn: string
  ar: string
  pronounceBn: string
  en: string
}

const PHRASE_CARDS: PhraseCard[] = [
  {
    id: 'passport',
    cat: 'পাসপোর্ট আটক',
    bn: 'আমার কফিল আমার পাসপোর্ট আটকে রেখেছে, ফেরত দিচ্ছে না।',
    ar: 'كفيلي يحتجز جواز سفري ويرفض تسليمه لي.',
    pronounceBn: 'কাফিলি ইয়াহতাজিযু জাওয়াযা সাফারি ওয়া ইয়ারফুদু তাসলিমাহু লি।',
    en: 'My sponsor is holding my passport and refuses to return it.',
  },
  {
    id: 'wage',
    cat: 'বকেয়া বেতন',
    bn: 'আমি ৩ মাস ধরে আমার বেতন পাইনি।',
    ar: 'لم أستلم راتبي منذ ثلاثة أشهر.',
    pronounceBn: 'লাম আস্তালিম রাতিবি মুনযু ছালাছাতি আশহুর।',
    en: 'I have not received my salary for three months.',
  },
  {
    id: 'job',
    cat: 'কাজ পরিবর্তন',
    bn: 'আমাকে চুক্তিপত্রের বাইরে অন্য কাজে বাধ্য করা হচ্ছে।',
    ar: 'يجبرونني على عمل مختلف عن عقد العمل الخاص بي.',
    pronounceBn: 'ইয়ুজবিরুনানি আলা আমালিন মুখতালিফিন আন আকদিল আমাল।',
    en: 'They are forcing me to do work different from my contract.',
  },
  {
    id: 'embassy',
    cat: 'দূতাবাস',
    bn: 'দয়া করে আমাকে বাংলাদেশ দূতাবাসের সাথে যোগাযোগ করতে দিন।',
    ar: 'من فضلك، أريد الاتصال بسفارة بنغلاديش فوراً.',
    pronounceBn: 'মিন ফাদলিক, উরিদু আল-ইত্তিসাল বিসাফারাতি বাংলাদেশ ফাওরান।',
    en: 'Please let me contact the Bangladesh Embassy immediately.',
  },
  {
    id: 'medical',
    cat: 'স্বাস্থ্য / জরুরি',
    bn: 'আমি অসুস্থ, আমার এখনই ডাক্তার ও চিকিৎসা দরকার।',
    ar: 'أنا مريض وأحتاج إلى طبيب وعلاج فوري.',
    pronounceBn: 'আনা মারিদুন ওয়া আহতাজু ইলা তাবিবিন ওয়া ইলাজিন ফাওরি।',
    en: 'I am sick and need a doctor and immediate medical care.',
  },
  {
    id: 'iqama',
    cat: 'আকামা / পুলিশ',
    bn: 'আমার বৈধ আকামা আছে, কিন্তু কফিল নবায়ন করছে না।',
    ar: 'لدي إقامة نظامية ولكن الكفيل يرفض تجديدها.',
    pronounceBn: 'লাদাইয়া ইকামাতুন নিযামিয়্যা ওয়ালাকিন্নাল কাফিল ইয়ারফুদু তাজদিদাহা।',
    en: 'I have legal residency, but my sponsor refuses to renew my Iqama.',
  },
]

const COUNTRY_GUIDES = [
  {
    country: 'সৌদি আরব (KSA)',
    portalName: 'MOFA Visa / Qiwa / Musaned',
    portalUrl: 'https://visa.mofa.gov.sa',
    docs: ['পাসপোর্ট (৬+ মাস)', 'GAMCA মেডিকেল', 'পুলিশ ক্লিয়ারেন্স', 'Musaned / Qiwa ডিজিটাল চুক্তি', 'BMET স্মার্ট কার্ড'],
    warning: '“ফ্রি ভিসা” নামে কোনো বৈধ সৌদি ভিসা নেই; ড্রাইভার বলে ক্লিনার ভিসা দিলে এয়ারপোর্টেই আটকে যান।',
  },
  {
    country: 'সংযুক্ত আরব আমিরাত (UAE)',
    portalName: 'ICP Smart Services / MOHRE',
    portalUrl: 'https://smartservices.icp.gov.ae',
    docs: ['ভ্যালিড এন্ট্রি পারমিট', 'MOHRE অফার লেটার (বাংলা/ইংরেজি)', 'পুলিশ ক্লিয়ারেন্স', 'BMET ক্লিয়ারেন্স'],
    warning: 'ভিজিট ভিসায় কাজের কথা বলে নিয়ে গেলে তা অবৈধ - অবশ্যই MOHRE Offer Letter দেখে নিন।',
  },
  {
    country: 'কাতার (Qatar)',
    portalName: 'MOI Qatar Visa Inquiry',
    portalUrl: 'https://portal.moi.gov.qa',
    docs: ['MOI ভিসা নম্বর যাচাই', 'QVC মেডিকেল ও বায়োমেট্রিক', 'পুলিশ ক্লিয়ারেন্স', 'BMET স্মার্ট কার্ড'],
    warning: 'ঢাকায় Qatar Visa Center (QVC)-এ আঙুলের ছাপ ও চুক্তি সই করার সময় আসল বেতন নিশ্চিত করুন।',
  },
  {
    country: 'ওমান (Oman)',
    portalName: 'Royal Oman Police eVisa',
    portalUrl: 'https://evisa.rop.gov.om',
    docs: ['পাসপোর্ট (৬+ মাস)', 'GAMCA মেডিকেল', 'ROP স্পন্সর ভিসা কপি', 'BMET স্মার্ট কার্ড'],
    warning: 'স্পন্সরের CR নম্বর ও পূর্বের বেতন বকেয়ার অভিযোগ আছে কি না যাচাই করুন।',
  },
  {
    country: 'মালয়েশিয়া (Malaysia)',
    portalName: 'FWCMS / MYEG e-Services',
    portalUrl: 'https://eservices.imi.gov.my',
    docs: ['Calling Visa (VDR)', 'Bio-Medical ফিটনেস', 'ই-ভিসা (MYVisa)', 'BMET স্মার্ট কার্ড'],
    warning: 'কলিং ভিসা হাতে পাওয়ার আগে দালালকে সম্পূর্ণ টাকা দেবেন না; নির্ধারিত সরকারি ফি যাচাই করুন।',
  },
  {
    country: 'সিঙ্গাপুর (Singapore)',
    portalName: 'MOM Work Pass Status',
    portalUrl: 'https://www.mom.gov.sg',
    docs: ['IPA (In-Principle Approval) লেটার', 'BCA Skill Certificate (থাকলে)', 'মেডিকেল ও সেফটি কোর্স'],
    warning: 'IPA লেটারের বেতন ও কোম্পানির নাম MOM পোর্টালে QR/FIN দিয়ে সরাসরি যাচাই করা যায়।',
  },
]

export default function Laws() {
  usePageSeo('গালফ শ্রম আইন, আরবি কার্ড ও ২.৫% রেমিট্যান্স', '২৪/৭ AI প্রবাসী অভিভাবক, সৌদি শ্রম আইন, আরবি ইমার্জেন্সি ভয়েস কার্ড, Qiwa/হুরুব গাইড ও ২.৫% রেমিট্যান্স ক্যালকুলেটর।', '/laws')
  const { lang, bi } = usePrefs()
  const { user } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'ai' | 'guide' | 'phrases' | 'calc' | 'interview'>('ai')
  const [guideSection, setGuideSection] = useState<'laws' | 'countries' | 'qiwa'>('laws')

  // AI Interview Coach state
  const [ivCountry, setIvCountry] = useState('Saudi Arabia')
  const [ivJob, setIvJob] = useState('AC Technician')
  const [ivSalary, setIvSalary] = useState('1800 SAR')
  const [ivStage, setIvStage] = useState<'airport' | 'employer'>('airport')
  const [ivAnswer, setIvAnswer] = useState('')
  const [ivBusy, setIvBusy] = useState(false)
  const [ivErr, setIvErr] = useState('')
  const [ivResult, setIvResult] = useState<InterviewSimResult | null>(null)
  const [topic, setTopic] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [bigCard, setBigCard] = useState<PhraseCard | null>(null)
  const [playingCardId, setPlayingCardId] = useState<string | null>(null)
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null)
  const [ttsNotice, setTtsNotice] = useState('')

  // AI Legal Chat & Multi-Model Router state
  const [chatQ, setChatQ] = useState(() => params.get('ask') ?? '')
  const [selectedModel, setSelectedModel] = useState('auto')
  const [chatHistory, setChatHistory] = useState<Array<ChatTurn & { engine?: string }>>([])
  const [chatBusy, setChatBusy] = useState(false)
  const [chatErr, setChatErr] = useState('')
  const [listening, setListening] = useState(false)

  // Semantic BGE-M3 Law Search + EOSB Gratuity + Overtime Calculators state
  const [semQuery, setSemQuery] = useState('')
  const [semBusy, setSemBusy] = useState(false)
  const [semEngine, setSemEngine] = useState('')
  const [semMatches, setSemMatches] = useState<SemanticLawMatch[]>([])
  const [eosbSalary, setEosbSalary] = useState('2500')
  const [eosbYears, setEosbYears] = useState('4')
  const [eosbReason, setEosbReason] = useState<'employer' | 'resign'>('employer')
  const [otBasic, setOtBasic] = useState('1800')
  const [otHours, setOtHours] = useState('40')

  // 2-Way Real-Time Voice Translator + Verified Salary Benchmark Index state
  const [trText, setTrText] = useState('')
  const [trFrom, setTrFrom] = useState('bn')
  const [trTo, setTrTo] = useState('ar')
  const [trBusy, setTrBusy] = useState(false)
  const [trListening, setTrListening] = useState(false)
  const [trResult, setTrResult] = useState<VoiceTranslateResult | null>(null)
  const [salaryRows, setSalaryRows] = useState<SalaryBenchmarkRow[]>([])
  const [salaryCityFilter, setSalaryCityFilter] = useState('ALL')
  const [medCountry, setMedCountry] = useState('Saudi Arabia')
  const [medTrade, setMedTrade] = useState('Driver')
  const [medCond, setMedCond] = useState('None')
  const [medBusy, setMedBusy] = useState(false)
  const [medResult, setMedResult] = useState<MedicalPrepResult | null>(null)
  const [quizCountry, setQuizCountry] = useState('Saudi Arabia')
  const [quizBusy, setQuizBusy] = useState(false)
  const [quizData, setQuizData] = useState<WorkplaceQuizResult | null>(null)
  const [quizPick, setQuizPick] = useState<number | null>(null)
  const [globalCorridors, setGlobalCorridors] = useState<GlobalCorridorRow[]>([])
  const [corridorRegion, setCorridorRegion] = useState('ALL')
  const [acadTrade, setAcadTrade] = useState('AC Technician')
  const [acadCountry, setAcadCountry] = useState('Saudi Arabia')
  const [acadAns, setAcadAns] = useState('')
  const [acadBusy, setAcadBusy] = useState(false)
  const [acadRes, setAcadRes] = useState<AcademyAssessResult | null>(null)
  const [ivrRl, setIvrRl] = useState('RL-1428')
  const [ivrBusy, setIvrBusy] = useState(false)
  const [ivrRes, setIvrRes] = useState<IvrSimResult | null>(null)

  useEffect(() => {
    getGlobalCorridors()
      .then((r) => setGlobalCorridors(r.corridors))
      .catch(() => {})
  }, [])

  useEffect(() => {
    getSalaryBenchmarks()
      .then((r) => setSalaryRows(r.benchmarks))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const prefill = params.get('ask')
    if (!prefill) return
    const id = setTimeout(() => {
      setTab('ai')
      setChatQ(prefill)
    }, 0)
    return () => clearTimeout(id)
  }, [params])

  // Fee & Wage Deficit Calculator state
  const [currency, setCurrency] = useState('SAR')
  const [promisedWage, setPromisedWage] = useState('2500')
  const [contractWage, setContractWage] = useState('800')
  const [brokerFeeBDT, setBrokerFeeBDT] = useState('350000')
  const [govCeilingBDT] = useState(165000)

  // Remittance 2.5% Calculator state + Live FX & World Bank Macro
  const [remitFx, setRemitFx] = useState('2000')
  const [remitCur, setRemitCur] = useState('SAR')
  const [liveRates, setLiveRates] = useState<Record<string, number>>({})
  const [fxSource, setFxSource] = useState<string>('baseline')
  const [macroCountry, setMacroCountry] = useState('BGD')
  const [macroStats, setMacroStats] = useState<WorldBankMacroResponse | null>(null)

  useEffect(() => {
    getLiveFxRates()
      .then((d) => {
        setLiveRates(d.ratesToBdt)
        setFxSource(d.source)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    getCountryMacroStats(macroCountry)
      .then(setMacroStats)
      .catch(() => {})
  }, [macroCountry])

  const filteredLaws = useMemo(() => {
    const q = search.trim().toLowerCase()
    return GULF_LABOR_LAW_CORPUS.filter((art: LaborLawArticle) => {
      if (topic !== 'all' && art.topic !== topic) return false
      if (!q) return true
      return (
        art.jurisdiction.toLowerCase().includes(q) ||
        art.article.toLowerCase().includes(q) ||
        art.lawName.toLowerCase().includes(q) ||
        art.legalTextBn.toLowerCase().includes(q) ||
        art.legalTextEn.toLowerCase().includes(q)
      )
    })
  }, [topic, search])

  function speakArabic(text: string, cardId?: string) {
    setTtsNotice('')
    if (cardId && playingCardId === cardId) {
      stopReading()
      setPlayingCardId(null)
      return
    }
    speakText(text, {
      lang: 'ar-SA',
      rate: 0.88,
      onStart: () => { if (cardId) setPlayingCardId(cardId) },
      onEnd: () => setPlayingCardId(null),
      onError: (reason) => {
        if (reason === 'no-voice') {
          setTtsNotice('আরবি ভয়েস প্যাক সীমিত - প্রয়োজন হলে “বড় স্ক্রিনে দেখান” সামনে ধরুন।')
        } else {
          setPlayingCardId(null)
          setTtsNotice('এই ডিভাইসে আরবি ভয়েস বাজানো যায়নি - “বড় স্ক্রিনে দেখান” ব্যবহার করুন।')
        }
      },
    })
  }

  function speakBangla(text: string, idx?: number) {
    setTtsNotice('')
    if (idx !== undefined && speakingIdx === idx) {
      stopReading()
      setSpeakingIdx(null)
      return
    }
    speakText(text, {
      lang: 'bn-BD',
      rate: 0.95,
      onStart: () => { if (idx !== undefined) setSpeakingIdx(idx) },
      onEnd: () => setSpeakingIdx(null),
      onError: (reason) => {
        if (reason === 'no-voice') {
          setTtsNotice('আপনার ডিভাইসে বাংলা ভয়েস প্যাক নেই - ফলাফল পড়তে ব্রাউজারে Bangla TTS চালু করুন বা পর্দায় দেখুন।')
        } else {
          setSpeakingIdx(null)
        }
      },
    })
  }

  async function sendChat(questionText: string) {
    const q = questionText.trim()
    if (!q || chatBusy) return
    if (!user) {
      nav(`/login?next=${encodeURIComponent('/laws')}&ask=${encodeURIComponent(q)}`)
      return
    }
    setChatErr('')
    setChatBusy(true)
    const historyForApi = chatHistory.map(({ role, text }) => ({ role, text }))
    const baseHistory = [...chatHistory, { role: 'user' as const, text: q }]
    setChatHistory([...baseHistory, { role: 'assistant', text: '', engine: 'streaming' }])
    setChatQ('')
    try {
      const res = await askGuardianStream(q, historyForApi, (partial, usedEngine) => {
        setChatHistory([...baseHistory, { role: 'assistant', text: partial, engine: usedEngine ?? 'streaming' }])
      }, undefined, selectedModel)
      setChatHistory([...baseHistory, { role: 'assistant', text: res.answer, engine: res.engine }])
    } catch {
      setChatHistory(baseHistory)
      setChatErr('AI উত্তর আনা যায়নি - কিছুক্ষণ পর আবার চেষ্টা করুন।')
    } finally {
      setChatBusy(false)
    }
  }

  function onChatSubmit(e: FormEvent) {
    e.preventDefault()
    sendChat(chatQ)
  }

  const rate = liveRates[currency] ?? CURRENCY_RATE[currency]?.bdt ?? 32
  const pWage = Math.max(0, Number(promisedWage) || 0)
  const cWage = Math.max(0, Number(contractWage) || 0)
  const fee = Math.max(0, Number(brokerFeeBDT) || 0)
  const monthlyLossFX = Math.max(0, pWage - cWage)
  const monthlyLossBDT = Math.round(monthlyLossFX * rate)
  const twoYearLossBDT = monthlyLossBDT * 24
  const excessFeeBDT = Math.max(0, fee - govCeilingBDT)
  const deficitPct = pWage > 0 ? Math.round((monthlyLossFX / pWage) * 100) : 0

  const remitRate = liveRates[remitCur] ?? CURRENCY_RATE[remitCur]?.bdt ?? 32
  const remitAmount = Math.max(0, Number(remitFx) || 0)
  const baseBdt = Math.round(remitAmount * remitRate)
  const govtBonusBdt = Math.round(baseBdt * 0.025)
  const totalLegalBdt = baseBdt + govtBonusBdt

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div>
          <span className="inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-xs font-bold text-brand">
            {bi('প্রবাসী আইন ও জরুরি সহায়তা', 'Migrant Laws & Help')}
          </span>
          <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
            {lang === 'bn' ? 'বিদেশের আইন, আরবি কথা ও বেতন হিসাব' : 'Foreign Laws, Arabic Phrases & Pay Calculator'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink/70">
            {lang === 'bn'
              ? 'যেকোনো প্রশ্ন বাংলায় জিজ্ঞেস করুন, জরুরি আরবি কথা শুনুন এবং আপনার বেতন ও রেমিট্যান্সের সঠিক হিসাব দেখুন।'
              : 'Ask any question in plain language, play spoken Arabic cards, and calculate your rightful pay and remittance.'}
          </p>
        </div>

        {/* Consolidated 5 Primary Tabs */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-white p-1.5 sm:inline-grid sm:grid-cols-5">
          {[
            { id: 'ai', label: bi('প্রশ্ন করুন', 'Ask Question') },
            { id: 'interview', label: bi('ইন্টারভিউ অনুশীলন', 'Interview Practice') },
            { id: 'guide', label: bi('দেশের আইন', 'Country Laws') },
            { id: 'phrases', label: bi('আরবি কথা ও নম্বর', 'Arabic & Helplines') },
            { id: 'calc', label: bi('বেতন ও রেমিট্যান্স', 'Pay & Remit') },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[48px] rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                tab === item.id
                  ? 'bg-brand text-white shadow-xs'
                  : 'bg-transparent text-ink/75 hover:bg-[var(--color-surface-2)] hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab 0: Live AI Migrant Guardian Chat */}
        {tab === 'ai' && (
          <div className="mt-6 rounded-2xl border border-line bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
              <div>
                <h2 className="text-lg font-bold text-ink">{bi('২৪/৭ AI প্রবাসী অভিভাবক (বাংলা + ভয়েস)', '24/7 AI Migrant Guardian (Bangla & English)')}</h2>
                <p className="text-xs text-ink/60">{bi('গালফ শ্রম আইন ও BMET নিয়ম অনুযায়ী সরাসরি উত্তর পান - টাইপ করুন বা মুখে বলুন।', 'Get answers grounded in Gulf labor law & BMET rules - type or speak.')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-xl border border-line bg-[var(--color-surface-2)] px-2.5 py-1.5 text-xs">
                  <span className="font-latin font-bold text-ink/70">AI Model:</span>
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    aria-label="Select AI Model"
                    className="bg-transparent font-latin text-xs font-bold text-brand outline-none"
                  >
                    <option value="auto">Auto Mesh (Gemini → Groq → CF)</option>
                    <option value="gemini-2.5-flash">Google Gemini 2.5 Flash</option>
                    <option value="groq">Groq LPU (Qwen 3.8 / Llama 4)</option>
                    <option value="@cf/meta/llama-3.3-70b-instruct-fp8-fast">CF Llama 3.3 70B FP8</option>
                    <option value="@cf/deepseek-ai/deepseek-r1-distill-qwen-32b">CF DeepSeek-R1 Qwen 32B</option>
                    <option value="@cf/qwen/qwen2.5-coder-32b-instruct">CF Qwen 2.5 32B</option>
                    <option value="@cf/mistralai/mistral-small-3.1-24b-instruct">CF Mistral Small 3.1 24B</option>
                    <option value="@cf/google/gemma-4-26b-a4b-it">CF Gemma 4 26B IT</option>
                    <option value="@cf/openai/gpt-oss-20b">CF OpenAI GPT-OSS 20B</option>
                  </select>
                </label>
                <span className="font-latin rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
                  9 Chat · 13-Model Mesh
                </span>
              </div>
            </div>

            {/* Quick question chips */}
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { bn: 'কফিল পাসপোর্ট আটকে রাখলে কী করব?', en: 'What if my sponsor holds my passport?' },
                { bn: '৩ মাস বেতন না দিলে অভিযোগ করব কীভাবে?', en: 'How to complain for 3 months unpaid wages?' },
                { bn: 'প্রবাসী কল্যাণ ব্যাংক থেকে ঋণ পাওয়ার উপায় কী?', en: 'How to apply for a 9% Probashi Kalyan Bank loan?' },
                { bn: 'দালাল ৩.৫ লাখ টাকা চাইলে বৈধ কিনা?', en: 'Is a ৳350,000 broker fee legal under BMET?' },
              ].map((item) => {
                const sampleQ = bi(item.bn, item.en)
                return (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => sendChat(sampleQ)}
                  className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-semibold text-ink/80 transition hover:border-brand/40 hover:text-brand"
                >
                  {sampleQ}
                </button>
                )
              })}
            </div>

            {!user && (
              <div className="mt-4 rounded-xl border border-warn/30 bg-warn/5 p-3 text-xs font-medium text-warn">
                AI চ্যাট ব্যবহার করতে <Link to="/login" className="font-bold underline">লগইন করুন</Link> অথবা লগইন ছাড়াই <Link to="/demo" className="font-bold underline">৬০-সেকেন্ড ডেমো (/demo)</Link> দেখুন।
              </div>
            )}

            {/* Chat Messages */}
            <div className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto rounded-xl bg-[var(--color-surface-2)] p-4">
              {chatHistory.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink/55">যেকোনো প্রশ্ন লিখুন বা উপরের যেকোনো একটি প্রশ্ন ট্যাপ করুন…</p>
              ) : chatHistory.map((m, idx) => {
                const isLastStreaming = chatBusy && idx === chatHistory.length - 1 && m.role === 'assistant'
                const citations = m.role === 'assistant' && m.text ? extractLegalBadges(m.text) : []
                return (
                  <div key={idx} className={`rounded-xl p-3.5 text-sm ${m.role === 'user' ? 'ml-4 bg-brand text-white sm:ml-8' : 'mr-2 border border-line bg-white text-ink sm:mr-8'}`}>
                    <div className="whitespace-pre-wrap leading-relaxed">
                      {m.text || (isLastStreaming ? bi('AI স্ট্রিমিং সংযোগ হচ্ছে…', 'Connecting live AI stream…') : '')}
                      {isLastStreaming && <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-brand align-middle" />}
                    </div>
                    {citations.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {citations.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => { setTab('guide'); setGuideSection('laws') }}
                            className="rounded-full border border-brand/25 bg-brand/8 px-2.5 py-0.5 font-latin text-[10px] font-bold text-brand hover:bg-brand/15"
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                    {m.role === 'assistant' && !isLastStreaming && m.text && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-ink/55">
                        <span className="font-latin">Engine: {m.engine ?? 'ai'}</span>
                        <div className="flex items-center gap-3">
                          <Link to="/audit" className="font-bold text-safe hover:underline">
                            {bi('চুক্তি অডিট ও অভিযোগ খসড়া →', 'Audit Contract / Draft Petition →')}
                          </Link>
                          <button type="button" onClick={() => speakBangla(m.text, idx)} className="font-bold text-brand hover:underline">
                            {speakingIdx === idx ? `${bi('থামান', 'Stop')}` : `${bi('বাংলায় শুনুন', 'Listen')}`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {chatErr && <p className="mt-2 text-xs font-bold text-danger">{chatErr}</p>}
            {ttsNotice && <p className="mt-2 text-xs font-semibold text-warn">{ttsNotice}</p>}

            <form onSubmit={onChatSubmit} className="mt-4 flex flex-wrap gap-2">
              <input
                value={chatQ}
                onChange={(e) => setChatQ(e.target.value)}
                placeholder={bi('আপনার প্রশ্ন বাংলা বা ইংরেজিতে লিখুন…', 'Ask any question in English or Bangla…')}
                className="min-w-0 flex-1 rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand"
              />
              {supportsVoiceInput() && (
                <button
                  type="button"
                  onClick={() => {
                    if (listening) return
                    setListening(true)
                    startBanglaVoiceInput((txt) => setChatQ((prev) => (prev ? `${prev} ${txt}` : txt)), () => setListening(false))
                  }}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold ${listening ? 'bg-danger text-white animate-pulse' : 'border border-line bg-[var(--color-surface-2)] text-ink'}`}
                >
                  {listening ? bi('শুনছি…', 'Listening…') : bi('বলুন', 'Speak')}
                </button>
              )}
              <button
                type="submit"
                disabled={chatBusy || !chatQ.trim()}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {bi('জিজ্ঞাসা করুন', 'Ask AI')}
              </button>
            </form>
          </div>
        )}

        {/* Tab 1.5: AI Airport Immigration & Employer Mock Interview Coach */}
        {tab === 'interview' && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-brand/25 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand">
                    AI IMMIGRATION & EMPLOYER INTERVIEW COACH
                  </span>
                  <h2 className="mt-1.5 text-lg font-extrabold text-ink">
                    {bi('এয়ারপোর্ট ইমিগ্রেশন ও নিয়োগকর্তা মক ইন্টারভিউ', 'Airport Immigration & Employer Mock Interview')}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink/65">
                    {bi('বিদেশ যাত্রার আগে ইমিগ্রেশন অফিসার বা নিয়োগকর্তার সম্ভাব্য প্রশ্ন (ইংরেজি, আরবি ও বাংলা) প্র্যাকটিস করুন।', 'Practice realistic immigration & employer questions in English, Arabic, and Bangla with live AI scoring.')}
                  </p>
                </div>
                {ivResult && (
                  <div className={`rounded-xl px-4 py-2 text-center font-latin ${ivResult.readinessScore >= 75 ? 'bg-safe/10 text-safe' : 'bg-warn/10 text-warn'}`}>
                    <div className="text-xl font-extrabold">{ivResult.readinessScore}/100</div>
                    <div className="text-[10px] font-bold uppercase">{bi('প্রস্তুতি স্কোর', 'Readiness')}</div>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  value={ivCountry}
                  onChange={(e) => setIvCountry(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm font-medium outline-none focus:border-brand"
                >
                  <option value="Saudi Arabia">Saudi Arabia</option>
                  <option value="UAE">UAE</option>
                  <option value="Qatar">Qatar</option>
                  <option value="Malaysia">Malaysia</option>
                  <option value="Singapore">Singapore</option>
                  <option value="Europe / Global">Europe / Global</option>
                </select>
                <select
                  value={ivStage}
                  onChange={(e) => setIvStage(e.target.value as 'airport' | 'employer')}
                  className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm font-medium outline-none focus:border-brand"
                >
                  <option value="airport">{bi('এয়ারপোর্ট ইমিগ্রেশন', 'Airport Immigration')}</option>
                  <option value="employer">{bi('নিয়োগকর্তা / HR', 'Employer / HR')}</option>
                </select>
                <input
                  value={ivJob}
                  onChange={(e) => setIvJob(e.target.value)}
                  placeholder={bi('পদের নাম (যেমন: Electrician)', 'Job Title')}
                  className="min-h-[44px] rounded-xl border border-line px-3 text-sm outline-none focus:border-brand"
                />
                <input
                  value={ivSalary}
                  onChange={(e) => setIvSalary(e.target.value)}
                  placeholder={bi('চুক্তির বেতন (1800 SAR)', 'Contract Salary')}
                  className="min-h-[44px] rounded-xl border border-line px-3 font-latin text-sm outline-none focus:border-brand"
                />
              </div>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <input
                  value={ivAnswer}
                  onChange={(e) => setIvAnswer(e.target.value)}
                  placeholder={bi('আপনার অনুশীলন উত্তর লিখুন (ঐচ্ছিক - প্রথম প্রশ্নের জন্য খালি রাখুন)', 'Type your practice answer (optional - leave blank for first question)')}
                  className="min-h-[46px] flex-1 rounded-xl border border-line px-3.5 text-sm outline-none focus:border-brand"
                />
                <button
                  type="button"
                  disabled={ivBusy}
                  onClick={async () => {
                    if (!user) {
                      nav('/login?next=/laws')
                      return
                    }
                    setIvBusy(true)
                    setIvErr('')
                    try {
                      const res = await simulateInterview({
                        country: ivCountry,
                        jobTitle: ivJob,
                        promisedSalary: ivSalary,
                        workerAnswer: ivAnswer.trim() || undefined,
                        stage: ivStage,
                      })
                      setIvResult(res)
                    } catch {
                      setIvErr(bi('ইন্টারভিউ সিমুলেশন ব্যর্থ হয়েছে - আবার চেষ্টা করুন।', 'Interview simulation failed - please retry.'))
                    } finally {
                      setIvBusy(false)
                    }
                  }}
                  className="min-h-[46px] rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                >
                  {ivBusy ? bi('প্রশ্ন তৈরি হচ্ছে…', 'Generating…') : ivResult ? bi('উত্তর মূল্যায়ন ও পরের প্রশ্ন', 'Evaluate & Next Question') : bi('মক ইন্টারভিউ শুরু করুন', 'Start Mock Interview')}
                </button>
              </div>

              {ivErr && <div className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">{ivErr}</div>}

              {ivResult && (
                <div className="mt-5 space-y-3 rounded-2xl border border-line bg-[var(--color-surface-2)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-latin text-[11px] font-bold uppercase text-brand">
                      Officer Question · {ivResult.engine}
                    </span>
                    {'speechSynthesis' in window && (
                      <button
                        type="button"
                        onClick={() => speakText(ivResult.questionEn, { lang: 'en-US', rate: 0.9 })}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-bold text-ink hover:border-brand/40"
                      >
                        {bi('ইংরেজিতে শুনুন', 'Listen EN')}
                      </button>
                    )}
                  </div>
                  <div className="rounded-xl bg-white p-3.5 text-sm font-semibold text-ink">
                    <div className="font-latin text-brand">{ivResult.questionEn}</div>
                    {ivResult.questionAr && <div dir="rtl" className="mt-1.5 font-arabic text-base text-ink/90">{ivResult.questionAr}</div>}
                    <div className="mt-1.5 text-ink/85">{ivResult.questionBn}</div>
                  </div>
                  <div className="rounded-xl border border-safe/25 bg-safe/5 p-3.5 text-xs text-ink/90">
                    <div className="font-bold text-safe">{bi('আদর্শ উত্তর (বাংলায়):', 'Ideal Answer Guide:')}</div>
                    <div className="mt-1">{ivResult.idealAnswerBn}</div>
                  </div>
                  <div className="rounded-xl border border-brand/20 bg-white p-3.5 text-xs text-ink/85">
                    <div className="font-bold text-brand">{bi('কোচিং টিপস:', 'Coaching Tip:')}</div>
                    <div className="mt-1">{ivResult.coachingTipBn}</div>
                    {ivResult.warningFlagsBn.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-danger">
                        {ivResult.warningFlagsBn.map((w, i) => <li key={i}>{w}</li>)}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* AI Workplace Compliance Micro-Quiz */}
            <div className="rounded-2xl border border-safe/25 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin inline-flex rounded-full bg-safe/10 px-2.5 py-0.5 text-[10px] font-bold text-safe">
                    AI WORKPLACE LEGAL SAFETY QUIZ
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-ink">
                    {bi('গন্তব্য দেশের কর্মক্ষেত্র আইন কুইজ (AI Scenario)', 'AI Cultural & Workplace Legal Micro-Quiz')}
                  </h3>
                </div>
                <div className="flex gap-2">
                  <select value={quizCountry} onChange={(e) => setQuizCountry(e.target.value)} className="min-h-[38px] rounded-xl border border-line px-3 text-xs font-bold">
                    <option value="Saudi Arabia">Saudi Arabia</option>
                    <option value="UAE">UAE</option>
                    <option value="Qatar">Qatar</option>
                    <option value="Malaysia">Malaysia</option>
                    <option value="Singapore">Singapore</option>
                  </select>
                  <button
                    type="button"
                    disabled={quizBusy}
                    onClick={async () => {
                      setQuizBusy(true)
                      setQuizPick(null)
                      try {
                        setQuizData(await fetchWorkplaceQuiz(quizCountry, 'passport, salary & police'))
                      } finally {
                        setQuizBusy(false)
                      }
                    }}
                    className="min-h-[38px] rounded-xl bg-safe px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {quizBusy ? bi('লোড হচ্ছে…', 'Loading…') : bi('নতুন AI কুইজ', 'Generate AI Quiz')}
                  </button>
                </div>
              </div>
              {quizData && (
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="rounded-xl bg-[var(--color-surface-2)] p-3.5 font-bold text-ink">{quizData.scenarioBn}</div>
                  <div className="space-y-2">
                    {quizData.optionsBn.map((opt, idx) => {
                      const picked = quizPick === idx
                      const isRight = idx === quizData.correctIndex
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setQuizPick(idx)}
                          className={`block w-full rounded-xl border p-3 text-left font-semibold transition ${
                            quizPick === null
                              ? 'border-line bg-white hover:border-brand/40'
                              : isRight
                                ? 'border-safe bg-safe/10 text-safe'
                                : picked
                                  ? 'border-danger bg-danger/10 text-danger'
                                  : 'border-line bg-white opacity-60'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {quizPick !== null && (
                    <div className="rounded-xl border border-brand/25 bg-brand/5 p-3 text-ink">
                      <strong>{bi('ব্যাখ্যা:', 'Explanation:')}</strong> {quizData.explanationBn} <span className="font-latin text-[10px] text-ink/55">({quizData.engine})</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* AI Trade Skill, Workplace Safety & Arabic Pronunciation Certification Academy */}
            <div className="mt-6 rounded-2xl border border-safe/30 bg-white p-5">
              <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-safe">
                AI TRADE SKILL &amp; SAFETY CERTIFICATION ACADEMY
              </span>
              <h3 className="mt-1 text-base font-extrabold text-ink">
                {bi('পেশাগত দক্ষতা, সেফটি ও কাজের আরবি সার্টিফিকেশন টেস্ট', 'Trade Safety & Arabic Readiness Certification')}
              </h3>
              <p className="mt-1 text-xs text-ink/65">
                {bi('জিরো-ফি সরাসরি চাকরিতে অগ্রাধিকার পেতে আপনার ট্রেডের নিরাপত্তা ও বেতন অধিকার সম্পর্কিত উত্তর পরীক্ষা করুন।', 'Assess workplace safety and contract rights to qualify for priority Direct-Hire placements.')}
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <select value={acadTrade} onChange={(e) => setAcadTrade(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
                  <option value="AC Technician">AC Technician</option>
                  <option value="Driver">Driver</option>
                  <option value="Construction Safety">Construction Safety</option>
                </select>
                <select value={acadCountry} onChange={(e) => setAcadCountry(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
                  <option value="Saudi Arabia">Saudi Arabia</option>
                  <option value="UAE">UAE</option>
                  <option value="Qatar">Qatar</option>
                  <option value="Malaysia">Malaysia</option>
                </select>
                <button
                  type="button"
                  disabled={acadBusy || !acadAns.trim()}
                  onClick={async () => {
                    setAcadBusy(true)
                    try {
                      setAcadRes(await assessTradeAcademy({ trade: acadTrade, country: acadCountry, answerText: acadAns.trim() }))
                    } finally {
                      setAcadBusy(false)
                    }
                  }}
                  className="min-h-[42px] rounded-xl bg-safe px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                >
                  {acadBusy ? bi('মূল্যায়ন হচ্ছে...', 'Scoring...') : bi('দক্ষতা মূল্যায়ন করুন', 'Assess Trade Readiness')}
                </button>
              </div>
              <textarea
                rows={2}
                value={acadAns}
                onChange={(e) => setAcadAns(e.target.value)}
                placeholder={bi('উদাহরণ: কাজ শুরু করার আগে হেলমেট ও গ্লাভস পরব, পাসপোর্ট নিজের কাছে রাখব এবং ব্যাংকের মাধ্যমে WPS বেতন নেব।', 'e.g. I wear safety helmet and gloves, keep my own passport, and verify bank WPS salary.')}
                className="mt-2.5 w-full rounded-xl border border-line px-3.5 py-2 text-xs outline-none focus:border-safe"
              />
              {acadRes && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-safe/25 bg-safe/5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-extrabold">
                    <span className="text-safe">{acadRes.certifiedTier} · Score {acadRes.readinessScore}/100</span>
                    <span className="text-[10px] text-ink/55">{acadRes.engine}</span>
                  </div>
                  <p className="font-semibold text-ink">{bi(acadRes.feedbackBn, acadRes.feedbackEn)}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {acadRes.keyTermsAr.map((term) => (
                      <div key={term.ar} className="rounded-lg border border-line bg-white p-2.5">
                        <p dir="rtl" className="text-sm font-bold text-brand dark:text-blue-200">{term.ar}</p>
                        <p className="mt-1 font-semibold text-ink">{term.translitBn}</p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-ink/65">{term.meaningBn}</span>
                          <button type="button" onClick={() => speakArabic(term.ar)} className="rounded-md bg-brand px-2.5 py-1 text-[10px] font-bold text-white">
                            {bi('শুনুন', 'Play')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Countries, Gulf Labor Law Corpus & Qiwa/Huroob Defense */}
        {tab === 'guide' && (
          <div className="mt-6 space-y-5">
            {/* Segmented Sub-Navigation */}
            <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-2">
              {[
                { id: 'laws', label: bi('গালফ শ্রম আইন', 'Gulf Labor Laws') },
                { id: 'countries', label: bi('৬-দেশীয় ভিসা গাইড', '6-Country Visa Guide') },
                { id: 'qiwa', label: bi('Qiwa ও হুরুব গাইড', 'Qiwa & Huroob Guide') },
              ].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setGuideSection(sub.id as typeof guideSection)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    guideSection === sub.id
                      ? 'bg-[var(--color-surface-2)] text-brand ring-1 ring-brand/25'
                      : 'text-ink/70 hover:bg-[var(--color-surface-2)] hover:text-ink'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {guideSection === 'laws' && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(TOPIC_LABEL).map(([k, v]) => (
                      <button
                        key={k}
                        onClick={() => setTopic(k)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          topic === k ? 'bg-brand text-white' : 'bg-[var(--color-surface-2)] text-ink hover:text-brand'
                        }`}
                      >
                        {bi(v.bn, v.en)}
                      </button>
                    ))}
                  </div>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={bi('আইন বা ধারা খুঁজুন…', 'Search law or article…')}
                    className="rounded-lg border border-line bg-[var(--color-surface-2)]/50 px-3.5 py-2 text-sm outline-none focus:border-brand focus:bg-white sm:w-60"
                  />
                </div>

                <h2 className="text-lg font-bold text-ink">
                  {bi('যাচাইকৃত গালফ ও বাংলাদেশের শ্রম আইন ধারা', 'Verified Gulf & Bangladesh Labor Law Statutes')}
                </h2>
                <div className="grid gap-4">
                  {filteredLaws.length === 0 ? (
                    <div className="rounded-2xl border border-line bg-white p-8 text-center">
                      <p className="text-sm font-bold text-ink">{bi('এই ফিল্টারে কোনো আইন পাওয়া যায়নি', 'No matching labor law statutes found')}</p>
                      <button
                        type="button"
                        onClick={() => { setTopic('all'); setSearch('') }}
                        className="mt-3 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark"
                      >
                        {bi('সব ফিল্টার মুছুন', 'Reset Filters')}
                      </button>
                    </div>
                  ) : filteredLaws.map((art) => (
                    <article key={art.id} className="rounded-2xl border border-line bg-white p-6 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-latin rounded-md bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">
                            {art.jurisdiction}
                          </span>
                          <h3 className="font-bold text-ink">{art.lawName} - {art.article}</h3>
                        </div>
                        <span className={`rounded-full px-3 py-0.5 font-latin text-xs font-bold ${
                          art.violationSeverity === 'CRITICAL' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn'
                        }`}>
                          {art.violationSeverity}
                        </span>
                      </div>
                      <p className="mt-3 text-base font-medium leading-relaxed text-ink">{lang === 'en' ? art.legalTextEn : art.legalTextBn}</p>
                      <p className="mt-2 font-latin text-xs leading-relaxed text-ink/65">{lang === 'en' ? art.legalTextBn : art.legalTextEn}</p>
                      {art.legalTextAr && (
                        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-[var(--color-surface-2)] p-3">
                          <p dir="rtl" className="text-sm text-ink/85">{art.legalTextAr}</p>
                          <button
                            onClick={() => speakArabic(art.legalTextAr!)}
                            className="shrink-0 rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand hover:bg-brand/20"
                          >
                            আরবি
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
                <div className="rounded-2xl border border-brand/20 bg-brand/5 p-5">
                  <h3 className="text-sm font-bold text-brand">
                    {bi('ILO ১১টি জবরদস্তিমূলক শ্রম সূচক (আন্তর্জাতিক মানদণ্ড)', 'ILO Forced Labour Indicators (Global Standard)')}
                  </h3>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {ILO_FORCED_LABOR_INDICATORS.map((ind) => (
                      <div key={ind.id} className="rounded-xl border border-line bg-white p-3 text-xs">
                        <div className="font-bold text-ink">{bi(ind.titleBn, ind.titleEn)}</div>
                        <div className="mt-1 font-latin text-[11px] text-ink/60">{ind.signal}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {guideSection === 'countries' && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-ink">
                  {bi('গন্তব্য দেশভিত্তিক নিয়ম ও সরকারি পোর্টাল', 'Destination Country Guides & Official Portals')}
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {COUNTRY_GUIDES.map((g) => (
                    <article key={g.country} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-6 shadow-xs">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-lg font-bold text-brand">{g.country}</h3>
                        <a
                          href={g.portalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg bg-brand/10 px-2.5 py-1 font-latin text-xs font-bold text-brand hover:bg-brand/20"
                        >
                          {g.portalName}
                        </a>
                      </div>
                      <div className="mt-3 text-xs font-bold text-ink/60">{bi('প্রয়োজনীয় কাগজপত্র:', 'Required documents:')}</div>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {g.docs.map((d) => (
                          <li key={d} className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 text-xs font-medium text-ink/85">
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-4 rounded-xl border border-warn/25 bg-warn/5 p-3 text-xs leading-relaxed text-warn">
                      <strong>{bi('সতর্কতা:', 'Warning:')}</strong> {g.warning}
                    </div>
                  </article>
                ))}
                </div>
              </div>
            )}

            {guideSection === 'qiwa' && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-line bg-white p-6">
                  <span className="font-latin rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">QIWA & MUSANED DIGITAL CONTRACT</span>
                  <h2 className="mt-3 text-lg font-bold text-ink">সৌদি Qiwa কন্ট্রাক্ট Accept করার আগে ৫টি চেক</h2>
                  <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink/80">
                    {[
                      '১. আবশার/কিওয়া-তে বাংলা বা ইংরেজিতে লেখা পেশা ও বেতন আপনার মৌখিক কথার সাথে ১০০% মিলছে কিনা দেখুন।',
                      '২. কন্ট্রাক্টে Notice Period (সাধারণত ৩০-৬০ দিন) ও Probation Period (সর্বোচ্চ ৯০ দিন) পরীক্ষা করুন।',
                      '৩. অস্পষ্ট "Other duties as assigned" বা বেতন কর্তনের শর্ত থাকলে Accept না করে সরাসরি কফিল বা দূতাবাসকে জানান।',
                      '৪. একবার Qiwa-তে OTP দিয়ে Accept করলে সেটিই সৌদি শ্রম আদালতে চূড়ান্ত চুক্তি হিসেবে গণ্য হয়।',
                      '৫. Accept করার পরপরই Qiwa PDF কপি ডাউনলোড করে আপনার প্রবাসীশিল্ড ভল্টে (/vault) সংরক্ষণ করুন।',
                    ].map((item) => (
                      <li key={item} className="rounded-xl bg-[var(--color-surface-2)] p-3 font-medium">{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-danger/25 bg-white p-6">
                  <span className="font-latin rounded-full bg-danger/10 px-3 py-1 text-xs font-bold text-danger">HUROOB (ABSCONDING) DEFENSE</span>
                  <h2 className="mt-3 text-lg font-bold text-ink">মিথ্যা “হুরুব” (পলাতক মামলা) লাগলে করণীয়</h2>
                  <p className="mt-1 text-xs text-ink/65">বেতন না দেওয়ার জন্য বা জিম্মি করতে কফিল মিথ্যা হুরুব দিলে আতঙ্কিত হবেন না:</p>
                  <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink/80">
                    {[
                      '১. হুরুব লাগার ১৫ দিনের মধ্যে Qiwa / Absher-এ “Objection / কৈফিয়ত” আবেদন করার সুযোগ থাকে (প্রথম ৬০ দিনের মধ্যে প্রমাণসহ)।',
                      '২. প্রমাণ হিসেবে অবশ্যই বেতন না পাওয়ার রেকর্ড (/vault বেতন খাতা), হোয়াটসঅ্যাপ চ্যাট, ও কর্মস্থলের ছবি/লোকেশন জমা দিন।',
                      '৩. বেতন বকেয়া বা পাসপোর্ট আটকের প্রমাণ থাকলে সৌদি লেবার কোর্ট (MHRSD - 19911) হুরুব বাতিল করে ট্রান্সফারের অনুমতি দেয়।',
                      '৪. জরুরি অবস্থায় প্রবাসীশিল্ড থেকে GPS লোকেশনসহ SOS পাঠান এবং দূতাবাসের শ্রম উইং-এ যোগাযোগ করুন।',
                    ].map((item) => (
                      <li key={item} className="rounded-xl border border-danger/15 bg-danger/5 p-3 font-medium">{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Semantic Vector Search (BAAI BGE-M3) + GAMCA Medical Checklist */}
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-brand/20 bg-white p-5">
                <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                  BGE-M3 VECTOR SEMANTIC LAW SEARCH
                </span>
                <h3 className="mt-1.5 text-base font-extrabold text-ink">
                  {bi('অর্থ-ভিত্তিক (AI Semantic) শ্রম আইন অনুসন্ধান', 'Semantic AI Labor Law Retrieval')}
                </h3>
                <p className="mt-0.5 text-xs text-ink/65">
                  {bi('নিজের ভাষায় সমস্যা লিখুন - @cf/baai/bge-m3 ভেক্টর সার্চ সঠিক ধারা খুঁজে দেবে।', 'Describe any issue naturally - @cf/baai/bge-m3 vector search retrieves the closest statute.')}
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!semQuery.trim() || semBusy) return
                    setSemBusy(true)
                    try {
                      const out = await semanticLawSearch(semQuery.trim())
                      setSemMatches(out.matches)
                      setSemEngine(out.engine)
                    } finally {
                      setSemBusy(false)
                    }
                  }}
                  className="mt-3 flex gap-2"
                >
                  <input
                    value={semQuery}
                    onChange={(e) => setSemQuery(e.target.value)}
                    placeholder={bi('যেমন: কফিল পাসপোর্ট নিলে বা ওভারটাইম না দিলে...', 'e.g. passport withheld or unpaid overtime...')}
                    className="min-h-[42px] flex-1 rounded-xl border border-line px-3 text-xs outline-none focus:border-brand"
                  />
                  <button
                    type="submit"
                    disabled={semBusy || !semQuery.trim()}
                    className="min-h-[42px] rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {semBusy ? '…' : bi('খুঁজুন', 'Search')}
                  </button>
                </form>
                {semMatches.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <div className="font-latin text-[10px] font-bold text-safe">Engine: {semEngine}</div>
                    {semMatches.map((m) => (
                      <div key={m.id} className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3 text-xs">
                        <div className="flex items-center justify-between font-latin font-bold text-brand">
                          <span>{m.citation}</span>
                          <span className="text-[10px] text-safe">Match {(m.score * 100).toFixed(0)}%</span>
                        </div>
                        <div className="mt-0.5 font-semibold text-ink">{m.titleBn}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-safe/25 bg-white p-5">
                <span className="font-latin inline-flex rounded-full bg-safe/10 px-2.5 py-0.5 text-[10px] font-bold text-safe">
                  WAFID / GAMCA MEDICAL GUARD
                </span>
                <h3 className="mt-1.5 text-base font-extrabold text-ink">
                  {bi('গামকা / ওয়াফিড (Wafid) প্রি-মেডিকেল প্রস্তুতি', 'Wafid / GAMCA Pre-Departure Medical Guide')}
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-ink/80">
                  {[
                    bi('টাকা দেওয়ার আগে প্রাথমিক রক্ত ও বুক এক্স-রে (TB/Hepatitis B/C) স্ক্রিনিং করান - গামকা "Unfit" হলে পুরো ভিসা বাতিল হয়।', 'Run preliminary CBC, Hepatitis B/C, and chest X-ray before paying any agency fee - GAMCA UNFIT cancels the visa.'),
                    bi('রক্তচাপ ও ডায়াবেটিস পরীক্ষা (সকালে খালি পেটে যাওয়া নিরাপদ; পরীক্ষার ২ দিন আগে ভারী তৈলাক্ত খাবার এড়িয়ে চলুন)।', 'Fast 8 hours before Wafid blood test and control blood pressure/sugar to avoid temporary hold.'),
                    bi('ড্রাইভার/ইলেকট্রিশিয়ান পদের জন্য কালার ভিশন টেস্ট (Ishihara) আগেই চেক করুন।', 'Check Ishihara color-vision beforehand for Driver and Electrician trades.'),
                  ].map((tip) => (
                    <li key={tip} className="rounded-xl border border-line bg-[var(--color-surface-2)]/50 p-2.5">{tip}</li>
                  ))}
                </ul>

                {/* AI Pre-Medical Advisor */}
                <div className="mt-4 border-t border-line pt-3">
                  <div className="font-latin text-[10px] font-bold uppercase text-safe">AI PRE-MEDICAL CLEARANCE ADVISOR</div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select value={medCountry} onChange={(e) => setMedCountry(e.target.value)} className="rounded-xl border border-line px-2 py-2 text-[11px] font-bold">
                      <option value="Saudi Arabia">Saudi Arabia</option>
                      <option value="UAE">UAE</option>
                      <option value="Malaysia">Malaysia</option>
                      <option value="Singapore">Singapore</option>
                    </select>
                    <input value={medTrade} onChange={(e) => setMedTrade(e.target.value)} placeholder="Trade (Driver)" className="rounded-xl border border-line px-2.5 py-2 text-[11px]" />
                    <input value={medCond} onChange={(e) => setMedCond(e.target.value)} placeholder="Condition (None)" className="rounded-xl border border-line px-2.5 py-2 text-[11px]" />
                  </div>
                  <button
                    type="button"
                    disabled={medBusy}
                    onClick={async () => {
                      setMedBusy(true)
                      try {
                        setMedResult(await checkMedicalPrep(medCountry, medTrade, medCond))
                      } finally {
                        setMedBusy(false)
                      }
                    }}
                    className="mt-2 min-h-[38px] w-full rounded-xl bg-safe text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {medBusy ? bi('বিশ্লেষণ হচ্ছে…', 'Analyzing…') : bi('AI মেডিকেল ফিটনেস চেক', 'Run AI Medical Prep')}
                  </button>
                  {medResult && (
                    <div className="mt-2.5 rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3 text-xs">
                      <div className="font-latin font-bold text-brand">Risk: {medResult.clearanceRisk} ({medResult.engine})</div>
                      <p className="mt-1 text-ink/85">{medResult.summaryBn}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {/* Global 10-Corridor Destination Labor Law & Minimum Wage Explorer */}
            {globalCorridors.length > 0 && (
              <div className="rounded-2xl border border-brand/25 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                      GLOBAL {globalCorridors.length}-CORRIDOR WORKFORCE PROTECTIONS · 150M+ MIGRANTS
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-ink">
                      {bi(`বিশ্বব্যাপী ${globalCorridors.length}টি অভিবাসন করিডোরের ন্যূনতম বেতন ও শ্রম আইন`, `Global Destination & Origin Corridors (${globalCorridors.length} Active)`)}
                    </h3>
                  </div>
                  <select
                    value={corridorRegion}
                    onChange={(e) => setCorridorRegion(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-line px-3 font-latin text-xs font-bold"
                  >
                    <option value="ALL">All Regions ({globalCorridors.length} Corridors)</option>
                    <option value="GCC">GCC (Middle East)</option>
                    <option value="ASEAN">ASEAN (Malaysia / SG)</option>
                    <option value="Europe">Europe (UK / EU)</option>
                    <option value="East Asia">East Asia (Japan / Korea)</option>
                    <option value="Americas">Americas (Canada / USA)</option>
                    <option value="South Asia Hub">South Asia Hub (IN/NP/PK)</option>
                    <option value="Africa & MENA">Africa &amp; MENA Corridors</option>
                  </select>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {globalCorridors
                    .filter((c) => corridorRegion === 'ALL' || c.region === corridorRegion)
                    .map((c) => (
                      <div key={c.country} className="rounded-xl border border-line bg-[var(--color-surface-2)]/50 p-3.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-ink">{c.country}</span>
                          <span className="font-latin rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand">{c.region}</span>
                        </div>
                        <div className="mt-1.5 font-latin font-bold text-safe">Min Wage: {c.minWage}</div>
                        <div className="font-latin text-[11px] text-ink/70">Fee Cap: {c.maxFee}</div>
                        <div className="mt-1 text-[11px] text-ink/80">{c.keyRight}</div>
                        <div className="mt-1 font-latin text-[10px] font-semibold text-brand">Portal: {c.portal}</div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Arabic Emergency Flashcards + Embassy Hotlines */}
        {tab === 'phrases' && (
          <div className="mt-6 space-y-8">
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-ink">
                {bi('জরুরি আরবি ভয়েস কার্ড (পুলিশ, হাসপাতাল ও শ্রম অফিস)', 'Emergency Arabic Voice Flashcards')}
              </h2>
              <div className="rounded-2xl border border-brand/20 bg-brand/5 p-4 text-xs text-ink/80">
                <span className="font-bold text-brand">{bi('ব্যবহারবিধি:', 'How to use:')}</span>{' '}
                {bi(
                  'পুলিশ, হাসপাতাল বা শ্রম অফিসে কথা বলতে না পারলে নিচের যেকোনো কার্ডে “আরবি বাজান” চাপুন অথবা “বড় স্ক্রিনে দেখান” চেপে ফোনটি সামনে ধরুন।',
                  'At police, hospitals, or labor offices, tap “Play Arabic” or “Show Fullscreen” to present clearly.',
                )}
              </div>
              {ttsNotice && (
                <div className="rounded-xl border border-warn/30 bg-warn/10 p-3 text-xs font-semibold text-warn">
                  {ttsNotice}
                </div>
              )}

              {/* Real-Time 2-Way Voice & Dialect Translator (Bangla <-> Gulf Arabic <-> Malay <-> English) */}
              <div className="rounded-2xl border border-brand/25 bg-white p-5">
                <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                  2-WAY LIVE VOICE BRIDGE · BANGLA / GULF ARABIC / MALAY
                </span>
                <h3 className="mt-1 text-base font-extrabold text-ink">
                  {bi('রিয়েল-টাইম ২-মুখী ভয়েস ট্রান্সলেটর (হাসপাতাল, পুলিশ ও কফিল)', 'Real-Time 2-Way Voice Translator (Bangla / Arabic / Malay)')}
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <select value={trFrom} onChange={(e) => setTrFrom(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
                    <option value="bn">বাংলা (Bangla)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="ne">नेपाली (Nepali)</option>
                    <option value="ur">اردو (Urdu)</option>
                    <option value="tl">Tagalog (Filipino)</option>
                    <option value="ar">العربية (Gulf Arabic)</option>
                    <option value="ms">Bahasa Melayu (Malay)</option>
                    <option value="en">English</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => { setTrFrom(trTo); setTrTo(trFrom) }}
                    className="min-h-[42px] rounded-xl border border-line bg-[var(--color-surface-2)] px-3 text-xs font-bold text-brand hover:border-brand/40"
                  >
                    ⇄ {bi('ভাষা অদলবদল', 'Swap')}
                  </button>
                  <select value={trTo} onChange={(e) => setTrTo(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
                    <option value="ar">العربية (Gulf Arabic)</option>
                    <option value="ms">Bahasa Melayu (Malay)</option>
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bangla)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="ne">नेपाली (Nepali)</option>
                    <option value="ur">اردو (Urdu)</option>
                    <option value="tl">Tagalog (Filipino)</option>
                  </select>
                  {supportsVoiceInput() && (
                    <button
                      type="button"
                      onClick={() => {
                        setTrListening(true)
                        startBanglaVoiceInput(
                          (transcript) => { setTrText(transcript); setTrListening(false) },
                          () => setTrListening(false),
                        )
                      }}
                      className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${trListening ? 'border-danger bg-danger text-white' : 'border-brand/30 bg-brand/5 text-brand'}`}
                    >
                      {trListening ? bi('শুনছি…', 'Listening…') : bi('মুখে বলুন', 'Speak')}
                    </button>
                  )}
                </div>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    value={trText}
                    onChange={(e) => setTrText(e.target.value)}
                    placeholder={bi('বাংলা বা আরবিতে লিখুন - যেমন: আমার ডাক্তার দেখানো দরকার, আমার বুকে ব্যথা...', 'Type or speak e.g. I need a doctor / My salary has not been paid for 2 months...')}
                    className="min-h-[44px] flex-1 rounded-xl border border-line px-3.5 text-xs outline-none focus:border-brand"
                  />
                  <button
                    type="button"
                    disabled={trBusy || !trText.trim()}
                    onClick={async () => {
                      setTrBusy(true)
                      try {
                        const out = await translateDialect(trText.trim(), trFrom, trTo)
                        setTrResult(out)
                        speakText(out.translated, { lang: out.ttsLang, rate: 0.9 })
                      } finally {
                        setTrBusy(false)
                      }
                    }}
                    className="min-h-[44px] rounded-xl bg-brand px-5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {trBusy ? bi('অনুবাদ হচ্ছে…', 'Translating…') : bi('অনুবাদ ও বাজান', 'Translate & Speak')}
                  </button>
                </div>
                {trResult && (
                  <div className="mt-3 rounded-xl border border-safe/30 bg-safe/5 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-latin text-[10px] font-bold uppercase text-safe">Translated ({trResult.engine})</span>
                      <button
                        type="button"
                        onClick={() => speakText(trResult.translated, { lang: trResult.ttsLang, rate: 0.9 })}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-bold text-brand"
                      >
                        {bi('আবার বাজান', 'Replay')}
                      </button>
                    </div>
                    <p dir="auto" className="mt-1.5 text-base font-extrabold text-ink">{trResult.translated}</p>
                    {trResult.pronounceBn && <p className="mt-1 text-ink/80"><strong>{bi('বাংলা উচ্চারণ:', 'Pronunciation:')}</strong> {trResult.pronounceBn}</p>}
                  </div>
                )}
              </div>

              {/* Airport Customs & Prohibited Medicine Guard */}
              <div className="rounded-2xl border border-danger/25 bg-white p-5">
                <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-danger">
                  AIRPORT CUSTOMS &amp; MEDICINE SAFETY GUARD
                </span>
                <h3 className="mt-1 text-base font-extrabold text-ink">
                  {bi('এয়ারপোর্ট কাস্টমস ও নিষিদ্ধ ওষুধ/পণ্য সতর্কতা', 'Airport Customs & Prohibited Items Trap Guard')}
                </h3>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { title: bi('অন্যের ব্যাগ/প্যাকেট বহন নিষেধ', 'Never Carry Unknown Parcels'), desc: bi('বিমানবন্দরে পরিচিত বা অপরিচিত কারও দেওয়া খাবার/ওষুধ/প্যাকেট বহন করবেন না - মাদক আইনে মৃত্যুদণ্ড হতে পারে।', 'Never carry sealed bags or medicine packets for anyone at the airport - strict liability drug laws apply.') },
                    { title: bi('ডাক্তারি প্রেসক্রিপশন ছাড়া ওষুধ নয়', 'Restricted Painkillers & Sedatives'), desc: bi('Tramadol, Diazepam বা ঘুমের/ব্যথার ওষুধ গালফে নিষিদ্ধ; প্রয়োজনীয় ওষুধের জন্য মূল ইংরেজি প্রেসক্রিপশন ও রসিদ রাখুন।', 'Controlled painkillers/sedatives require an attested English doctor prescription in GCC airports.') },
                    { title: bi('পান/সুপারি/তামাক ও জর্দা সীমা', 'Betel Leaf, Zarda & Tobacco Bans'), desc: bi('সিঙ্গাপুর ও গালফে তামাক/জর্দা/পান-সুপারি নিষিদ্ধ বা চড়া জরিমানা।', 'Smokeless tobacco, Zarda, and betel leaf face heavy fines or detention in GCC & Singapore.') },
                  ].map((item) => (
                    <div key={item.title} className="rounded-xl border border-line bg-danger/5 p-3 text-xs">
                      <div className="font-bold text-danger">{item.title}</div>
                      <p className="mt-1 text-ink/80">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {PHRASE_CARDS.map((card) => (
                  <div key={card.id} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs">
                    <div>
                      <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-[11px] font-bold text-danger">{card.cat}</span>
                      <h3 className="mt-2.5 text-base font-bold text-ink">{card.bn}</h3>
                      <p dir="rtl" className="mt-3 rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-lg font-bold text-brand">
                        {card.ar}
                      </p>
                      <p className="mt-2 text-xs text-ink/70"><strong>উচ্চারণ:</strong> {card.pronounceBn}</p>
                      <p className="mt-1 font-latin text-xs text-ink/55">{card.en}</p>
                    </div>
                    <div className="mt-4 flex gap-2 border-t border-line pt-3">
                      <button
                        onClick={() => speakArabic(card.ar, card.id)}
                        className="flex-1 rounded-xl bg-brand py-2 text-xs font-bold text-white hover:bg-brand-dark"
                      >
                        {playingCardId === card.id ? bi('বাজছে…', 'Playing…') : bi('আরবি বাজান', 'Play Arabic')}
                      </button>
                      <button
                        onClick={() => setBigCard(card)}
                        className="rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink hover:border-brand/40"
                      >
                        {bi('বড় স্ক্রিনে দেখান', 'Show Fullscreen')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Toll-Free Feature-Phone IVR AI Hotline Simulator */}
            <div className="rounded-2xl border border-brand/25 bg-white p-5">
              <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                TOLL-FREE FEATURE-PHONE IVR AI HOTLINE
              </span>
              <h2 className="mt-1 text-lg font-extrabold text-ink">
                {bi('বাটন ফোন ও কণ্ঠভিত্তিক টোল-ফ্রি AI হটলাইন (ইন্টারনেট ছাড়াই)', 'Feature-Phone IVR AI Hotline Simulator (DTMF + Bangla Voice)')}
              </h2>
              <p className="mt-1 text-xs text-ink/65">
                {bi('যাদের স্মার্টফোন বা পড়ার সুযোগ নেই তারা কল করে বাটন চেপেই বাংলায় অডিও গাইড ও এজেন্সি যাচাই তথ্য পাবেন।', 'Supports workers using basic feature phones with numeric DTMF menus and spoken Bengali replies.')}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={ivrRl}
                  onChange={(e) => setIvrRl(e.target.value)}
                  placeholder="RL-1428"
                  className="min-h-[40px] w-32 rounded-xl border border-line px-3 font-latin text-xs font-bold"
                />
                {[
                  { digit: '0', label: bi('০ · মেইন মেনু', '0 · Main Menu') },
                  { digit: '1', label: bi('১ · জরুরি SOS', '1 · Emergency SOS') },
                  { digit: '2', label: bi('২ · এজেন্সি যাচাই', '2 · Check Agency RL') },
                  { digit: '3', label: bi('৩ · সরকারি ফি ও বেতন', '3 · Fee & Wage Law') },
                ].map((btn) => (
                  <button
                    key={btn.digit}
                    type="button"
                    disabled={ivrBusy}
                    onClick={async () => {
                      setIvrBusy(true)
                      try {
                        const res = await simulateIvrHotline({ digit: btn.digit, rlNumber: ivrRl })
                        setIvrRes(res)
                        speakBangla(res.spokenPromptBn)
                      } finally {
                        setIvrBusy(false)
                      }
                    }}
                    className="min-h-[40px] rounded-xl border border-brand/30 bg-brand/5 px-3.5 text-xs font-bold text-brand hover:bg-brand/15 disabled:opacity-50"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              {ivrRes && (
                <div className="mt-3 rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-bold text-brand">
                    <span>ACTION: {ivrRes.actionCode} (DTMF: {ivrRes.dtmfSelected})</span>
                    <button type="button" onClick={() => speakBangla(ivrRes.spokenPromptBn)} className="rounded-lg bg-brand px-3 py-1 text-[11px] font-bold text-white">
                      {bi('আবার শুনুন', 'Replay Audio')}
                    </button>
                  </div>
                  <p className="mt-1.5 leading-relaxed font-semibold text-ink">{bi(ivrRes.spokenPromptBn, ivrRes.spokenPromptEn)}</p>
                </div>
              )}
            </div>

            {/* Embassy & Government Emergency Hotlines */}
            <div className="border-t border-line pt-6">
              <div className="mb-4">
                <span className="font-latin text-[11px] font-bold tracking-wider text-brand">24/7 EMERGENCY HOTLINES</span>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  {bi('জরুরি দূতাবাস ও প্রবাসী কল্যাণ হেল্পলাইন', 'Embassy & Expatriate Welfare Hotlines')}
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {HOTLINES.map((h) => (
                  <div key={h.number} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5">
                    <div>
                      <div className="text-sm font-bold text-ink">{bi(h.country, h.countryEn)}</div>
                      <div className="mt-1 text-xs text-ink/65">{bi(h.note, h.noteEn)}</div>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                      <span className="font-latin text-base font-extrabold text-brand">{h.number}</span>
                      <a
                        href={`tel:${h.number.replace(/\s+/g, '')}`}
                        className="rounded-lg bg-safe px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                      >
                        {bi('কল করুন', 'Call')}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Fee & Wage Deficit + 2.5% Remittance & Loans Combined */}
        {tab === 'calc' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
                <h2 className="text-lg font-bold text-ink">{bi('হিসাবের তথ্য দিন', 'Fee & Wage Deficit Inputs')}</h2>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">{bi('গন্তব্যের মুদ্রা', 'Destination Currency')}</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand"
                  >
                    {Object.entries(CURRENCY_RATE).map(([k, v]) => (
                      <option key={k} value={k}>{bi(v.label, v.labelEn)}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi(`দালালের প্রতিশ্রুত বেতন (${currency})`, `Promised Wage (${currency})`)}</label>
                    <input
                      type="number"
                      value={promisedWage}
                      onChange={(e) => setPromisedWage(e.target.value)}
                      className="w-full rounded-lg border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi(`চুক্তিপত্রে লেখা বেতন (${currency})`, `Written Wage (${currency})`)}</label>
                    <input
                      type="number"
                      value={contractWage}
                      onChange={(e) => setContractWage(e.target.value)}
                      className="w-full rounded-lg border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">{bi('দালাল বা এজেন্সি কত টাকা চাইছে? (BDT)', 'Fee demanded by broker/agency (BDT)')}</label>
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
                <h2 className="text-lg font-bold text-ink">{bi('সম্ভাব্য আর্থিক ক্ষতি বিশ্লেষণ', 'Financial Loss Analysis')}</h2>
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

            <div className="grid gap-6 border-t border-line pt-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
                <span className="font-latin rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">FINSPHERE AI · +2.5% CASH INCENTIVE</span>
                <h2 className="text-lg font-bold text-ink">বৈধ ব্যাংক/MFS রেমিট্যান্স ক্যালকুলেটর</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">মুদ্রা</label>
                    <select
                      value={remitCur}
                      onChange={(e) => setRemitCur(e.target.value)}
                      className="w-full rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
                    >
                      {Object.keys(CURRENCY_RATE).map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">পাঠানোর পরিমাণ ({remitCur})</label>
                    <input
                      type="number"
                      value={remitFx}
                      onChange={(e) => setRemitFx(e.target.value)}
                      className="w-full rounded-lg border border-line px-3 py-2.5 font-latin text-sm outline-none focus:border-brand"
                    />
                  </div>
                </div>
                <div className="space-y-2 rounded-xl border border-safe/30 bg-safe/5 p-4 text-sm">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-safe">
                    <span>Exchange Rate Source</span>
                    <span className="font-latin">{fxSource}</span>
                  </div>
                  <div className="flex justify-between"><span className="text-ink/70">মূল টাকা (রেট ৳{remitRate})</span><span className="font-latin font-bold">৳{baseBdt.toLocaleString('en-US')}</span></div>
                  <div className="flex justify-between text-safe"><span>সরকারি ২.৫% নগদ প্রণোদনা</span><span className="font-latin font-bold">+ ৳{govtBonusBdt.toLocaleString('en-US')}</span></div>
                  <div className="flex justify-between border-t border-safe/20 pt-2 text-base font-extrabold text-brand">
                    <span>পরিবার মোট পাবে</span>
                    <span className="font-latin">৳{totalLegalBdt.toLocaleString('en-US')}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs text-danger">
                  <strong>হুন্ডি সতর্কতা:</strong> অবৈধ হুন্ডিতে ২.৫% বোনাস পাওয়া যায় না, কোনো ব্যাংক রসিদ থাকে না এবং বাংলাদেশে প্রাপকের অ্যাকাউন্ট ফ্রিজ হওয়ার ঝুঁকি থাকে।
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-latin rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">WORLD BANK + PKB LENDING</span>
                  <select
                    value={macroCountry}
                    onChange={(e) => setMacroCountry(e.target.value)}
                    aria-label="World Bank Country Indicator"
                    className="rounded-lg border border-line px-2 py-1 font-latin text-xs font-bold"
                  >
                    <option value="BGD">Bangladesh (BGD)</option>
                    <option value="SAU">Saudi Arabia (SAU)</option>
                    <option value="ARE">UAE (ARE)</option>
                    <option value="QAT">Qatar (QAT)</option>
                    <option value="MYS">Malaysia (MYS)</option>
                    <option value="SGP">Singapore (SGP)</option>
                  </select>
                </div>
                {macroStats && (
                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-brand/20 bg-brand/5 p-3 font-latin text-xs">
                    <div>
                      <div className="text-[10px] text-ink/60">{macroStats.countryName} GDP/Capita ({macroStats.year ?? '-'})</div>
                      <div className="font-extrabold text-brand">
                        {macroStats.gdpPerCapitaUsd !== null ? `$${macroStats.gdpPerCapitaUsd.toLocaleString('en-US')}` : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-ink/60">Remittances (% GDP)</div>
                      <div className="font-extrabold text-safe">
                        {macroStats.remittancePctGdp !== null ? `${macroStats.remittancePctGdp}%` : 'N/A'}
                      </div>
                    </div>
                  </div>
                )}
                <h2 className="text-lg font-bold text-ink">দালাল ছাড়া কম সুদে সরকারি অভিবাসন ঋণ</h2>
                <p className="text-xs leading-relaxed text-ink/70">
                  চড়া সুদে জমি বন্ধক বা এনজিও ঋণ না নিয়ে প্রবাসী কল্যাণ ব্যাংকের শাখায় সরাসরি অভিবাসন ঋণের আবেদন করুন (৳১,০০,০০০–৩,০০,০০০ পর্যন্ত মাত্র ৯% সরল সুদে / বিশেষ ক্ষেত্রে ৪%):
                </p>
                <ul className="space-y-2.5 text-xs text-ink/85">
                  {[
                    '১. বৈধ ভিসা ও বিএমইটি (BMET) ডাটাবেজ রেজিস্ট্রেশন সম্পন্ন থাকা',
                    '২. ProbashiShield (/audit) দিয়ে চুক্তিপত্র যাচাই করে নেওয়া',
                    '৩. জাতীয় পরিচয়পত্র (NID), পাসপোর্ট ও ১ জন সচ্ছল জামিনদার',
                    '৪. বিমান টিকিট নিশ্চিত হলে সরাসরি ব্যাংকের মাধ্যমে সরকারি ফি জমা',
                  ].map((step) => (
                    <li key={step} className="rounded-xl bg-[var(--color-surface-2)] p-3 font-medium">{step}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* End-of-Service Gratuity (EOSB) & 1.5x Overtime Calculators */}
            {(() => {
              const wage = Math.max(0, Number(eosbSalary) || 0)
              const yrs = Math.max(0, Math.min(40, Number(eosbYears) || 0))
              const rawEosb = yrs <= 5 ? yrs * 0.5 * wage : 5 * 0.5 * wage + (yrs - 5) * wage
              const resignFactor = eosbReason === 'employer' ? 1 : yrs < 2 ? 0 : yrs < 5 ? 1 / 3 : yrs < 10 ? 2 / 3 : 1
              const finalEosb = Math.round(rawEosb * resignFactor)
              const basic = Math.max(0, Number(otBasic) || 0)
              const hrs = Math.max(0, Number(otHours) || 0)
              const hourlyBasic = basic / 240
              const otDue = Math.round(hourlyBasic * 1.5 * hrs)

              return (
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="rounded-2xl border border-line bg-white p-5">
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      KSA ART. 84/85 · EOSB GRATUITY CALCULATOR
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-ink">
                      {bi('চাকরি শেষে গ্র্যাচুইটি / খুরুজ পাওনা হিসাব (EOSB)', 'End-of-Service Benefit (EOSB) Gratuity Calculator')}
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <label className="block text-[11px] font-bold text-ink/70">
                        {bi('মোট বেতন', 'Total Salary')}
                        <input type="number" value={eosbSalary} onChange={(e) => setEosbSalary(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-2.5 py-2 font-latin text-xs" />
                      </label>
                      <label className="block text-[11px] font-bold text-ink/70">
                        {bi('কাজের বছর', 'Years')}
                        <input type="number" step="0.5" value={eosbYears} onChange={(e) => setEosbYears(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-2.5 py-2 font-latin text-xs" />
                      </label>
                      <label className="block text-[11px] font-bold text-ink/70">
                        {bi('কারণ', 'Reason')}
                        <select value={eosbReason} onChange={(e) => setEosbReason(e.target.value as 'employer' | 'resign')} className="mt-1 w-full rounded-xl border border-line px-2 py-2 text-xs">
                          <option value="employer">{bi('চুক্তি শেষ / কোম্পানি', 'Contract End')}</option>
                          <option value="resign">{bi('নিজে পদত্যাগ', 'Resignation')}</option>
                        </select>
                      </label>
                    </div>
                    <div className="mt-3 rounded-xl border border-safe/25 bg-safe/5 p-3 text-xs">
                      <span className="font-bold text-safe">{bi('আইনগত প্রাপ্য গ্র্যাচুইটি:', 'Statutory EOSB Due:')} </span>
                      <span className="font-latin text-base font-extrabold text-brand">{finalEosb.toLocaleString('en-US')} SAR/AED</span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-line bg-white p-5">
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-safe">
                      KSA ART. 107 · 1.5X OVERTIME AUDIT
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-ink">
                      {bi('১.৫x ওভারটাইম ও ছুটির ভাতা ক্যালকুলেটর', '1.5x Statutory Overtime Pay Calculator')}
                    </h3>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <label className="block text-[11px] font-bold text-ink/70">
                        {bi('মূল বেতন (Basic Wage)', 'Basic Monthly Salary')}
                        <input type="number" value={otBasic} onChange={(e) => setOtBasic(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-latin text-xs" />
                      </label>
                      <label className="block text-[11px] font-bold text-ink/70">
                        {bi('মাসিক ওভারটাইম ঘণ্টা', 'Monthly Overtime Hrs')}
                        <input type="number" value={otHours} onChange={(e) => setOtHours(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-latin text-xs" />
                      </label>
                    </div>
                    <div className="mt-3 rounded-xl border border-brand/20 bg-brand/5 p-3 text-xs">
                      <span className="font-bold text-brand">{bi('প্রাপ্য ওভারটাইম ভাতা:', 'Lawful 1.5x Overtime Pay:')} </span>
                      <span className="font-latin text-base font-extrabold text-brand">{otDue.toLocaleString('en-US')} SAR/AED</span>
                      <span className="ml-2 font-latin text-[10px] text-ink/65">({(hourlyBasic * 1.5).toFixed(2)}/hr)</span>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* Crowdsourced Verified City & Trade Salary Benchmark Index */}
            {salaryRows.length > 0 && (
              <div className="space-y-4">
                <InteractiveDualAreaChart
                  title={bi('শহরভিত্তিক গড় বাজার বেতন vs সর্বনিম্ন সীমা', 'Verified Median Salary vs Statutory Floor Across Cities')}
                  subtitle={bi('যেকোনো শহরের পয়েন্টে ক্লিক করে প্রকৃত বেতনের রেঞ্জ দেখুন', 'Hover or click any corridor point to inspect wage bands')}
                  primaryLabel="Median"
                  secondaryLabel="Floor"
                  primaryColor="#0E8F5B"
                  secondaryColor="#0B3D91"
                  points={salaryRows.map((s) => ({
                    label: `${s.city.slice(0, 3)}·${s.trade.split(' ')[0].slice(0, 4)}`,
                    primary: s.median,
                    secondary: s.min,
                    note: `${s.trade} · Top 25%: ${s.p75} ${s.currency}`,
                  }))}
                />
                <div className="rounded-2xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      VERIFIED CITY &amp; TRADE SALARY BENCHMARK INDEX (N=4,820)
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-ink">
                      {bi('শহর ও পেশাভিত্তিক প্রকৃত বাজার বেতন ইনডেক্স', 'Verified Market Salary Benchmark by City & Trade')}
                    </h3>
                  </div>
                  <select
                    value={salaryCityFilter}
                    onChange={(e) => setSalaryCityFilter(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-line px-3 font-latin text-xs font-bold"
                  >
                    <option value="ALL">All Corridors (6 Cities)</option>
                    {Array.from(new Set(salaryRows.map((s) => s.city))).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {salaryRows
                    .filter((s) => salaryCityFilter === 'ALL' || s.city === salaryCityFilter)
                    .map((s) => (
                      <div key={`${s.city}-${s.trade}`} className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3 text-xs">
                        <div className="font-latin text-[11px] font-bold text-brand">{s.city} · {s.country}</div>
                        <div className="mt-0.5 font-extrabold text-ink">{s.trade}</div>
                        <div className="mt-1.5 font-latin text-sm font-extrabold text-safe">
                          Median: {s.median} {s.currency}
                        </div>
                        <div className="font-latin text-[10px] text-ink/65">
                          Floor {s.min} – Top 25% {s.p75} {s.currency}
                        </div>
                        <div className="mt-1 text-[10px] text-ink/75">{s.perks}</div>
                      </div>
                    ))}
                </div>
              </div>
              </div>
            )}
          </div>
        )}

        {/* Fullscreen Arabic Flashcard Modal */}
        {bigCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-white p-6 text-center shadow-2xl sm:p-8">
              <div className="text-xs font-bold text-danger">{bigCard.cat}</div>
              <p dir="rtl" className="mt-4 text-3xl font-extrabold leading-relaxed text-brand dark:text-blue-200 sm:text-4xl">
                {bigCard.ar}
              </p>
              <p className="mt-5 text-base font-bold text-ink">{bigCard.bn}</p>
              <p className="mt-1 font-latin text-sm text-ink/60">{bigCard.en}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  onClick={() => speakArabic(bigCard.ar)}
                  className="min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white hover:bg-brand-dark"
                >
                  আবার শুনুন
                </button>
                <button
                  onClick={() => setBigCard(null)}
                  className="min-h-[48px] rounded-xl border border-line px-6 py-3 text-sm font-bold text-ink"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
