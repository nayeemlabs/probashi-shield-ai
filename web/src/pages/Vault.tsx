import { useEffect, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import {
  collection, addDoc, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, serverTimestamp,
} from 'firebase/firestore'
import { openProtectedFile, triageSos, uploadContract } from '../lib/api'
import { captureGeoLocation } from '../lib/geo'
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
  { id: 'passport', title: 'বৈধ পাসপোর্ট (ন্যূনতম ৬ মাস মেয়াদ)', tip: 'মূল পাসপোর্ট কখনো দালাল বা কফিলের স্থায়ী জিম্মায় দেবেন না।' },
  { id: 'medical', title: 'GAMCA / অনুমোদিত মেডিকেল ফিটনেস', tip: 'রিপোর্ট ও রসিদ ভল্টে সেভ করে রাখুন।' },
  { id: 'police', title: 'পুলিশ ক্লিয়ারেন্স সার্টিফিকেট', tip: 'অনলাইন QR কোড যাচাই করে নিন।' },
  { id: 'audit', title: 'ভিসা ও কন্ট্রাক্ট AI অডিট সম্পন্ন (/audit)', tip: 'চুক্তিপত্রে বেতন ও পেশা মুখের কথার সাথে মিলিয়ে নিন।' },
  { id: 'finger', title: 'BMET ফিঙ্গারপ্রিন্ট ও ডাটাবেজ নিবন্ধন', tip: 'সরকারি ফি-এর বাইরে অতিরিক্ত টাকা দেবেন না।' },
  { id: 'smartcard', title: 'BMET স্মার্ট কার্ড (ইমিগ্রেশন ক্লিয়ারেন্স)', tip: 'স্মার্ট কার্ড ছাড়া বিমানবন্দর ইমিগ্রেশন পার হওয়া যায় না।' },
  { id: 'familylink', title: 'পরিবার ট্র্যাকিং লিংক কোড শেয়ার (/family)', tip: 'বিমানে ওঠার আগে দেশে পরিবারের সাথে লিংক কোড শেয়ার করুন।' },
]

function expiryBadge(expiryDate?: string): { label: string; cls: string } | null {
  if (!expiryDate) return null
  const diffDays = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86_400_000)
  if (Number.isNaN(diffDays)) return null
  if (diffDays < 0) return { label: `মেয়াদ শেষ (${Math.abs(diffDays)} দিন আগে)`, cls: 'bg-danger/10 text-danger' }
  if (diffDays <= 60) return { label: `নবায়ন জরুরি (${diffDays} দিন বাকি)`, cls: 'bg-warn/10 text-warn' }
  return { label: `বৈধ (${diffDays} দিন বাকি)`, cls: 'bg-safe/10 text-safe' }
}

export default function Vault() {
  usePageSeo('ডকুমেন্ট ভল্ট, চেকলিস্ট ও বেতন খাতা', 'পাসপোর্ট/আকামা মেয়াদ অ্যালার্ট, ৭-ধাপের প্রি-ডিপার্চার চেকলিস্ট এবং মাসিক বেতন ও ওভারটাইম খাতা।', '/vault')
  const { user } = useAuth()
  const [tab, setTab] = useState<'docs' | 'checklist' | 'wages'>('docs')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // Vault Docs state
  const [docs, setDocs] = useState<VaultDoc[]>([])
  const [docType, setDocType] = useState(DOC_TYPES[0])
  const [docTitle, setDocTitle] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [docBusy, setDocBusy] = useState(false)

  // Checklist state
  const [checked, setChecked] = useState<Record<string, boolean>>({})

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

  useEffect(() => {
    if (!user) return
    getDocs(query(collection(db, 'vaultDocs'), where('ownerId', '==', user.uid)))
      .then((s) => setDocs(s.docs.map((d) => ({ id: d.id, ...d.data() } as VaultDoc))))
      .catch(() => {})
    getDoc(doc(db, 'users', user.uid))
      .then((s) => setChecked((s.data()?.departureChecklist as Record<string, boolean>) ?? {}))
      .catch(() => {})
    getDocs(query(collection(db, 'wageLogs'), where('ownerId', '==', user.uid)))
      .then((s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...d.data() } as WageLog))
        list.sort((a, b) => b.month.localeCompare(a.month))
        setWages(list)
      })
      .catch(() => {})
  }, [user])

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
      setMsg('ডকুমেন্ট নিরাপদে ভল্টে সংরক্ষিত হয়েছে ✓')
    } catch (e2) {
      setErr(`আপলোড ব্যর্থ: ${String((e2 as Error)?.message ?? e2)}`)
    } finally {
      setDocBusy(false)
    }
  }

  async function removeVaultDoc(id: string) {
    try {
      await deleteDoc(doc(db, 'vaultDocs', id))
      setDocs((prev) => prev.filter((d) => d.id !== id))
    } catch { setErr('মুছে ফেলা যায়নি') }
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
        ownerId: user.uid,
        month,
        currency,
        expected: exp,
        received: rec,
        overtimeHrs: ot,
        status: wageStatus,
        note: wageNote.trim(),
        createdAt: serverTimestamp(),
      })
      const entry: WageLog = { id: ref.id, month, currency, expected: exp, received: rec, overtimeHrs: ot, status: wageStatus, note: wageNote.trim() }
      setWages((prev) => [entry, ...prev].sort((a, b) => b.month.localeCompare(a.month)))
      setWageNote('')
      setMsg('বেতন রেকর্ড সেভ হয়েছে ✓')
    } catch {
      setErr('বেতন রেকর্ড সেভ করা যায়নি')
    } finally {
      setWageBusy(false)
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
          severity: 82,
          urgencyBn: summary,
          actionPlanBn: 'দূতাবাস শ্রম উইং ও WPS অভিযোগ ডেস্কে যোগাযোগ করুন।',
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
      setMsg('বকেয়া বেতনের প্রমাণসহ দূতাবাস EOC-তে SOS পাঠানো হয়েছে ✓')
    } catch {
      setErr('SOS পাঠানো যায়নি')
    }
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
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-latin inline-block rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
              PROBASHISHIELD PRIVATE VAULT & WAGE LEDGER
            </span>
            <h1 className="mt-2 text-3xl font-bold text-brand">ডকুমেন্ট ভল্ট, চেকলিস্ট ও বেতন খাতা</h1>
            <p className="mt-1 text-sm text-ink/70">
              গুরুত্বপূর্ণ কাগজপত্র সুরক্ষিত রাখুন, পাসপোর্ট/আকামা মেয়াদ ট্র্যাক করুন এবং মাসিক বেতনের প্রমাণ সংরক্ষণ করুন।
            </p>
          </div>
          {tab === 'wages' && wages.length > 0 && (
            <button onClick={() => window.print()} className="no-print rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-brand/40">
              🖨️ বেতন প্রমাণপত্র প্রিন্ট
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="no-print mt-6 flex flex-wrap gap-2">
          {[
            { id: 'docs', label: '🔐 ডকুমেন্ট ভল্ট ও মেয়াদ' },
            { id: 'checklist', label: `✅ প্রি-ডিপার্চার চেকলিস্ট (${doneCount}/${CHECKLIST_STEPS.length})` },
            { id: 'wages', label: '📒 মাসিক বেতন খাতা' },
          ].map((tItem) => (
            <button
              key={tItem.id}
              onClick={() => setTab(tItem.id as typeof tab)}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                tab === tItem.id ? 'bg-brand text-white shadow-xs' : 'border border-line bg-white text-ink/75 hover:border-brand/40'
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
              <h2 className="text-lg font-bold text-ink">নতুন ডকুমেন্ট যোগ করুন</h2>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">ডকুমেন্টের ধরন</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand">
                  {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">শিরোনাম (ঐচ্ছিক)</label>
                <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="যেমন: আমার সৌদি ভিসা কপি" className="w-full rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">মেয়াদ শেষের তারিখ (ঐচ্ছিক — অ্যালার্টের জন্য)</label>
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2.5 font-latin text-sm outline-none focus:border-brand" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-ink/70">ফাইল (JPG, PNG বা PDF)</label>
                <input type="file" required accept="image/*,application/pdf" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} className="block w-full text-xs text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:font-bold file:text-brand" />
              </div>
              <button disabled={docBusy || !docFile} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                {docBusy ? 'সংরক্ষণ হচ্ছে…' : 'ভল্টে সংরক্ষণ করুন'}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              {docs.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white p-8 text-center">
                  <p className="font-bold text-ink">আপনার ভল্টে এখনো কোনো ডকুমেন্ট নেই</p>
                  <p className="mt-1 text-xs text-ink/60">পাসপোর্ট, ভিসা, আকামা বা BMET স্মার্ট কার্ডের কপি প্রাইভেট R2 ভল্টে রাখুন।</p>
                </div>
              ) : docs.map((d) => {
                const badge = expiryBadge(d.expiryDate)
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
                        onClick={() => openProtectedFile(d.fileKey).catch(() => setErr('ফাইল খুলতে ব্যর্থ'))}
                        className="rounded-lg bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand hover:bg-brand/20"
                      >
                        দেখুন / ডাউনলোড
                      </button>
                      <button
                        onClick={() => removeVaultDoc(d.id)}
                        className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-danger/10"
                      >
                        মুছুন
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
                <span className="text-ink">বিদেশ যাত্রার প্রস্তুতি স্কোর</span>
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
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => toggleCheck(s.id)}
                      className="mt-1 h-4 w-4 accent-[#0D8A53]"
                    />
                    <div>
                      <div className={`text-sm font-bold ${isDone ? 'text-safe line-through' : 'text-ink'}`}>{s.title}</div>
                      <div className="mt-0.5 text-xs text-ink/65">{s.tip}</div>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Monthly Wage Ledger */}
        {tab === 'wages' && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-xl font-extrabold text-brand sm:text-2xl">{totalExpected.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">মোট প্রাপ্য ({currency})</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-xl font-extrabold text-safe sm:text-2xl">{totalReceived.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">মোট প্রাপ্ত ({currency})</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className={`font-latin text-xl font-extrabold sm:text-2xl ${totalArrears > 0 ? 'text-danger' : 'text-ink/50'}`}>{totalArrears.toLocaleString('en-US')}</div>
                <div className="text-xs text-ink/60">মোট বকেয়া ({currency})</div>
              </div>
            </div>

            {unpaidCount >= 2 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-5">
                <div>
                  <div className="font-bold text-danger">⚠️ গুরুতর সতর্কতা: {unpaidCount}টি মাসে বেতন বকেয়া বা আংশিক!</div>
                  <p className="mt-1 text-xs text-ink/80">WPS শ্রম আইন অনুযায়ী আপনি দূতাবাস EOC-তে তাৎক্ষণিক অভিযোগ পাঠাতে পারেন।</p>
                </div>
                <button onClick={sendWageDisputeSos} className="no-print rounded-xl bg-danger px-4 py-2.5 text-xs font-bold text-white hover:opacity-90">
                  🚨 বকেয়া বেতন SOS পাঠান
                </button>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={addWage} className="no-print space-y-3 rounded-2xl border border-line bg-white p-6 lg:col-span-5">
                <h2 className="text-base font-bold text-ink">মাসিক বেতন এন্ট্রি যোগ করুন</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">মাস</label>
                    <input type="month" required value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">মুদ্রা</label>
                    <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand">
                      {['SAR', 'AED', 'QAR', 'OMR', 'MYR'].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">প্রাপ্য বেতন</label>
                    <input type="number" required value={expected} onChange={(e) => setExpected(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">প্রাপ্ত বেতন</label>
                    <input type="number" required value={received} onChange={(e) => setReceived(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-ink/70">ওভারটাইম (ঘণ্টা)</label>
                    <input type="number" value={overtimeHrs} onChange={(e) => setOvertimeHrs(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 font-latin text-sm outline-none focus:border-brand" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink/70">অবস্থা</label>
                  <select value={wageStatus} onChange={(e) => setWageStatus(e.target.value as typeof wageStatus)} className="w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand">
                    <option value="paid">পূর্ণ বেতন পেয়েছি</option>
                    <option value="partial">আংশিক পেয়েছি</option>
                    <option value="unpaid">বেতন পাইনি (বকেয়া)</option>
                  </select>
                </div>
                <input value={wageNote} onChange={(e) => setWageNote(e.target.value)} placeholder="নোট (যেমন: কফিল ২ মাস পর দেবে বলেছে)" className="w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand" />
                <button disabled={wageBusy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                  {wageBusy ? 'সেভ হচ্ছে…' : 'বেতন রেকর্ড করুন'}
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {wages.length === 0 ? (
                  <div className="rounded-2xl border border-line bg-white p-8 text-center">
                    <p className="font-bold text-ink">এখনো কোনো বেতনের হিসাব নেই</p>
                    <p className="mt-1 text-xs text-ink/60">প্রতি মাসের বেতন ও ওভারটাইম রেকর্ড রাখলে বকেয়া হলে তাৎক্ষণিক আইনি প্রমাণ হিসেবে ব্যবহার করতে পারবেন।</p>
                  </div>
                ) : wages.map((w) => (
                  <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
                    <div>
                      <div className="font-latin text-sm font-bold text-ink">{w.month} · {w.currency}</div>
                      <div className="text-xs text-ink/65">
                        প্রাপ্ত: {w.received} / {w.expected} {w.currency} {w.overtimeHrs > 0 ? `· ওভারটাইম: ${w.overtimeHrs} ঘণ্টা` : ''}
                      </div>
                      {w.note && <div className="mt-1 text-xs text-ink/55">{w.note}</div>}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                      w.status === 'paid' ? 'bg-safe/10 text-safe' : w.status === 'partial' ? 'bg-warn/10 text-warn' : 'bg-danger/10 text-danger'
                    }`}>
                      {w.status === 'paid' ? 'পরিশোধিত' : w.status === 'partial' ? 'আংশিক' : 'বকেয়া'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
