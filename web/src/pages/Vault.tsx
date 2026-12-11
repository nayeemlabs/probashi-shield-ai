import { useEffect, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveBarChart } from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import {
  collection, addDoc, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, serverTimestamp,
} from 'firebase/firestore'
import {
  checkEwaEligibility,
  issueWorkerVc,
  openProtectedFile,
  parseBrokerReceipt,
  predictWageRisk,
  triageSos,
  triggerParametricInsurance,
  uploadContract,
  type EwaEligibilityResult,
  type ParametricInsuranceResult,
  type ReceiptParseResult,
  type VerifiableCredentialResult,
  type WagePredictResult,
} from '../lib/api'
import { captureGeoLocation } from '../lib/geo'
import { parsePassportMrz } from '../lib/mrz'
import { usePageSeo } from '../lib/seo'

interface VaultDoc {
  id: string
  docType: string
  title: string
  fileKey: string
  expiryDate?: string
}

interface WageLog {
  id: string
  month: string
  currency: string
  expected: number
  received: number
  overtimeHrs: number
  status: 'paid' | 'partial' | 'unpaid'
  note?: string
}

interface SafetyCard {
  fullName: string
  passportNo: string
  bloodGroup: string
  country: string
  medicalNotes: string
  familyPhone: string
  embassyHotline: string
}

const DOC_TYPES = [
  'Passport (পাসপোর্ট)',
  'Visa / Enjaz (ভিসা)',
  'Employment Contract (চুক্তিপত্র)',
  'BMET Smart Card',
  'Iqama / Work Permit (আকামা)',
  'GAMCA Medical',
  'Police Clearance',
  'Air Ticket',
]

const CHECKLIST_STEPS = [
  { id: 'passport', bn: 'বৈধ পাসপোর্ট (ন্যূনতম ৬ মাস মেয়াদ)', en: 'Valid Passport (minimum 6 months validity)', tipBn: 'মূল পাসপোর্ট কখনো দালাল বা কফিলের স্থায়ী জিম্মায় দেবেন না।', tipEn: 'Never surrender your original passport permanently to a broker or Kafil.' },
  { id: 'medical', bn: 'GAMCA / অনুমোদিত মেডিকেল ফিটনেস', en: 'GAMCA / Approved Medical Fitness', tipBn: 'রিপোর্ট ও রসিদ ভল্টে সেভ করে রাখুন।', tipEn: 'Save your medical report and receipt inside the Vault.' },
  { id: 'police', bn: 'পুলিশ ক্লিয়ারেন্স সার্টিফিকেট', en: 'Police Clearance Certificate', tipBn: 'অনলাইন QR কোড যাচাই করে নিন।', tipEn: 'Verify the online QR code before submission.' },
  { id: 'audit', bn: 'ভিসা ও কন্ট্রাক্ট AI অডিট সম্পন্ন (/audit)', en: 'Visa & Contract AI Audit Complete (/audit)', tipBn: 'চুক্তিপত্রে বেতন ও পেশা মুখের কথার সাথে মিলিয়ে নিন।', tipEn: 'Cross-check written salary and job title against broker promises.' },
  { id: 'finger', bn: 'BMET ফিঙ্গারপ্রিন্ট ও ডাটাবেজ নিবন্ধন', en: 'BMET Fingerprint & Database Registration', tipBn: 'সরকারি ফি-এর বাইরে অতিরিক্ত টাকা দেবেন না।', tipEn: 'Do not pay illicit fees above the official BMET ceiling.' },
  { id: 'smartcard', bn: 'BMET স্মার্ট কার্ড (ইমিগ্রেশন ক্লিয়ারেন্স)', en: 'BMET Smart Card (Immigration Clearance)', tipBn: 'স্মার্ট কার্ড ছাড়া বিমানবন্দর ইমিগ্রেশন পার হওয়া যায় না।', tipEn: 'Airport emigration clearance requires a valid BMET Smart Card.' },
  { id: 'familylink', bn: 'পরিবার ট্র্যাকিং লিংক কোড শেয়ার (/family)', en: 'Share Family Tracking Link Code (/family)', tipBn: 'বিমানে ওঠার আগে দেশে পরিবারের সাথে লিংক কোড শেয়ার করুন।', tipEn: 'Share your tracking link code with your family before boarding.' },
]

function expiryBadge(expiryDate: string | undefined, bi: (bn: string, en: string) => string): { label: string; cls: string } | null {
  if (!expiryDate) return null
  const diffDays = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86_400_000)
  if (Number.isNaN(diffDays)) return null
  if (diffDays < 0) return { label: bi(`মেয়াদ শেষ (${Math.abs(diffDays)} দিন আগে)`, `Expired (${Math.abs(diffDays)}d ago)`), cls: 'bg-danger/10 text-danger' }
  if (diffDays <= 60) return { label: bi(`নবায়ন জরুরি (${diffDays} দিন বাকি)`, `Renew Soon (${diffDays}d left)`), cls: 'bg-warn/10 text-warn' }
  return { label: bi(`বৈধ (${diffDays} দিন বাকি)`, `Valid (${diffDays}d left)`), cls: 'bg-safe/10 text-safe' }
}

export default function Vault() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('ডকুমেন্ট ভল্ট, চেকলিস্ট, সেফটি কার্ড ও বেতন খাতা', 'Document Vault, Checklist, Safety Card & Wage Ledger'),
    bi('পাসপোর্ট/আকামা মেয়াদ অ্যালার্ট, সেফটি কার্ড, ৭-ধাপের প্রি-ডিপার্চার চেকলিস্ট এবং মাসিক বেতন খাতা।', 'Passport/Iqama expiry alerts, emergency medical card, 7-step departure checklist, and monthly wage ledger.'),
    '/vault',
    { noindex: true },
  )
  const { user } = useAuth()
  const [tab, setTab] = useState<'docs' | 'checklist' | 'wages' | 'card'>('docs')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // Vault Docs state
  const [docs, setDocs] = useState<VaultDoc[]>([])
  const [docType, setDocType] = useState(DOC_TYPES[0])
  const [docTitle, setDocTitle] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [docBusy, setDocBusy] = useState(false)
  const [receiptText, setReceiptText] = useState('')
  const [receiptBusy, setReceiptBusy] = useState(false)
  const [receiptResult, setReceiptResult] = useState<ReceiptParseResult | null>(null)

  // Checklist & Migration Debt Break-Even Planner state
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [loanBdt, setLoanBdt] = useState('350000')
  const [interestPct, setInterestPct] = useState('12')
  const [monthlyNetBdt, setMonthlyNetBdt] = useState('65000')
  const [passportExpiryCheck, setPassportExpiryCheck] = useState('')
  const [renderNowMs] = useState(() => Date.now())
  const [mrzInput, setMrzInput] = useState('')
  const [mrzMsg, setMrzMsg] = useState('')
  const [pkbAmount, setPkbAmount] = useState('250000')
  const [pkbHasBmet, setPkbHasBmet] = useState(true)
  const [pkbHasVisa, setPkbHasVisa] = useState(true)
  const [offlineSosNote, setOfflineSosNote] = useState('')
  const [queuedSosCount, setQueuedSosCount] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ps_offline_sos_q') || '[]').length } catch { return 0 }
  })
  const [syncNotice, setSyncNotice] = useState('')

  useEffect(() => {
    if (!user) return
    const flushQueue = async () => {
      if (!navigator.onLine) return
      try {
        const raw = JSON.parse(localStorage.getItem('ps_offline_sos_q') || '[]') as Array<{ note: string; ts: string }>
        if (!Array.isArray(raw) || raw.length === 0) return
        for (const item of raw) {
          await addDoc(collection(db, 'sosIncidents'), {
            ownerId: user.uid,
            status: 'active',
            severity: 85,
            location: `[Offline Synced @ ${item.ts}] ${item.note}`,
            createdAt: serverTimestamp(),
          })
        }
        localStorage.removeItem('ps_offline_sos_q')
        setQueuedSosCount(0)
        setSyncNotice('অফলাইনে জমে থাকা জরুরি SOS সফলভাবে এমব্যাসি সার্ভারে সিঙ্ক হয়েছে!')
      } catch { /* retry next online event */ }
    }
    void flushQueue()
    window.addEventListener('online', flushQueue)
    return () => window.removeEventListener('online', flushQueue)
  }, [user])

  // Wage Ledger state
  const [wages, setWages] = useState<WageLog[]>([])
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [currency, setCurrency] = useState('SAR')
  const [expected, setExpected] = useState('2500')
  const [received, setReceived] = useState('2500')
  const [overtimeHrs, setOvertimeHrs] = useState('0')
  const [wageStatus, setWageStatus] = useState<'paid' | 'partial' | 'unpaid'>('paid')
  const [wageNote, setWageNote] = useState('')
  const [wageBusy, setWageBusy] = useState(false)
  const [predictBusy, setPredictBusy] = useState(false)
  const [wagePrediction, setWagePrediction] = useState<WagePredictResult | null>(null)
  const [ewaDays, setEwaDays] = useState('20')
  const [ewaBusy, setEwaBusy] = useState(false)
  const [ewaResult, setEwaResult] = useState<EwaEligibilityResult | null>(null)
  const [insBusy, setInsBusy] = useState(false)
  const [insResult, setInsResult] = useState<ParametricInsuranceResult | null>(null)
  const [vcBusy, setVcBusy] = useState(false)
  const [vcDoc, setVcDoc] = useState<VerifiableCredentialResult | null>(() => {
    try { return JSON.parse(localStorage.getItem('ps_worker_vc_v1') || 'null') as VerifiableCredentialResult | null } catch { return null }
  })

  // Safety & Medical Card state
  const [card, setCard] = useState<SafetyCard>({
    fullName: '',
    passportNo: '',
    bloodGroup: 'O+',
    country: 'Saudi Arabia',
    medicalNotes: '',
    familyPhone: '',
    embassyHotline: '+966 11 419 5300 / BMET 16135',
  })
  const [cardQr, setCardQr] = useState('')
  const [cardBusy, setCardBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    getDocs(query(collection(db, 'vaultDocs'), where('ownerId', '==', user.uid)))
      .then((s) => setDocs(s.docs.map((d) => ({ id: d.id, ...d.data() } as VaultDoc))))
      .catch(() => {})
    getDoc(doc(db, 'users', user.uid))
      .then((s) => {
        const data = s.data() ?? {}
        setChecked((data.departureChecklist as Record<string, boolean>) ?? {})
        if (data.safetyCard) {
          setCard((prev) => ({ ...prev, ...(data.safetyCard as Partial<SafetyCard>) }))
        } else if (user.displayName) {
          setCard((prev) => ({ ...prev, fullName: prev.fullName || user.displayName || '' }))
        }
      })
      .catch(() => {})
    getDocs(query(collection(db, 'wageLogs'), where('ownerId', '==', user.uid)))
      .then((s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...d.data() } as WageLog))
        list.sort((a, b) => b.month.localeCompare(a.month))
        setWages(list)
      })
      .catch(() => {})
  }, [user])

  useEffect(() => {
    const payload = [
      'PROBASHISHIELD EMERGENCY ID',
      `Name: ${card.fullName || 'Migrant Worker'}`,
      `Passport: ${card.passportNo || 'N/A'}`,
      `Blood: ${card.bloodGroup}`,
      `Country: ${card.country}`,
      `Medical: ${card.medicalNotes || 'None'}`,
      `Family: ${card.familyPhone || 'N/A'}`,
      `Embassy: ${card.embassyHotline}`,
    ].join('\n')
    QRCode.toDataURL(payload, { width: 220, margin: 1, color: { dark: '#0B3D91', light: '#FFFFFF' } })
      .then(setCardQr)
      .catch(() => {})
  }, [card])

  async function saveVaultDoc(e: FormEvent) {
    e.preventDefault()
    if (!user || !docFile) return
    setDocBusy(true); setMsg(''); setErr('')
    try {
      const { key } = await uploadContract(docFile)
      const created = await addDoc(collection(db, 'vaultDocs'), {
        ownerId: user.uid,
        docType,
        title: docTitle.trim() || docType,
        fileKey: key,
        expiryDate: expiryDate || '',
        createdAt: serverTimestamp(),
      })
      setDocs((prev) => [{ id: created.id, docType, title: docTitle.trim() || docType, fileKey: key, expiryDate }, ...prev])
      setDocTitle(''); setExpiryDate(''); setDocFile(null)
      setMsg(bi('ডকুমেন্ট নিরাপদে ভল্টে সংরক্ষিত হয়েছে', 'Document securely saved to Vault'))
    } catch (e2) {
      setErr(`${bi('আপলোড ব্যর্থ', 'Upload failed')}: ${String((e2 as Error)?.message ?? e2)}`)
    } finally {
      setDocBusy(false)
    }
  }

  async function removeVaultDoc(id: string) {
    try {
      await deleteDoc(doc(db, 'vaultDocs', id))
      setDocs((prev) => prev.filter((d) => d.id !== id))
    } catch { setErr(bi('মুছে ফেলা যায়নি', 'Could not delete document')) }
  }

  async function toggleCheck(id: string) {
    if (!user) return
    const next = { ...checked, [id]: !checked[id] }
    setChecked(next)
    try {
      await setDoc(doc(db, 'users', user.uid), { departureChecklist: next, updatedAt: serverTimestamp() }, { merge: true })
    } catch { /* non-blocking */ }
  }

  async function addWage(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setWageBusy(true); setMsg(''); setErr('')
    const exp = Math.max(0, Number(expected) || 0)
    const rec = wageStatus === 'unpaid' ? 0 : Math.max(0, Number(received) || 0)
    const ot = Math.max(0, Number(overtimeHrs) || 0)
    try {
      const ref = await addDoc(collection(db, 'wageLogs'), {
        ownerId: user.uid, month, currency, expected: exp, received: rec, overtimeHrs: ot, status: wageStatus, note: wageNote.trim(), createdAt: serverTimestamp(),
      })
      const entry: WageLog = { id: ref.id, month, currency, expected: exp, received: rec, overtimeHrs: ot, status: wageStatus, note: wageNote.trim() }
      setWages((prev) => [entry, ...prev].sort((a, b) => b.month.localeCompare(a.month)))
      setWageNote('')
      setMsg(bi('বেতন রেকর্ড সেভ হয়েছে', 'Wage entry saved'))
    } catch {
      setErr(bi('বেতন রেকর্ড সেভ করা যায়নি', 'Failed to save wage log'))
    } finally {
      setWageBusy(false)
    }
  }

  async function removeWage(id: string) {
    try {
      await deleteDoc(doc(db, 'wageLogs', id))
      setWages((prev) => prev.filter((w) => w.id !== id))
      setMsg(bi('বেতন এন্ট্রি মুছে ফেলা হয়েছে', 'Wage entry deleted'))
    } catch {
      setErr(bi('মুছে ফেলা যায়নি', 'Could not delete wage entry'))
    }
  }

  async function sendWageDisputeSos() {
    if (!user) return
    setMsg(''); setErr('')
    const unpaidMonths = wages.filter((w) => w.status !== 'paid').map((w) => w.month).join(', ')
    const summary = `Unpaid/partial wage arrears for months: ${unpaidMonths}. Total deficit: ${totalArrears} ${currency}.`
    try {
      const [triaged, geo] = await Promise.all([
        triageSos(summary, 'Gulf Corridor').catch(() => ({
          severity: 82, urgencyBn: summary, actionPlanBn: 'দূতাবাস শ্রম উইং ও WPS অভিযোগ ডেস্কে যোগাযোগ করুন।',
        })),
        captureGeoLocation(3000),
      ])
      await addDoc(collection(db, 'sosIncidents'), {
        ownerId: user.uid,
        workerName: user.displayName ?? user.email ?? 'প্রবাসী',
        country: 'Gulf Corridor',
        location: geo ? `${triaged.urgencyBn} (GPS: ${geo.lat}, ${geo.lng})` : triaged.urgencyBn,
        mapsUrl: geo?.mapsUrl ?? null,
        familyIds: [],
        severity: triaged.severity,
        status: 'active',
        createdAt: serverTimestamp(),
      })
      setMsg(bi('বকেয়া বেতনের প্রমাণসহ দূতাবাস EOC-তে SOS পাঠানো হয়েছে', 'Unpaid wage evidence SOS sent to Embassy EOC'))
    } catch {
      setErr(bi('SOS পাঠানো যায়নি', 'Failed to send SOS'))
    }
  }

  async function saveSafetyCard(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setCardBusy(true); setMsg(''); setErr('')
    try {
      await setDoc(doc(db, 'users', user.uid), { safetyCard: card, updatedAt: serverTimestamp() }, { merge: true })
      setMsg(bi('জরুরি সেফটি কার্ড সংরক্ষিত হয়েছে', 'Emergency Safety Card saved'))
    } catch {
      setErr(bi('কার্ড সেভ করা যায়নি', 'Failed to save Safety Card'))
    } finally {
      setCardBusy(false)
    }
  }

  async function downloadSafetyCardPng() {
    const c = document.createElement('canvas')
    c.width = 860
    c.height = 500
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#072A68'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#059669'
    ctx.fillRect(0, 0, c.width, 86)

    ctx.fillStyle = '#FFFFFF'
    ctx.font = 'bold 28px sans-serif'
    ctx.fillText('PROBASHISHIELD AI - WORKER EMERGENCY ID', 32, 54)

    ctx.font = 'bold 30px sans-serif'
    ctx.fillText(card.fullName || 'Migrant Worker', 32, 150)

    ctx.font = '22px monospace'
    ctx.fillStyle = '#93C5FD'
    ctx.fillText(`Passport: ${card.passportNo || 'N/A'}   |   Blood Group: ${card.bloodGroup}`, 32, 198)
    ctx.fillText(`Country:  ${card.country || 'N/A'}`, 32, 238)

    ctx.fillStyle = '#F8FAFC'
    ctx.font = '20px sans-serif'
    ctx.fillText(`Medical / Allergy: ${card.medicalNotes || 'None declared'}`, 32, 294)
    ctx.fillText(`Family Emergency:  ${card.familyPhone || 'Not set'}`, 32, 338)
    ctx.fillStyle = '#FCA5A5'
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText(`Embassy / BMET:    ${card.embassyHotline}`, 32, 390)

    ctx.fillStyle = '#94A3B8'
    ctx.font = '16px sans-serif'
    ctx.fillText('Show this card to Hospital, Police, or Bangladesh Embassy in emergency.', 32, 456)

    if (cardQr) {
      const img = new Image()
      img.src = cardQr
      await new Promise((r) => { img.onload = r; img.onerror = r })
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(610, 128, 214, 214)
      ctx.drawImage(img, 618, 136, 198, 198)
    }

    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = 'probashishield-emergency-card.png'
    a.click()
  }

  const doneCount = CHECKLIST_STEPS.filter((s) => checked[s.id]).length
  const pct = Math.round((doneCount / CHECKLIST_STEPS.length) * 100)
  const totalExpected = wages.reduce((a, w) => a + w.expected, 0)
  const totalReceived = wages.reduce((a, w) => a + w.received, 0)
  const totalArrears = Math.max(0, totalExpected - totalReceived)
  const unpaidCount = wages.filter((w) => w.status !== 'paid').length

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-latin inline-block rounded-full border border-safe/20 bg-safe/10 px-3 py-1 text-[11px] font-bold tracking-wider text-safe">
              PROBASHISHIELD PRIVATE VAULT & WAGE LEDGER
            </span>
            <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
              {bi('ডকুমেন্ট ভল্ট, সেফটি কার্ড ও বেতন খাতা', 'Document Vault, Safety Card & Wage Ledger')}
            </h1>
            <p className="mt-1 text-sm text-ink/70">
              {bi('কাগজপত্র সুরক্ষিত রাখুন, মেয়াদ ট্র্যাক করুন, জরুরি মেডিকেল কার্ড সেভ করুন এবং মাসিক বেতনের প্রমাণ রাখুন।', 'Store documents privately in R2, track expiry alerts, save your emergency ID card, and log monthly wages.')}
            </p>
          </div>
          {(tab === 'wages' || tab === 'card') && (
            <button onClick={() => window.print()} className="no-print min-h-[48px] rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-brand/40">
              {bi('প্রিন্ট করুন', 'Print')}
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="no-print mt-6 flex flex-wrap gap-2">
          {[
            { id: 'docs', label: bi('ডকুমেন্ট ভল্ট ও মেয়াদ', 'Document Vault & Expiry') },
            { id: 'checklist', label: bi(`প্রি-ডিপার্চার চেকলিস্ট (${doneCount}/${CHECKLIST_STEPS.length})`, `Departure Checklist (${doneCount}/${CHECKLIST_STEPS.length})`) },
            { id: 'wages', label: bi('মাসিক বেতন খাতা', 'Wage Ledger') },
            { id: 'card', label: bi('জরুরি সেফটি কার্ড', 'Safety & Medical Card') },
          ].map((tItem) => (
            <button
              key={tItem.id}
              onClick={() => setTab(tItem.id as typeof tab)}
              className={`min-h-[48px] rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                tab === tItem.id ? 'bg-brand text-white shadow-xs' : 'border border-line bg-[var(--color-surface-2)] text-ink hover:border-brand/40'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        {msg && <div className="no-print mt-4 rounded-xl bg-safe/10 p-3 text-center text-sm font-bold text-safe">{msg}</div>}
        {err && <div className="no-print mt-4 rounded-xl bg-danger/10 p-3 text-center text-sm font-bold text-danger">{err}</div>}

        {/* Tab 1: Document Vault & Expiry Tracker */}
        {tab === 'docs' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form onSubmit={saveVaultDoc} className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-5">
              <h2 className="text-lg font-bold text-ink">{bi('নতুন ডকুমেন্ট যোগ করুন', 'Add New Document')}</h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">{bi('ডকুমেন্টের ধরন', 'Document Type')}</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand">
                  {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">{bi('শিরোনাম (ঐচ্ছিক)', 'Label (Optional)')}</label>
                <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder={bi('যেমন: আমার সৌদি ভিসা কপি', 'e.g. Saudi Work Visa Copy')} className="w-full rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">{bi('মেয়াদ শেষের তারিখ (ঐচ্ছিক - অ্যালার্টের জন্য)', 'Expiry Date (Optional - for alerts)')}</label>
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2.5 font-latin text-sm outline-none focus:border-brand" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">{bi('ফাইল (JPG, PNG বা PDF)', 'File (JPG, PNG or PDF)')}</label>
                <input type="file" required accept="image/*,application/pdf" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} className="block w-full text-xs text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:font-bold file:text-brand" />
              </div>
              <button disabled={docBusy || !docFile} className="min-h-[48px] w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                {docBusy ? bi('সংরক্ষণ হচ্ছে…', 'Saving…') : bi('ভল্টে সংরক্ষণ করুন', 'Save to Vault')}
              </button>

              {/* Handwritten Broker Receipt / MFS Screenshot AI Extractor */}
              <div className="border-t border-line pt-4">
                <span className="font-latin text-[10px] font-bold tracking-wider text-safe">AI RECEIPT &amp; MFS PARSER</span>
                <h3 className="mt-1 text-sm font-bold text-ink">{bi('দালালের রসিদ / bKash পেমেন্ট বিশ্লেষণ', 'Broker Receipt / bKash AI Check')}</h3>
                <textarea
                  rows={2}
                  value={receiptText}
                  onChange={(e) => setReceiptText(e.target.value)}
                  placeholder={bi('রসিদ বা bKash মেসেজ পেস্ট করুন (যেমন: Sent 280000 Tk to 017XXXXXXXX)…', 'Paste receipt text or bKash SMS (e.g. Paid Tk 280,000 to 017XXXXXXXX)…')}
                  className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand"
                />
                <button
                  type="button"
                  disabled={receiptBusy || !receiptText.trim()}
                  onClick={async () => {
                    setReceiptBusy(true); setErr('')
                    try {
                      setReceiptResult(await parseBrokerReceipt(receiptText.trim()))
                    } catch {
                      setErr(bi('রসিদ বিশ্লেষণ ব্যর্থ হয়েছে', 'Receipt parse failed'))
                    } finally {
                      setReceiptBusy(false)
                    }
                  }}
                  className="mt-2 min-h-[44px] w-full rounded-xl border border-safe/35 bg-safe/10 py-2 text-xs font-bold text-safe hover:bg-safe/15 disabled:opacity-50"
                >
                  {receiptBusy ? bi('বিশ্লেষণ চলছে…', 'Extracting…') : bi('রসিদ যাচাই করুন', 'Extract & Check Fee Cap')}
                </button>
                {receiptResult && (
                  <div className={`mt-3 rounded-xl border p-3 text-xs ${receiptResult.exceedsLegalCeiling ? 'border-danger/30 bg-danger/5' : 'border-safe/30 bg-safe/5'}`}>
                    <div className="font-bold text-ink">
                      ৳{receiptResult.amountBDT.toLocaleString('en-US')} · {receiptResult.paymentMethod}
                    </div>
                    <div className="font-latin text-[11px] text-ink/65">Account: {receiptResult.phoneOrAccount}</div>
                    <p className="mt-1 text-ink/85">{receiptResult.riskNoteBn}</p>
                  </div>
                )}
              </div>
            </form>

            <div className="space-y-3 lg:col-span-7">
              {docs.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white p-8 text-center">
                  <p className="font-bold text-ink">{bi('আপনার ভল্টে এখনো কোনো ডকুমেন্ট নেই', 'No documents in your vault yet')}</p>
                  <p className="mt-1 text-xs text-ink/60">{bi('পাসপোর্ট, ভিসা, আকামা বা BMET স্মার্ট কার্ডের কপি প্রাইভেট R2 ভল্টে রাখুন।', 'Store copies of your passport, visa, Iqama, or BMET Smart Card in private R2 storage.')}</p>
                </div>
              ) : docs.map((d) => {
                const badge = expiryBadge(d.expiryDate, bi)
                return (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-5">
                    <div>
                      <div className="text-xs font-bold text-brand">{d.docType}</div>
                      <div className="mt-0.5 text-base font-bold text-ink">{d.title}</div>
                      {badge && (
                        <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openProtectedFile(d.fileKey).catch(() => setErr(bi('ফাইল খুলতে ব্যর্থ', 'Failed to open file')))}
                        className="rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand hover:bg-brand/20"
                      >
                        {bi('দেখুন / ডাউনলোড', 'View / Download')}
                      </button>
                      <button
                        onClick={() => removeVaultDoc(d.id)}
                        className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-danger/10"
                      >
                        {bi('মুছুন', 'Delete')}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Pre-Departure Checklist */}
        {tab === 'checklist' && (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-ink">{bi('বিদেশ যাত্রার প্রস্তুতি স্কোর', 'Pre-Departure Readiness Score')}</span>
                <span className="font-latin text-brand">{doneCount} / {CHECKLIST_STEPS.length} ({pct}%)</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                <div className="h-full rounded-full bg-safe transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="space-y-3">
              {CHECKLIST_STEPS.map((s) => {
                const isDone = Boolean(checked[s.id])
                return (
                  <label
                    key={s.id}
                    className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition ${
                      isDone ? 'border-safe/40 bg-safe/5' : 'border-line bg-white hover:border-brand/30'
                    }`}
                  >
                    <input type="checkbox" checked={isDone} onChange={() => toggleCheck(s.id)} className="mt-1 h-4 w-4 accent-[#059669]" />
                    <div>
                      <div className={`text-sm font-bold ${isDone ? 'text-safe line-through' : 'text-ink'}`}>{bi(s.bn, s.en)}</div>
                      <div className="mt-0.5 text-xs text-ink/65">{bi(s.tipBn, s.tipEn)}</div>
                    </div>
                  </label>
                )
              })}
            </div>

            {/* Migration Debt & Break-Even Planner */}
            {(() => {
              const principal = Math.max(0, Number(loanBdt) || 0)
              const rate = Math.max(0, Math.min(200, Number(interestPct) || 0))
              const monthlyNet = Math.max(1, Number(monthlyNetBdt) || 1)
              const totalRepayable = Math.round(principal * (1 + rate / 100))
              const breakEvenMonths = totalRepayable > 0 ? +(totalRepayable / monthlyNet).toFixed(1) : 0
              const isDebtBondage = breakEvenMonths > 6
              return (
                <div className="mt-6 rounded-2xl border border-line bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand">
                        ILO DEBT BONDAGE GUARD
                      </span>
                      <h3 className="mt-1.5 text-base font-extrabold text-ink">
                        {bi('অভিবাসন ঋণ ও ব্রেক-ইভেন প্ল্যানার', 'Migration Debt & Break-Even Planner')}
                      </h3>
                      <p className="mt-0.5 text-xs text-ink/65">
                        {bi('দালাল/ব্যাংকের ঋণ এবং বিদেশের মাসিক সঞ্চয় দিয়ে হিসাব করুন কত মাসে আপনার খরচ উঠবে।', 'Calculate how many months of net salary are needed to repay your migration loan.')}
                      </p>
                    </div>
                    <div className={`rounded-xl px-3.5 py-2 text-center font-latin ${isDebtBondage ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'}`}>
                      <div className="text-lg font-extrabold">{breakEvenMonths} {bi('মাস', 'mo')}</div>
                      <div className="text-[10px] font-bold uppercase tracking-wider">
                        {isDebtBondage ? bi('ঋণ-দাসত্ব ঝুঁকি', 'Debt Bondage Risk') : bi('নিরাপদ ব্রেক-ইভেন', 'Safe Break-Even')}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="text-xs font-bold text-ink/75">{bi('মোট খরচ / ঋণ (টাকা)', 'Total Loan / Cost (BDT)')}</span>
                      <input
                        type="number"
                        min={0}
                        value={loanBdt}
                        onChange={(e) => setLoanBdt(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-ink/75">{bi('সুদ / বাড়তি ফি (%)', 'Interest / Extra Fee (%)')}</span>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={interestPct}
                        onChange={(e) => setInterestPct(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-ink/75">{bi('বিদেশে মাসিক সঞ্চয় (টাকা)', 'Monthly Net Savings (BDT)')}</span>
                      <input
                        type="number"
                        min={1}
                        value={monthlyNetBdt}
                        onChange={(e) => setMonthlyNetBdt(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand"
                      />
                    </label>
                  </div>

                  <div className={`mt-4 rounded-xl border px-4 py-3 text-xs ${isDebtBondage ? 'border-danger/30 bg-danger/5 text-danger' : 'border-safe/30 bg-safe/5 text-safe'}`}>
                    <strong>{bi('মোট পরিশোধযোগ্য:', 'Total Repayable:')} ৳{totalRepayable.toLocaleString('en-US')}</strong> ·{' '}
                    {isDebtBondage
                      ? bi(
                          'সতর্কতা! ৬ মাসের বেশি সময় ঋণ শোধে লাগলে তা ILO-এর মতে "Debt Bondage" (ঋণ-দাসত্ব) ঝুঁকি তৈরি করে। সরকারি BMET ফি যাচাই করে খরচ কমান।',
                          'Warning: Exceeding 6 months of net income to repay migration debt triggers ILO Debt Bondage risk. Negotiate fees down against BMET caps.',
                        )
                      : bi(
                          'আপনার অভিবাসন ব্যয় ৬ মাসের মধ্যে উঠে আসবে, আর্থিকভাবে তুলনামূলক নিরাপদ অনুপাত।',
                          'Break-even is within 6 months - financially safer migration debt ratio.',
                        )}
                  </div>
                </div>
              )
            })()}

            {/* Probashi Kalyan Bank (PKB) 9% Government Migration Loan Eligibility & Savings Builder */}
            {(() => {
              const amt = Math.max(10000, Number(pkbAmount) || 250000)
              const pkbTotal2Yr = Math.round(amt * (1 + 0.09 * 2))
              const mahajanTotal2Yr = Math.round(amt * (1 + 0.60 * 2))
              const savedBdt = Math.max(0, mahajanTotal2Yr - pkbTotal2Yr)
              const pkbMonthlyEmi = Math.round(pkbTotal2Yr / 24)
              const eligible = pkbHasBmet && pkbHasVisa
              return (
                <div className="mt-5 rounded-2xl border border-safe/30 bg-white p-6">
                  <span className="font-latin inline-flex rounded-full bg-safe/10 px-2.5 py-0.5 text-[10px] font-bold text-safe">
                    PROBASHI KALYAN BANK (PKB) · 9% GOVT LOAN BUILDER
                  </span>
                  <h3 className="mt-1.5 text-base font-extrabold text-ink">
                    {bi('প্রবাসী কল্যাণ ব্যাংক ৯% সরকারি ঋণ যোগ্যতা ও সাশ্রয় ক্যালকুলেটর', 'Probashi Kalyan Bank 9% Govt Migration Loan Eligibility & Dossier')}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-bold text-ink/75">
                      {bi('প্রয়োজনীয় ঋণ (টাকা)', 'Loan Needed (BDT)')}
                      <input type="number" value={pkbAmount} onChange={(e) => setPkbAmount(e.target.value)} className="mt-1 min-h-[42px] w-full rounded-xl border border-line px-3 font-latin text-sm" />
                    </label>
                    <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink">
                      <input type="checkbox" checked={pkbHasBmet} onChange={(e) => setPkbHasBmet(e.target.checked)} className="h-4 w-4 accent-[#0E8F5B]" />
                      {bi('BMET নিবন্ধন ও প্রশিক্ষণ আছে', 'BMET Registered')}
                    </label>
                    <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink">
                      <input type="checkbox" checked={pkbHasVisa} onChange={(e) => setPkbHasVisa(e.target.checked)} className="h-4 w-4 accent-[#0E8F5B]" />
                      {bi('বৈধ ভিসা ও চাকরির চুক্তিপত্র আছে', 'Valid Visa & Contract')}
                    </label>
                  </div>
                  <div className={`mt-3 rounded-xl border p-3.5 text-xs ${eligible ? 'border-safe/30 bg-safe/5 text-ink' : 'border-warn/30 bg-warn/5 text-warn'}`}>
                    <div className="font-bold text-safe">
                      {eligible ? bi('প্রাথমিক যোগ্য: মাসিক কিস্তি ~৳', 'Eligible: Est. 24-mo EMI ~৳') + pkbMonthlyEmi.toLocaleString('en-US') : bi('সরকারি ঋণের জন্য BMET নিবন্ধন ও বৈধ ভিসা প্রয়োজন।', 'BMET registration and valid visa required for PKB loan.')}
                    </div>
                    <p className="mt-1 text-ink/80">
                      {bi(
                        `মহাজনি চড়া সুদের তুলনায় প্রবাসী কল্যাণ ব্যাংকে আপনার সাশ্রয় হবে প্রায় ৳${savedBdt.toLocaleString('en-US')}! প্রয়োজনীয় কাগজ: পাসপোর্ট, ভিসা কপি, BMET কার্ড, এনআইডি ও ১ জন জামিনদারের ছবি।`,
                        `Saves ~৳${savedBdt.toLocaleString('en-US')} compared to informal high-interest broker loans. Dossier: Passport, Visa, BMET Smartcard, NID & 1 family guarantor.`,
                      )}
                    </p>
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {/* Tab 3: Monthly Wage Ledger */}
        {tab === 'wages' && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-xl font-extrabold text-brand sm:text-2xl">{totalExpected.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">{bi(`মোট প্রাপ্য (${currency})`, `Total Expected (${currency})`)}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-xl font-extrabold text-safe sm:text-2xl">{totalReceived.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">{bi(`মোট প্রাপ্ত (${currency})`, `Total Received (${currency})`)}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className={`font-latin text-xl font-extrabold sm:text-2xl ${totalArrears > 0 ? 'text-danger' : 'text-ink/50'}`}>{totalArrears.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">{bi(`মোট বকেয়া (${currency})`, `Total Arrears (${currency})`)}</div>
              </div>
            </div>

            {unpaidCount >= 2 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-5">
                <div>
                  <div className="font-bold text-danger">{bi(`গুরুতর সতর্কতা: ${unpaidCount}টি মাসে বেতন বকেয়া বা আংশিক!`, `Critical Alert: ${unpaidCount} months of unpaid/partial wages!`)}</div>
                  <p className="mt-1 text-xs text-ink/80">{bi('WPS শ্রম আইন অনুযায়ী আপনি দূতাবাস EOC-তে তাৎক্ষণিক অভিযোগ পাঠাতে পারেন।', 'Under WPS labor law, you can immediately escalate wage evidence to the Embassy EOC.')}</p>
                </div>
                <button onClick={sendWageDisputeSos} className="no-print rounded-xl bg-danger px-4 py-2.5 text-xs font-bold text-white hover:opacity-90">
                  {bi('বকেয়া বেতন SOS পাঠান', 'Send Wage Dispute SOS')}
                </button>
              </div>
            )}

            {wages.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand/5 p-4">
                  <div>
                    <div className="font-latin text-[10px] font-bold tracking-wider text-brand">PREDICTIVE AI GUARDIAN</div>
                    <div className="text-sm font-bold text-ink">{bi('বকেয়া বেতন ও মিথ্যা হুরুব ঝুঁকি পূর্বাভাস', 'AI Wage-Theft & Huroob Early-Warning Predictor')}</div>
                  </div>
                  <button
                    type="button"
                    disabled={predictBusy}
                    onClick={async () => {
                      setPredictBusy(true); setErr('')
                      try {
                        setWagePrediction(await predictWageRisk(currency, wages))
                      } catch {
                        setErr(bi('AI পূর্বাভাস পাওয়া যায়নি', 'AI prediction unavailable'))
                      } finally {
                        setPredictBusy(false)
                      }
                    }}
                    className="min-h-[48px] rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {predictBusy ? bi('বিশ্লেষণ চলছে…', 'Predicting…') : bi('AI ঝুঁকি পূর্বাভাস দেখুন', 'Run AI Risk Predictor')}
                  </button>
                </div>

                {wagePrediction && (
                  <div className={`rounded-2xl border p-5 text-xs ${
                    wagePrediction.earlyWarningLevel === 'CRITICAL'
                      ? 'border-danger/35 bg-danger/8'
                      : wagePrediction.earlyWarningLevel === 'WARN'
                        ? 'border-warn/35 bg-warn/8'
                        : 'border-safe/35 bg-safe/8'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-latin text-xs font-extrabold">
                        EARLY WARNING: {wagePrediction.earlyWarningLevel} · Projected Annual Loss: {wagePrediction.projectedAnnualLoss.toLocaleString('en-US')} {wagePrediction.currency}
                      </span>
                      <span className="font-latin text-[10px] text-ink/60">{wagePrediction.engine}</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-ink">{wagePrediction.summaryBn}</p>
                    <ul className="mt-2 space-y-1 text-ink/80">
                      {wagePrediction.immediateStepsBn.map((st) => <li key={st}>• {st}</li>)}
                    </ul>
                    {wagePrediction.legalNoticeArEn && (
                      <div className="mt-3 rounded-xl border border-line bg-white p-3 font-latin text-[11px] text-ink/80">
                        {wagePrediction.legalNoticeArEn}
                      </div>
                    )}
                  </div>
                )}

                <InteractiveBarChart
                  title={bi('মাসিক প্রাপ্য vs প্রাপ্ত বেতন গ্রাফ', 'Monthly Expected vs Received Wages')}
                  subtitle={bi('প্রতি মাসে কত টাকা কম পেয়েছেন তা এক নজরে দেখুন', 'Compare promised monthly wages against actual receipts')}
                  primaryLabel={bi('প্রাপ্য', 'Expected')}
                  secondaryLabel={bi('প্রাপ্ত', 'Received')}
                  unit={currency}
                  data={wages.slice(0, 6).reverse().map((w) => ({
                    id: w.id,
                    label: w.month,
                    value: w.expected,
                    secondaryValue: w.received,
                    color: '#0B3D91',
                    secondaryColor: w.status === 'paid' ? '#059669' : '#DC2626',
                    detail: w.note || undefined,
                  }))}
                />

                {/* Earned Wage Access (0% Interest) & Parametric Micro-Insurance Cards */}
                <div className="no-print grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-safe/30 bg-white p-5">
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-safe">
                      EARNED WAGE ACCESS (0% INTEREST + 2.5% FX)
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-ink">
                      {bi('অর্জিত বেতন অগ্রীম উত্তোলন ও বৈধ রেমিট্যান্স সুবিধা', 'Zero-Interest Earned Wage Access & Remittance Check')}
                    </h3>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label className="text-xs font-semibold text-ink/70">
                        {bi('চলতি মাসে কাজের দিন:', 'Days worked this month:')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={ewaDays}
                        onChange={(e) => setEwaDays(e.target.value)}
                        className="w-20 rounded-xl border border-line px-3 py-1.5 font-latin text-xs font-bold"
                      />
                      <button
                        type="button"
                        disabled={ewaBusy}
                        onClick={async () => {
                          setEwaBusy(true); setErr('')
                          try {
                            setEwaResult(await checkEwaEligibility({
                              monthlySalary: Number(expected) || 2500,
                              daysWorked: Number(ewaDays) || 20,
                              currency,
                            }))
                          } catch {
                            setErr(bi('EWA হিসাব করা যায়নি।', 'Could not evaluate EWA eligibility.'))
                          } finally {
                            setEwaBusy(false)
                          }
                        }}
                        className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        {ewaBusy ? bi('হিসাব হচ্ছে...', 'Checking...') : bi('০% প্রাপ্য অগ্রীম দেখুন', 'Check 0% EWA Advance')}
                      </button>
                    </div>
                    {ewaResult && (
                      <div className="mt-3 rounded-xl border border-safe/25 bg-safe/5 p-3 text-xs">
                        <div className="font-latin font-extrabold text-safe">
                          {ewaResult.ewaId} · Advance: {ewaResult.eligibleAdvanceForeign} {ewaResult.currency} = BDT {ewaResult.officialTotalBdt.toLocaleString('en-US')} (+2.5% Bonus)
                        </div>
                        <p className="mt-1 font-semibold text-ink">{bi(ewaResult.summaryBn, ewaResult.summaryEn)}</p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-brand/25 bg-white p-5">
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      PARAMETRIC MICRO-INSURANCE ORACLE
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-ink">
                      {bi('বকেয়া বেতন বা হুরুব জরুরি প্যারামেট্রিক সুরক্ষা', 'Automated Parametric Wage & Legal Relief Trigger')}
                    </h3>
                    <p className="mt-1 text-xs text-ink/65">
                      {bi('ভল্টে ২+ মাসের বকেয়া বা সক্রিয় মামলা থাকলে অর‍্যাকেল যাচাই করে তাৎক্ষণিক জরুরি সহায়তা অনুমোদন করে।', 'Automatically verifies 2+ months arrears or SHA-256 case hashes to trigger instant family relief.')}
                    </p>
                    <button
                      type="button"
                      disabled={insBusy}
                      onClick={async () => {
                        setInsBusy(true); setErr('')
                        try {
                          setInsResult(await triggerParametricInsurance({
                            triggerType: unpaidCount >= 2 ? 'WAGE_ARREARS_2M' : 'HUROOB_DEFENSE',
                            unpaidMonths: Math.max(unpaidCount, 0),
                            evidenceHash: wages[0]?.id || undefined,
                          }))
                        } catch {
                          setErr(bi('ইন্স্যুরেন্স ট্রিগার যাচাই করা যায়নি।', 'Could not evaluate parametric claim.'))
                        } finally {
                          setInsBusy(false)
                        }
                      }}
                      className="mt-3 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                    >
                      {insBusy ? bi('অর‍্যাকেল চেক চলছে...', 'Checking Oracle...') : bi('প্যারামেট্রিক ক্লেইম যাচাই করুন', 'Check Parametric Claim Trigger')}
                    </button>
                    {insResult && (
                      <div className={`mt-3 rounded-xl border p-3 text-xs ${insResult.oracleVerified ? 'border-safe/30 bg-safe/5' : 'border-warn/30 bg-warn/5'}`}>
                        <div className="font-latin font-extrabold text-ink">
                          {insResult.claimId} · {insResult.oracleVerified ? `APPROVED BDT ${insResult.payoutBdt.toLocaleString('en-US')}` : 'THRESHOLD NOT MET'}
                        </div>
                        <p className="mt-1 font-semibold text-ink/85">{bi(insResult.reasonBn, insResult.reasonEn)}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={addWage} className="no-print space-y-3 rounded-2xl border border-line bg-white p-6 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-ink">{bi('মাসিক বেতন এন্ট্রি যোগ করুন', 'Add Monthly Wage Log')}</h2>
                  {wages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const headers = ['Month', 'Currency', 'Expected', 'Received', 'Arrears', 'OvertimeHrs', 'Status', 'Note']
                        const rows = wages.map((w) => [
                          w.month,
                          w.currency,
                          String(w.expected),
                          String(w.received),
                          String(Math.max(0, w.expected - w.received)),
                          String(w.overtimeHrs ?? 0),
                          w.status,
                          `"${String(w.note ?? '').replace(/"/g, '""')}"`,
                        ].join(','))
                        const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n')
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
                        const href = URL.createObjectURL(blob)
                        const a = document.createElement('a')
                        a.href = href
                        a.download = `probashi-wage-ledger-${new Date().toISOString().slice(0, 10)}.csv`
                        a.click()
                        URL.revokeObjectURL(href)
                      }}
                      className="rounded-lg border border-brand/30 bg-brand/5 px-2.5 py-1 font-latin text-[11px] font-bold text-brand hover:bg-brand/10"
                    >
                      Export CSV
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi('মাস', 'Month')}</label>
                    <input type="month" required value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi('মুদ্রা', 'Currency')}</label>
                    <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand">
                      {['SAR', 'AED', 'QAR', 'OMR', 'MYR'].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi('প্রাপ্য বেতন', 'Expected')}</label>
                    <input type="number" required value={expected} onChange={(e) => setExpected(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-ink/70">{bi('প্রাপ্ত বেতন', 'Received')}</label>
                      <input type="number" required disabled={wageStatus === 'unpaid'} value={wageStatus === 'unpaid' ? '0' : received} onChange={(e) => setReceived(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand disabled:opacity-50" />
                    </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">{bi('ওভারটাইম (ঘণ্টা)', 'OT (Hrs)')}</label>
                    <input type="number" value={overtimeHrs} onChange={(e) => setOvertimeHrs(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">{bi('অবস্থা', 'Status')}</label>
                  <select value={wageStatus} onChange={(e) => setWageStatus(e.target.value as typeof wageStatus)} className="w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand">
                    <option value="paid">{bi('পূর্ণ বেতন পেয়েছি', 'Paid in Full')}</option>
                    <option value="partial">{bi('আংশিক পেয়েছি', 'Partially Paid')}</option>
                    <option value="unpaid">{bi('বেতন পাইনি (বকেয়া)', 'Unpaid (Arrears)')}</option>
                  </select>
                </div>
                <input value={wageNote} onChange={(e) => setWageNote(e.target.value)} placeholder={bi('নোট (যেমন: কফিল ২ মাস পর দেবে বলেছে)', 'Note (e.g. Kafil delayed wages)')} className="w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand" />
                <button disabled={wageBusy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                  {wageBusy ? bi('সেভ হচ্ছে…', 'Saving…') : bi('বেতন রেকর্ড করুন', 'Save Wage Log')}
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {wages.length === 0 ? (
                  <div className="rounded-2xl border border-line bg-white p-8 text-center">
                    <p className="font-bold text-ink">{bi('এখনো কোনো বেতনের হিসাব নেই', 'No wage entries recorded yet')}</p>
                    <p className="mt-1 text-xs text-ink/60">{bi('প্রতি মাসের বেতন ও ওভারটাইম রেকর্ড রাখলে বকেয়া হলে তাৎক্ষণিক আইনি প্রমাণ হিসেবে ব্যবহার করতে পারবেন।', 'Logging monthly pay & overtime builds admissible evidence for wage disputes.')}</p>
                  </div>
                ) : wages.map((w) => (
                  <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
                    <div>
                      <div className="font-latin text-sm font-bold text-ink">{w.month} · {w.currency}</div>
                      <div className="text-xs text-ink/65">
                        {bi(`প্রাপ্ত: ${w.received} / ${w.expected}`, `Received: ${w.received} / ${w.expected}`)} {w.currency} {w.overtimeHrs > 0 ? `· OT: ${w.overtimeHrs}h` : ''}
                      </div>
                      {w.note && <div className="mt-1 text-xs text-ink/55">{w.note}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                        w.status === 'paid' ? 'bg-safe/10 text-safe' : w.status === 'partial' ? 'bg-warn/10 text-warn' : 'bg-danger/10 text-danger'
                      }`}>
                        {w.status === 'paid' ? bi('পরিশোধিত', 'Paid') : w.status === 'partial' ? bi('আংশিক', 'Partial') : bi('বকেয়া', 'Unpaid')}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeWage(w.id)}
                        className="no-print rounded-lg border border-danger/30 px-2 py-1 text-[11px] font-bold text-danger hover:bg-danger/10"
                        title={bi('মুছুন', 'Delete')}
                      >
                        {bi('মুছুন', 'Delete')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Worker Emergency Safety & Medical Card */}
        {tab === 'card' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form onSubmit={saveSafetyCard} className="no-print space-y-3 rounded-2xl border border-line bg-white p-6 lg:col-span-5">
              <h2 className="text-lg font-bold text-ink">{bi('জরুরি সেফটি ও মেডিকেল কার্ড তৈরি করুন', 'Create Emergency Medical & Safety Card')}</h2>
              <input required value={card.fullName} onChange={(e) => setCard({ ...card, fullName: e.target.value })} placeholder={bi('পূর্ণ নাম (পাসপোর্ট অনুযায়ী)', 'Full Name (as in Passport)')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
              <div className="grid grid-cols-2 gap-3">
                <input value={card.passportNo} onChange={(e) => setCard({ ...card, passportNo: e.target.value.toUpperCase() })} placeholder={bi('পাসপোর্ট নং', 'Passport No.')} className="w-full rounded-xl border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand" />
                <select value={card.bloodGroup} onChange={(e) => setCard({ ...card, bloodGroup: e.target.value })} className="w-full rounded-xl border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand">
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <input value={card.country} onChange={(e) => setCard({ ...card, country: e.target.value })} placeholder={bi('কর্মরত দেশ', 'Destination Country')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
              <input value={card.medicalNotes} onChange={(e) => setCard({ ...card, medicalNotes: e.target.value })} placeholder={bi('অ্যালার্জি / ওষুধ / অসুস্থতা (যদি থাকে)', 'Allergies / Medical Notes (Optional)')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
              <input value={card.familyPhone} onChange={(e) => setCard({ ...card, familyPhone: e.target.value })} placeholder={bi('পরিবারের জরুরি ফোন (+880...)', 'Family Emergency Phone (+880...)')} className="w-full rounded-xl border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand" />
              <input value={card.embassyHotline} onChange={(e) => setCard({ ...card, embassyHotline: e.target.value })} placeholder={bi('দূতাবাস হটলাইন', 'Embassy Hotline')} className="w-full rounded-xl border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand" />
              <button disabled={cardBusy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                {cardBusy ? bi('সেভ হচ্ছে…', 'Saving…') : bi('কার্ড সংরক্ষণ করুন', 'Save Card')}
              </button>
            </form>

            <div className="space-y-4 lg:col-span-7">
              <div className="hero-mesh overflow-hidden rounded-3xl border border-white/15 p-6 text-white shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
                  <div>
                    <div className="font-latin text-xs font-bold tracking-wider text-emerald-200">PROBASHISHIELD WORKER EMERGENCY ID</div>
                    <h3 className="mt-1 text-2xl font-extrabold">{card.fullName || 'Migrant Worker'}</h3>
                  </div>
                  <span className="rounded-xl bg-danger px-3.5 py-1.5 font-latin text-sm font-extrabold text-white">
                    BLOOD: {card.bloodGroup}
                  </span>
                </div>

                <div className="mt-5 grid items-center gap-5 sm:grid-cols-12">
                  <dl className="space-y-2 text-sm sm:col-span-8">
                    <div className="flex justify-between gap-2"><dt className="text-blue-200">{bi('পাসপোর্ট:', 'Passport:')}</dt><dd className="font-latin font-bold">{card.passportNo || '-'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-blue-200">{bi('দেশ:', 'Country:')}</dt><dd className="font-bold">{card.country || '-'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-blue-200">{bi('মেডিকেল নোট:', 'Medical:')}</dt><dd className="font-medium">{card.medicalNotes || bi('কিছু নেই', 'None')}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-blue-200">{bi('পরিবার:', 'Family:')}</dt><dd className="font-latin font-bold text-emerald-200">{card.familyPhone || '-'}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-blue-200">{bi('দূতাবাস:', 'Embassy:')}</dt><dd className="font-latin font-bold text-amber-200">{card.embassyHotline}</dd></div>
                  </dl>
                  <div className="flex justify-center sm:col-span-4">
                    {cardQr && <img src={cardQr} alt="Emergency QR" className="h-36 w-36 rounded-2xl bg-white p-2 shadow-md" />}
                  </div>
                </div>
              </div>

              <div className="no-print flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={downloadSafetyCardPng}
                  className="flex-1 rounded-xl bg-safe py-3 text-sm font-bold text-white shadow-sm hover:opacity-90"
                >
                  {bi('লক-স্ক্রিন PNG কার্ড ডাউনলোড করুন', 'Download Lock-Screen PNG Card')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl border border-line bg-white px-5 py-3 text-sm font-bold text-ink hover:border-brand/40"
                >
                  {bi('কার্ড প্রিন্ট / PDF', 'Print / Save PDF')}
                </button>
              </div>

              {/* 180-Day Airport Passport Validity Radar + 1-Click MRZ Auto-Onboarding + Offline SOS Queue */}
              <div className="no-print space-y-4">
                <div className="rounded-2xl border border-brand/25 bg-white p-5">
                  <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                    1-CLICK PASSPORT MRZ AUTO-ONBOARDING
                  </span>
                  <h3 className="mt-1 text-sm font-extrabold text-ink">
                    {bi('পাসপোর্ট MRZ কোড দিয়ে ১-ক্লিক অটো-ফিল ও মেয়াদ সেট', '1-Click Passport MRZ Auto-Fill to Safety Card')}
                  </h3>
                  <textarea
                    rows={2}
                    value={mrzInput}
                    onChange={(e) => setMrzInput(e.target.value)}
                    placeholder={'P<BGDISLAM<<SHAFIQUL<<<<<<<<<<<<<<<<<<<<<<<<\nEG08492164BGD9205148M3011206<<<<<<<<<<<<<<04'}
                    className="mt-2 w-full rounded-xl border border-line p-2.5 font-latin text-xs outline-none focus:border-brand"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = parsePassportMrz(mrzInput)
                        if (!res) {
                          setMrzMsg(bi('সঠিক ২-লাইনের পাসপোর্ট MRZ কোড দিন (অথবা স্যাম্পল বাটন চাপুন)।', 'Enter valid 2-line TD3 MRZ code (or load sample).'))
                          return
                        }
                        const nextCard = { ...card, fullName: res.fullName, passportNo: res.passportNumber }
                        setCard(nextCard)
                        setPassportExpiryCheck(res.expiryDate)
                        setMrzMsg(bi(`অটো-ফিল সম্পন্ন: ${res.fullName} (${res.passportNumber}), মেয়াদ: ${res.expiryDate}`, `Auto-filled: ${res.fullName} (${res.passportNumber}), Exp: ${res.expiryDate}`))
                        if (user) {
                          void setDoc(doc(db, 'users', user.uid), { safetyCard: nextCard, updatedAt: serverTimestamp() }, { merge: true })
                        }
                      }}
                      className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark"
                    >
                      {bi('MRZ থেকে অটো-ফিল ও সেভ', 'Auto-Fill & Sync Vault')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMrzInput('P<BGDISLAM<<SHAFIQUL<<<<<<<<<<<<<<<<<<<<<<<<\nEG08492164BGD9205148M3011206<<<<<<<<<<<<<<04')}
                      className="rounded-xl border border-line px-3 py-2 font-latin text-xs font-bold text-ink/75 hover:border-brand/40"
                    >
                      Sample MRZ
                    </button>
                  </div>
                  {mrzMsg && <p className="mt-2 text-xs font-semibold text-safe">{mrzMsg}</p>}
                </div>

                <div className="rounded-2xl border border-danger/25 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-danger">
                      OFFLINE PWA EMERGENCY SOS QUEUE
                    </span>
                    {queuedSosCount > 0 && (
                      <span className="font-latin rounded-full bg-warn/15 px-2.5 py-0.5 text-[10px] font-bold text-warn">
                        Queued Offline: {queuedSosCount}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-extrabold text-ink">
                    {bi('অফলাইন সংকট SOS কিউ (নেট না থাকলেও সেভ হবে, নেট এলেই অটো-সিঙ্ক)', 'Offline Crisis SOS Queue (Auto-Syncs on Reconnect)')}
                  </h3>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={offlineSosNote}
                      onChange={(e) => setOfflineSosNote(e.target.value)}
                      placeholder={bi('অবস্থান বা সমস্যার নোট লিখুন (যেমন: রিয়াদ ক্যাম্প ব্লক ৪, পাসপোর্ট আটক)', 'Location/crisis note (queued offline if no signal)...')}
                      className="min-h-[40px] flex-1 rounded-xl border border-line px-3 text-xs outline-none focus:border-danger"
                    />
                    <button
                      type="button"
                      disabled={!offlineSosNote.trim()}
                      onClick={async () => {
                        const entry = { note: offlineSosNote.trim(), ts: new Date().toISOString() }
                        if (navigator.onLine && user) {
                          try {
                            await addDoc(collection(db, 'sosIncidents'), {
                              ownerId: user.uid,
                              status: 'active',
                              severity: 85,
                              location: entry.note,
                              createdAt: serverTimestamp(),
                            })
                            setOfflineSosNote('')
                            setSyncNotice(bi('SOS সরাসরি এমব্যাসি সার্ভারে পাঠানো হয়েছে!', 'SOS dispatched live to Embassy EOC!'))
                            return
                          } catch { /* fall back to localStorage queue */ }
                        }
                        const cur = JSON.parse(localStorage.getItem('ps_offline_sos_q') || '[]') as Array<{ note: string; ts: string }>
                        cur.push(entry)
                        localStorage.setItem('ps_offline_sos_q', JSON.stringify(cur))
                        setQueuedSosCount(cur.length)
                        setOfflineSosNote('')
                        setSyncNotice(bi('অফলাইন কিউতে সেভ হয়েছে - ইন্টারনেট আসামাত্র স্বয়ংক্রিয়ভাবে এমব্যাসিতে যাবে।', 'Saved in Offline PWA Queue - will auto-sync immediately when online.'))
                      }}
                      className="min-h-[40px] rounded-xl bg-danger px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {bi('জরুরি কিউ / পাঠান', 'Queue / Send SOS')}
                    </button>
                  </div>
                  {syncNotice && <p className="mt-2 text-xs font-semibold text-safe">{syncNotice}</p>}
                </div>
              </div>

              {/* 180-Day Airport Passport Validity Radar */}
              <div className="no-print rounded-2xl border border-line bg-white p-5">
                <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                  180-DAY AIRPORT BOARDING RADAR
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-ink">
                  {bi('পাসপোর্ট মেয়াদ ১৮০ দিন চেক (এয়ারপোর্ট বোর্ডিং রুল)', '6-Month (180-Day) Passport Expiry Airport Rule Check')}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    value={passportExpiryCheck}
                    onChange={(e) => setPassportExpiryCheck(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-line px-3 font-latin text-xs outline-none focus:border-brand"
                  />
                  {passportExpiryCheck && (() => {
                    const daysLeft = Math.ceil((new Date(passportExpiryCheck).getTime() - renderNowMs) / 86_400_000)
                    const blocked = daysLeft < 180
                    return (
                      <span className={`rounded-xl px-3 py-2 text-xs font-bold ${blocked ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'}`}>
                        {blocked
                          ? bi(`সতর্কতা! মাত্র ${daysLeft} দিন বাকি - এয়ারপোর্টে ইমিগ্রেশন আটকে দিতে পারে (নবায়ন করুন)।`, `ALERT: Only ${daysLeft} days left (<180d) - Airlines/Immigration may deny boarding. Renew now!`)
                          : bi(`নিরাপদ: ${daysLeft} দিন মেয়াদ বাকি আছে (>= ১৮০ দিন)।`, `SAFE FOR TRAVEL: ${daysLeft} days remaining (>= 180d).`)}
                      </span>
                    )
                  })()}
                </div>
              </div>

              {/* W3C Verifiable Digital Worker Wallet (Offline PWA Credential) */}
              <div className="no-print rounded-2xl border border-brand/25 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      W3C VERIFIABLE DIGITAL WORKER WALLET
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-ink">
                      {bi('অফলাইন W3C ডিজিটাল ক্রেডেনশিয়াল ওয়ালেট', 'Cryptographic Verifiable Worker Credential (Offline Wallet)')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={vcBusy}
                    onClick={async () => {
                      setVcBusy(true); setErr('')
                      try {
                        const vc = await issueWorkerVc({
                          holderName: card.fullName || user?.displayName || 'Migrant Worker',
                          passportNo: card.passportNo || 'VERIFIED',
                          credentialType: 'VerifiedContractAudit',
                          corridor: `Bangladesh -> ${card.country || 'Saudi Arabia'}`,
                          summaryText: `Verified BMET safety profile & contract protection wallet`,
                        })
                        setVcDoc(vc)
                        localStorage.setItem('ps_worker_vc_v1', JSON.stringify(vc))
                      } catch {
                        setErr(bi('ডিজিটাল ওয়ালেট তৈরি করা যায়নি।', 'Could not issue Verifiable Credential.'))
                      } finally {
                        setVcBusy(false)
                      }
                    }}
                    className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {vcBusy ? bi('স্বাক্ষর তৈরি হচ্ছে...', 'Signing VC...') : bi('W3C ক্রেডেনশিয়াল ইস্যু ও সেভ করুন', 'Issue & Save Offline VC')}
                  </button>
                </div>
                {vcDoc && (
                  <div className="mt-3 rounded-xl border border-safe/30 bg-safe/5 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-bold text-safe">
                      <span>{vcDoc.id}</span>
                      <span>ISSUER: {vcDoc.issuer}</span>
                    </div>
                    <div className="mt-1 text-ink/80">
                      Holder: <strong>{vcDoc.credentialSubject.holderName}</strong> ({vcDoc.credentialSubject.passportNoMasked}) · {vcDoc.credentialSubject.corridor}
                    </div>
                    <div className="mt-1 truncate font-latin text-[10px] text-ink/60">
                      SHA-256 Proof: {vcDoc.proof.jwsDigest}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(vcDoc, null, 2)], { type: 'application/ld+json' })
                        const url = URL.createObjectURL(blob)
                        const a = document.createElement('a')
                        a.href = url
                        a.download = `probashishield-worker-vc.jsonld`
                        a.click()
                        URL.revokeObjectURL(url)
                      }}
                      className="mt-2 rounded-lg border border-line bg-white px-3 py-1 font-latin text-[11px] font-bold text-brand hover:border-brand"
                    >
                      Download JSON-LD Credential
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
