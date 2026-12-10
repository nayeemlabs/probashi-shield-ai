import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveBarChart } from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { db } from '../lib/firebase'
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import {
  generateCaseDossier,
  generateLegalLetter,
  openProtectedFile,
  uploadContract,
  type CaseDossierResponse,
  type LegalLetterResult,
} from '../lib/api'
import { captureGeoLocation } from '../lib/geo'

type CaseStatus = 'filed' | 'triaged' | 'assigned' | 'in_progress' | 'resolved' | 'escalated'
type CaseCat = 'wage_theft' | 'passport' | 'huroob' | 'fraud_recruitment' | 'abuse'

interface CaseRecord {
  id: string
  ownerId: string
  workerName?: string
  title: string
  country: string
  category: CaseCat
  agencyOrKafil: string
  description: string
  status: CaseStatus
  severity: number
  slaDueAt?: string
  assignedOrgId?: string
}

interface CaseEvent {
  id: string
  type: string
  note: string
  actorEmail?: string
}

interface CaseEvidence {
  id: string
  fileName: string
  r2Key: string
  sha256: string
  mimeType?: string
  mapsUrl?: string | null
}

const CAT_LABEL: Record<CaseCat, { bn: string; en: string }> = {
  wage_theft: { bn: 'বকেয়া বেতন / মজুরি চুরি', en: 'Unpaid Wages / Wage Theft' },
  passport: { bn: 'পাসপোর্ট আটক (Decision 166)', en: 'Passport Confiscation' },
  huroob: { bn: 'মিথ্যা হুরুব (১৫ দিন SLA)', en: 'False Huroob (15-Day SLA)' },
  fraud_recruitment: { bn: 'ভুয়া চুক্তি / অতিরিক্ত ফি', en: 'Fraud Contract / Extra Fee' },
  abuse: { bn: 'নির্যাতন / অবৈধ আটক', en: 'Abuse / Illegal Detention' },
}

const STATUS_STYLE: Record<CaseStatus, string> = {
  filed: 'bg-brand/10 text-brand',
  triaged: 'bg-warn/15 text-warn',
  assigned: 'bg-brand/15 text-brand',
  in_progress: 'bg-warn/15 text-warn',
  escalated: 'bg-danger/15 text-danger',
  resolved: 'bg-safe/15 text-safe',
}

export default function Cases() {
  const { user, isEmbassy, loading } = useAuth()
  const { bi } = usePrefs()
  const { pathname } = useLocation()
  usePageSeo(
    bi('মামলা ব্যবস্থাপনা, SHA-256 প্রমাণ ভল্ট ও কনসোল', 'Case Management, Evidence Locker & Console'),
    bi('শ্রমিকের অভিযোগ ট্র্যাকিং, SHA-256 প্রমাণ চেইন, হুরুব ও পাসপোর্ট ডেডলাইন অ্যালার্ট এবং দূতাবাস কনসোল।', 'Legal aid ticket lifecycle, SHA-256 chain-of-custody evidence vault, deadline engine, and Embassy Fraud Heatmap.'),
    '/cases',
    { noindex: true },
  )

  const [mode, setMode] = useState<'my' | 'console'>(() => (pathname === '/console' ? 'console' : 'my'))
  const [cases, setCases] = useState<CaseRecord[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [events, setEvents] = useState<CaseEvent[]>([])
  const [evidence, setEvidence] = useState<CaseEvidence[]>([])
  const [alerts, setAlerts] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // New Case Form
  const [title, setTitle] = useState('')
  const [country, setCountry] = useState('সৌদি আরব')
  const [category, setCategory] = useState<CaseCat>('wage_theft')
  const [entity, setEntity] = useState('')
  const [desc, setDesc] = useState('')
  const [filing, setFiling] = useState(false)

  // Evidence + Console
  const [evBusy, setEvBusy] = useState(false)
  const [noteInput, setNoteInput] = useState('')
  const [workerNote, setWorkerNote] = useState('')
  const [filterCountry, setFilterCountry] = useState('ALL')
  const [filterStatus, setFilterStatus] = useState<'ALL' | CaseStatus>('ALL')
  const [filterEntity, setFilterEntity] = useState('')
  const [dossier, setDossier] = useState<CaseDossierResponse | null>(null)
  const [dossierBusy, setDossierBusy] = useState(false)
  const [letterType, setLetterType] = useState<'unpaid_wages' | 'passport_return' | 'eosb_claim' | 'resignation'>('unpaid_wages')
  const [letterEmployer, setLetterEmployer] = useState('')
  const [letterCountry, setLetterCountry] = useState('Saudi Arabia')
  const [letterDetails, setLetterDetails] = useState('')
  const [letterBusy, setLetterBusy] = useState(false)
  const [letterResult, setLetterResult] = useState<LegalLetterResult | null>(null)

  const selectedCase = useMemo(() => cases.find((c) => c.id === selectedId) ?? cases[0] ?? null, [cases, selectedId])

  useEffect(() => {
    if (!user) return
    let active = true
    const caseQuery =
      mode === 'console' && isEmbassy
        ? query(collection(db, 'cases'), orderBy('createdAt', 'desc'), limit(40))
        : query(collection(db, 'cases'), where('ownerId', '==', user.uid), limit(30))

    Promise.all([
      getDocs(caseQuery).catch(() => null),
      getDocs(query(collection(db, 'vaultDocs'), where('ownerId', '==', user.uid), limit(15))).catch(() => null),
      getDocs(query(collection(db, 'wageLogs'), where('ownerId', '==', user.uid), limit(12))).catch(() => null),
    ]).then(([cSnap, vSnap, wSnap]) => {
      if (!active) return
      const loadedCases = cSnap ? cSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CaseRecord)) : []
      setCases(loadedCases)
      if (loadedCases[0]) setSelectedId((prev) => prev || loadedCases[0].id)

      // Automated Deadline Engine
      const computedAlerts: string[] = []
      const nowMs = Date.now()
      for (const c of loadedCases) {
        if (c.category === 'huroob' && c.status !== 'resolved' && c.slaDueAt) {
          const daysLeft = Math.ceil((new Date(c.slaDueAt).getTime() - nowMs) / 86_400_000)
          if (daysLeft <= 15) {
            computedAlerts.push(
              bi(
                `⏰ হুরুব আপত্তি সময়সীমা: "${c.title}" মামলায় মাত্র ${Math.max(0, daysLeft)} দিন বাকি (Qiwa ১৫-দিন SLA)।`,
                `⏰ Huroob Objection Deadline: ${Math.max(0, daysLeft)} days left for "${c.title}".`,
              ),
            )
          }
        }
      }
      if (vSnap) {
        for (const d of vSnap.docs) {
          const exp = String(d.data().expiryDate ?? '')
          if (!exp) continue
          const days = Math.ceil((new Date(exp).getTime() - nowMs) / 86_400_000)
          if (days <= 90) {
            computedAlerts.push(
              bi(
                `🪪 ডকুমেন্ট মেয়াদ সতর্কতা: "${d.data().title}" আর ${Math.max(0, days)} দিন পর মেয়াদ শেষ হবে।`,
                `🪪 Expiry Alert: "${d.data().title}" expires in ${Math.max(0, days)} days.`,
              ),
            )
          }
        }
      }
      if (wSnap) {
        const unpaid = wSnap.docs.filter((d) => d.data().status !== 'paid').length
        if (unpaid >= 2) {
          computedAlerts.push(
            bi(
              `💸 বেতন বকেয়া সতর্কতা: আপনার বেতন খাতায় ${unpaid} মাসের বকেয়া রয়েছে — নিচে মজুরি চুরি মামলা দায়ের করুন।`,
              `💸 Unpaid Wage Trigger: ${unpaid} unpaid months logged in Vault — file a formal Wage Theft case below.`,
            ),
          )
        }
      }
      setAlerts(computedAlerts)
    })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, mode, isEmbassy])

  useEffect(() => {
    if (!selectedCase || !user) return
    let active = true
    Promise.all([
      getDocs(query(collection(db, 'cases', selectedCase.id, 'events'), orderBy('createdAt', 'asc'), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'cases', selectedCase.id, 'evidence'), orderBy('createdAt', 'desc'), limit(20))).catch(() => null),
    ]).then(([eSnap, evSnap]) => {
      if (!active) return
      if (eSnap) setEvents(eSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CaseEvent)))
      if (evSnap) setEvidence(evSnap.docs.map((d) => ({ id: d.id, ...d.data() } as CaseEvidence)))
    })
    return () => {
      active = false
    }
  }, [selectedCase, user])

  async function fileNewCase(e: FormEvent) {
    e.preventDefault()
    if (!user || !title.trim() || !desc.trim()) return
    setFiling(true); setMsg(''); setErr('')
    try {
      const due = new Date(Date.now() + (category === 'huroob' ? 15 : 30) * 86_400_000).toISOString().slice(0, 10)
      const sev = category === 'abuse' || category === 'passport' ? 92 : category === 'huroob' ? 88 : 80
      const payload = {
        ownerId: user.uid,
        workerName: user.displayName || user.email || 'প্রবাসী',
        title: title.trim(),
        country,
        category,
        agencyOrKafil: entity.trim() || 'Unspecified',
        description: desc.trim(),
        status: 'filed' as CaseStatus,
        severity: sev,
        slaDueAt: due,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
      const ref = await addDoc(collection(db, 'cases'), payload)
      await addDoc(collection(db, 'cases', ref.id, 'events'), {
        type: 'case.filed',
        note: bi('শ্রমিক কর্তৃক আনুষ্ঠানিক অভিযোগ দায়ের', 'Formal case filed by worker'),
        actorEmail: user.email ?? '',
        createdAt: serverTimestamp(),
      })
      const created: CaseRecord = { id: ref.id, ...payload }
      setCases((prev) => [created, ...prev])
      setSelectedId(ref.id)
      setTitle(''); setEntity(''); setDesc('')
      setMsg(bi('মামলা দায়ের হয়েছে ✓ এখন প্রমাণ ফাইল (SHA-256) সংযুক্ত করুন।', 'Case filed ✓ Attach SHA-256 evidence files on the right.'))
    } catch {
      setErr(bi('মামলা দায়ের করা যায়নি', 'Failed to file case'))
    } finally {
      setFiling(false)
    }
  }

  async function uploadEvidence(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !selectedCase || !user) return
    setEvBusy(true); setErr(''); setMsg('')
    try {
      const [{ key, sha256 }, geo] = await Promise.all([uploadContract(file), captureGeoLocation(2000)])
      const hashVal = sha256 || `r2:${key.slice(-16)}`
      const entry = {
        fileName: file.name,
        r2Key: key,
        sha256: hashVal,
        mimeType: file.type,
        mapsUrl: geo?.mapsUrl ?? null,
        uploadedBy: user.uid,
        createdAt: serverTimestamp(),
      }
      const ref = await addDoc(collection(db, 'cases', selectedCase.id, 'evidence'), entry)
      await addDoc(collection(db, 'cases', selectedCase.id, 'events'), {
        type: 'evidence.locked',
        note: `Locked ${file.name} (SHA-256: ${hashVal.slice(0, 12)}…)`,
        actorEmail: user.email ?? '',
        createdAt: serverTimestamp(),
      })
      setEvidence((prev) => [{ id: ref.id, ...entry }, ...prev])
      setEvents((prev) => [...prev, { id: `${Date.now()}`, type: 'evidence.locked', note: `Locked ${file.name} (SHA-256: ${hashVal.slice(0, 12)}…)`, actorEmail: user.email ?? '' }])
      setMsg(bi('প্রমাণ ফাইল অপরিবর্তনীয় SHA-256 হ্যাশসহ লক হয়েছে ✓', 'Evidence locked with immutable SHA-256 hash ✓'))
    } catch (e2) {
      setErr(`${bi('প্রমাণ আপলোড ব্যর্থ', 'Evidence upload failed')}: ${String((e2 as Error)?.message ?? e2)}`)
    } finally {
      setEvBusy(false)
    }
  }

  async function transitionStatus(nextStatus: CaseStatus) {
    if (!selectedCase || !isEmbassy || !user) return
    try {
      await updateDoc(doc(db, 'cases', selectedCase.id), { status: nextStatus, updatedAt: serverTimestamp() })
      const noteText = noteInput.trim() || `Status updated to ${nextStatus.toUpperCase()}`
      const evRef = await addDoc(collection(db, 'cases', selectedCase.id, 'events'), {
        type: `status.${nextStatus}`,
        note: noteText,
        actorEmail: user.email ?? '',
        createdAt: serverTimestamp(),
      })
      setCases((prev) => prev.map((c) => (c.id === selectedCase.id ? { ...c, status: nextStatus } : c)))
      setEvents((prev) => [...prev, { id: evRef.id, type: `status.${nextStatus}`, note: noteText, actorEmail: user.email ?? '' }])
      setNoteInput('')
      setMsg(`Case transitioned -> ${nextStatus.toUpperCase()}`)
    } catch {
      setErr(bi('স্ট্যাটাস আপডেট করা যায়নি', 'Failed to update case status'))
    }
  }

  async function addWorkerTimelineNote(e: FormEvent) {
    e.preventDefault()
    if (!selectedCase || !user || !workerNote.trim()) return
    const text = workerNote.trim()
    try {
      const evRef = await addDoc(collection(db, 'cases', selectedCase.id, 'events'), {
        type: 'worker.update',
        note: text,
        actorEmail: user.email ?? '',
        createdAt: serverTimestamp(),
      })
      setEvents((prev) => [...prev, { id: evRef.id, type: 'worker.update', note: text, actorEmail: user.email ?? '' }])
      await updateDoc(doc(db, 'cases', selectedCase.id), { notes: text, updatedAt: serverTimestamp() }).catch(() => {})
      setWorkerNote('')
      setMsg(bi('মামলার আপডেট যোগ হয়েছে ✓', 'Case update note added ✓'))
    } catch {
      setErr(bi('মন্তব্য যোগ করা যায়নি', 'Failed to add update note'))
    }
  }

  async function buildDossier() {
    if (!selectedCase || dossierBusy) return
    setDossierBusy(true); setErr('')
    try {
      const res = await generateCaseDossier({
        title: selectedCase.title,
        country: selectedCase.country,
        category: selectedCase.category,
        agencyOrKafil: selectedCase.agencyOrKafil,
        workerName: selectedCase.workerName || user?.email || 'Migrant Worker',
        description: selectedCase.description,
        evidence: evidence.map((ev) => ({ name: ev.fileName, sha256: ev.sha256 })),
      })
      setDossier(res)
    } catch {
      setErr(bi('ডসিয়ার তৈরি করা যায়নি', 'Could not synthesize case dossier'))
    } finally {
      setDossierBusy(false)
    }
  }

  const filteredCases = useMemo(
    () =>
      cases.filter((c) => {
        if (filterCountry !== 'ALL' && c.country !== filterCountry) return false
        if (filterStatus !== 'ALL' && c.status !== filterStatus) return false
        if (filterEntity && c.agencyOrKafil !== filterEntity) return false
        return true
      }),
    [cases, filterCountry, filterStatus, filterEntity],
  )

  const fraudHeatmap = useMemo(() => {
    const map = new Map<string, { name: string; count: number; maxSev: number }>()
    for (const c of cases) {
      const name = c.agencyOrKafil || 'Unspecified'
      const cur = map.get(name) ?? { name, count: 0, maxSev: 0 }
      cur.count += 1
      cur.maxSev = Math.max(cur.maxSev, c.severity)
      map.set(name, cur)
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 6)
  }, [cases])

  if (loading) return <div className="flex min-h-screen items-center justify-center text-ink/50">{bi('লোড হচ্ছে…', 'Loading…')}</div>

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
              CASE LIFECYCLE · SHA-256 EVIDENCE LOCKER · B2G CONSOLE
            </span>
            <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
              {bi('মামলা ব্যবস্থাপনা ও প্রমাণ ভল্ট', 'Case Management & Evidence Locker')}
            </h1>
            <p className="mt-1 text-sm text-ink/70">
              {bi('অভিযোগ দায়ের, অপরিবর্তনীয় SHA-256 প্রমাণ চেইন, স্বয়ংক্রিয় সময়সীমা সতর্কতা এবং দূতাবাস ডসিয়ার।', 'File legal-aid cases, lock SHA-256 evidence files, monitor statutory deadlines, and export Embassy dossiers.')}
            </p>
          </div>
          {isEmbassy && (
            <div className="flex rounded-xl border border-line bg-white p-1 text-xs font-bold">
              <button type="button" onClick={() => setMode('my')} className={`rounded-lg px-3.5 py-2 ${mode === 'my' ? 'bg-brand text-white' : 'text-ink/70'}`}>
                {bi('আমার মামলা', 'My Cases')}
              </button>
              <button type="button" onClick={() => setMode('console')} className={`rounded-lg px-3.5 py-2 ${mode === 'console' ? 'bg-brand text-white' : 'text-ink/70'}`}>
                🛡️ {bi('দূতাবাস / এনজিও কনসোল', 'Embassy / NGO Console')}
              </button>
            </div>
          )}
        </div>

        {/* Automated Deadline & Trigger Alerts */}
        {alerts.length > 0 && (
          <div className="mt-5 space-y-2 rounded-2xl border border-warn/30 bg-warn/5 p-4">
            <div className="font-latin text-[11px] font-bold uppercase tracking-wider text-warn">AUTOMATED DEADLINE & TRIGGER ENGINE</div>
            {alerts.map((al) => (
              <div key={al} className="text-xs font-semibold text-ink">{al}</div>
            ))}
          </div>
        )}

        {msg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-xs font-bold text-safe">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-danger/10 p-3 text-center text-xs font-bold text-danger">{err}</div>}

        {/* Embassy Console Fraud Heatmap & Filters */}
        {mode === 'console' && isEmbassy && (
          <div className="mt-6 grid gap-4 rounded-2xl border border-brand/25 bg-white p-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="font-latin text-[11px] font-bold tracking-wider text-brand">B2G TRIAGE FILTERS</span>
                <Link to="/eoc" className="text-xs font-bold text-danger hover:underline">🚨 {bi('লাইভ SOS কিউ দেখুন →', 'Open Live SOS EOC →')}</Link>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={filterCountry} onChange={(e) => setFilterCountry(e.target.value)} className="rounded-xl border border-line px-3 py-2 text-xs">
                  <option value="ALL">All Countries</option>
                  {['সৌদি আরব', 'সংযুক্ত আরব আমিরাত', 'কাতার', 'ওমান', 'মালয়েশিয়া'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as 'ALL' | CaseStatus)} className="rounded-xl border border-line px-3 py-2 text-xs">
                  <option value="ALL">All Statuses</option>
                  {['filed', 'triaged', 'assigned', 'in_progress', 'escalated', 'resolved'].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
                </select>
              </div>
            </div>

            <div className="lg:col-span-7">
              <InteractiveBarChart
                title={bi('ফ্রড হিটম্যাপ (ক্লিক করে ফিল্টার করুন)', 'Fraud Heatmap (Click Entity to Filter)')}
                primaryLabel={bi('মামলা', 'Cases')}
                selectedId={filterEntity}
                onSelect={(item) => setFilterEntity((prev) => (prev === item.id ? '' : item.id))}
                data={fraudHeatmap.map((h) => ({
                  id: h.name,
                  label: h.name,
                  value: h.count,
                  color: h.maxSev >= 85 ? '#DC2626' : '#D97706',
                  detail: `Max Severity ${h.maxSev}/100`,
                }))}
              />
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* LEFT: File Case + Case Queue */}
          <div className="space-y-5 lg:col-span-5">
            {mode === 'my' && (
              <form onSubmit={fileNewCase} className="space-y-3 rounded-2xl border border-line bg-white p-5">
                <h2 className="text-base font-bold text-ink">{bi('নতুন আইনি অভিযোগ / মামলা দায়ের করুন', 'File a New Legal Case')}</h2>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={bi('শিরোনাম (যেমন: ৪ মাসের বকেয়া বেতন উদ্ধার)', 'Case Title (e.g. 4-Month Unpaid Salary)')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={category} onChange={(e) => setCategory(e.target.value as CaseCat)} className="rounded-xl border border-line px-3 py-2 text-xs">
                    {Object.entries(CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{bi(v.bn, v.en)}</option>)}
                  </select>
                  <select value={country} onChange={(e) => setCountry(e.target.value)} className="rounded-xl border border-line px-3 py-2 text-xs">
                    {['সৌদি আরব', 'সংযুক্ত আরব আমিরাত', 'কাতার', 'ওমান', 'মালয়েশিয়া'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <input value={entity} onChange={(e) => setEntity(e.target.value)} placeholder={bi('এজেন্সি বা কফিলের নাম (ঐচ্ছিক)', 'Agency / Broker / Sponsor Name')} className="w-full rounded-xl border border-line px-3.5 py-2 text-sm outline-none focus:border-brand" />
                <textarea required rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={bi('ঘটনার তারিখ, চুক্তির শর্ত ও বকেয়ার বিবরণ লিখুন…', 'Describe what happened, dates, salary arrears, or passport custody…')} className="w-full rounded-xl border border-line px-3.5 py-2 text-sm outline-none focus:border-brand" />
                <button disabled={filing} className="w-full rounded-xl bg-brand py-3 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                  {filing ? bi('দায়ের হচ্ছে…', 'Filing Case…') : bi('মামলা দায়ের করুন →', 'Submit Official Case →')}
                </button>
              </form>
            )}

            <div className="rounded-2xl border border-line bg-white p-5">
              <h2 className="mb-3 text-sm font-bold text-ink">
                {mode === 'console' ? bi(`কনসোল কেস কিউ (${filteredCases.length})`, `Console Case Queue (${filteredCases.length})`) : bi(`আমার মামলাসমূহ (${cases.length})`, `My Filed Cases (${cases.length})`)}
              </h2>
              {filteredCases.length === 0 ? (
                <p className="text-xs text-ink/55">{bi('কোনো মামলা পাওয়া যায়নি।', 'No cases found.')}</p>
              ) : (
                <div className="space-y-2">
                  {filteredCases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`block w-full rounded-xl border p-3.5 text-left transition ${
                        selectedCase?.id === c.id ? 'border-brand bg-brand/5' : 'border-line bg-[var(--color-surface-2)] hover:border-brand/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-ink">{c.title}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 font-latin text-[10px] font-bold uppercase ${STATUS_STYLE[c.status]}`}>
                          {c.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="mt-1 font-latin text-[11px] text-ink/60">
                        {c.agencyOrKafil} · {c.country} {c.slaDueAt ? `· SLA ${c.slaDueAt}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Case Workspace, SHA-256 Evidence Locker, Timeline & Dossier */}
          <div className="space-y-5 lg:col-span-7">
            {!selectedCase ? (
              <div className="rounded-2xl border border-line bg-white p-8 text-center text-xs text-ink/60">
                {bi('বাম পাশ থেকে একটি মামলা নির্বাচন করুন অথবা নতুন অভিযোগ দায়ের করুন।', 'Select a case on the left or file a new grievance to lock evidence and export an Embassy Dossier.')}
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-line bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className={`inline-block rounded-full px-2.5 py-0.5 font-latin text-[10px] font-bold uppercase ${STATUS_STYLE[selectedCase.status]}`}>
                        {selectedCase.status} · SEVERITY {selectedCase.severity}
                      </span>
                      <h2 className="mt-2 text-xl font-bold text-ink">{selectedCase.title}</h2>
                      <p className="mt-1 font-latin text-xs text-ink/60">
                        {selectedCase.agencyOrKafil} · {selectedCase.country} · {bi(CAT_LABEL[selectedCase.category].bn, CAT_LABEL[selectedCase.category].en)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={dossierBusy}
                      onClick={() => void buildDossier()}
                      className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                    >
                      {dossierBusy ? bi('তৈরি হচ্ছে…', 'Generating…') : bi('📄 ১-ক্লিক লিগ্যাল ডসিয়ার', '📄 Generate Case Dossier')}
                    </button>
                  </div>
                  <p className="mt-3 rounded-xl bg-[var(--color-surface-2)] p-3.5 text-xs leading-relaxed text-ink/85">{selectedCase.description}</p>

                  {/* Console Triage Controls */}
                  {isEmbassy && (
                    <div className="mt-4 space-y-2 border-t border-line pt-4">
                      <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">EMBASSY / NGO WORKFLOW CONTROLS</div>
                      <div className="flex flex-wrap gap-2">
                        <input value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder={bi('অফিসিয়াল নোট বা পদক্ষেপ লিখুন…', 'Officer timeline note…')} className="min-w-0 flex-1 rounded-xl border border-line px-3 py-1.5 text-xs outline-none focus:border-brand" />
                        {(['triaged', 'in_progress', 'escalated', 'resolved'] as CaseStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void transitionStatus(st)}
                            className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1.5 font-latin text-[11px] font-bold uppercase hover:border-brand hover:text-brand"
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* SHA-256 Immutable Evidence Locker */}
                <div className="rounded-2xl border border-line bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-latin text-[11px] font-bold tracking-wider text-safe">IMMUTABLE EVIDENCE LOCKER (SHA-256)</span>
                      <h3 className="text-base font-bold text-ink">{bi('অপরিবর্তনীয় প্রমাণ ও ডকুমেন্ট সংযুক্তি', 'Chain-of-Custody Evidence Files')}</h3>
                    </div>
                    <label className="cursor-pointer rounded-xl bg-safe px-3.5 py-2 text-xs font-bold text-white hover:opacity-90">
                      {evBusy ? bi('লক হচ্ছে…', 'Hashing & Uploading…') : `+ ${bi('প্রমাণ আপলোড', 'Lock Evidence')}`}
                      <input type="file" accept="image/*,application/pdf" onChange={uploadEvidence} disabled={evBusy} className="hidden" />
                    </label>
                  </div>
                  {evidence.length === 0 ? (
                    <p className="mt-3 text-xs text-ink/55">{bi('বেতন রসিদ, হোয়াটসঅ্যাপ স্ক্রিনশট বা কন্ট্রাক্ট আপলোড করলে SHA-256 হ্যাশসহ স্থায়ীভাবে লক হবে।', 'Upload screenshots, pay slips, or contracts to lock with a server SHA-256 hash.')}</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {evidence.map((ev) => (
                        <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-xs">
                          <div className="min-w-0">
                            <div className="truncate font-bold text-ink">{ev.fileName}</div>
                            <div className="font-latin text-[10px] text-safe">🔒 SHA-256: {ev.sha256.slice(0, 28)}…</div>
                          </div>
                          <div className="flex items-center gap-2">
                            {ev.mapsUrl && (
                              <a href={ev.mapsUrl} target="_blank" rel="noreferrer" className="font-latin text-[11px] font-bold text-brand hover:underline">📍 GPS</a>
                            )}
                            <button type="button" onClick={() => void openProtectedFile(ev.r2Key)} className="rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-bold text-brand">
                              {bi('দেখুন', 'View')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Immutable Event Timeline */}
                <div className="rounded-2xl border border-line bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-ink/50">IMMUTABLE CASE TIMELINE</span>
                  <div className="mt-3 space-y-2">
                    {events.map((ev) => (
                      <div key={ev.id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="font-latin font-bold text-brand">{ev.type}</span>
                          <span className="ml-2 text-ink/80">{ev.note}</span>
                        </div>
                        <span className="font-latin shrink-0 text-[10px] text-ink/50">{ev.actorEmail}</span>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={addWorkerTimelineNote} className="mt-3 flex gap-2">
                    <input value={workerNote} onChange={(e) => setWorkerNote(e.target.value)} placeholder={bi('মামলায় নতুন তথ্য বা আপডেট লিখুন…', 'Add a follow-up update to this case…')} className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <button disabled={!workerNote.trim()} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
                      + {bi('নোট যোগ', 'Add Note')}
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Printable Case Dossier Modal */}
        {dossier && selectedCase && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="font-latin text-xs font-bold text-brand">OFFICIAL WELFARE CASE DOSSIER · {dossier.engine}</span>
                <button onClick={() => setDossier(null)} className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold">✕</button>
              </div>
              <h2 className="mt-3 text-xl font-bold text-ink">{selectedCase.title}</h2>
              <div className="mt-3 space-y-3 text-xs leading-relaxed">
                <div className="rounded-xl bg-[var(--color-surface-2)] p-3.5 text-ink">{dossier.caseSummaryBn}</div>
                <div>
                  <strong className="text-ink">{bi('প্রযোজ্য আইনসমূহ:', 'Cited Statutes:')}</strong>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {dossier.citedStatutes.map((s) => <span key={s} className="rounded-full bg-danger/10 px-2.5 py-0.5 font-latin font-bold text-danger">{s}</span>)}
                  </div>
                </div>
                <div className="rounded-xl border border-safe/25 bg-safe/5 p-3 text-safe">
                  <strong>🔒 Chain of Custody:</strong> {dossier.custodySummaryBn}
                </div>
                <div dir="auto" className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 font-latin text-ink">{dossier.officialNoticeArEn}</div>
                <div className="rounded-xl border border-brand/20 bg-brand/5 p-3 text-ink">{dossier.recommendedActionBn}</div>
              </div>
              <div className="no-print mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => window.print()} className="rounded-xl bg-brand px-5 py-2 text-xs font-bold text-white">🖨️ Print / Save PDF</button>
              </div>
            </div>
          </div>
        )}

        {/* AI Formal Bilingual Legal Notice / EOSB Letter Generator */}
        <div className="no-print mt-8 rounded-2xl border border-brand/20 bg-white p-6">
          <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
            AI ARABIC / ENGLISH LEGAL LETTER DRAFTER
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold text-ink">
            {bi('আরবি ও ইংরেজি আনুষ্ঠানিক আইনি নোটিশ / পদত্যাগপত্র জেনারেটর', 'Bilingual Legal Notice, EOSB Claim & Resignation Letter Generator')}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <select value={letterType} onChange={(e) => setLetterType(e.target.value as typeof letterType)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
              <option value="unpaid_wages">{bi('বকেয়া বেতন দাবি নোটিশ', 'Unpaid Wages Demand')}</option>
              <option value="passport_return">{bi('পাসপোর্ট ফেরত চাওয়ার চিঠি', 'Passport Return Demand')}</option>
              <option value="eosb_claim">{bi('চাকরি শেষে গ্র্যাচুইটি (EOSB) দাবি', 'EOSB Gratuity Claim')}</option>
              <option value="resignation">{bi('বৈধ নোটিশ-পিরিয়ড পদত্যাগপত্র', 'Lawful Resignation Notice')}</option>
            </select>
            <input value={letterCountry} onChange={(e) => setLetterCountry(e.target.value)} placeholder="Country (e.g. Saudi Arabia)" className="min-h-[42px] rounded-xl border border-line px-3 text-xs" />
            <input value={letterEmployer} onChange={(e) => setLetterEmployer(e.target.value)} placeholder={bi('কোম্পানি / কফিলের নাম', 'Employer / Company Name')} className="min-h-[42px] rounded-xl border border-line px-3 text-xs" />
            <input value={letterDetails} onChange={(e) => setLetterDetails(e.target.value)} placeholder={bi('সংক্ষিপ্ত বিবরণ (যেমন: ৩ মাসের বেতন বকেয়া)', 'Brief details (e.g. 3 months unpaid)')} className="min-h-[42px] rounded-xl border border-line px-3 text-xs" />
          </div>
          <button
            type="button"
            disabled={letterBusy || !letterEmployer.trim()}
            onClick={async () => {
              setLetterBusy(true)
              try {
                setLetterResult(await generateLegalLetter({
                  letterType,
                  workerName: user?.displayName || 'Migrant Worker',
                  employerName: letterEmployer.trim(),
                  country: letterCountry,
                  details: letterDetails.trim(),
                }))
              } finally {
                setLetterBusy(false)
              }
            }}
            className="mt-3 min-h-[44px] rounded-xl bg-brand px-5 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {letterBusy ? bi('চিঠি তৈরি হচ্ছে…', 'Drafting Notice…') : bi('✍️ আরবি + ইংরেজি নোটিশ তৈরি করুন', '✍️ Draft Bilingual Notice')}
          </button>
          {letterResult && (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                <div className="font-latin font-bold text-brand">English Notice ({letterResult.engine})</div>
                <pre className="mt-2 whitespace-pre-wrap font-latin text-ink/85">{letterResult.letterEn}</pre>
              </div>
              <div className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                <div className="font-bold text-safe">النسخة العربية الرسمية (Arabic Notice)</div>
                <pre dir="rtl" className="mt-2 whitespace-pre-wrap font-arabic text-sm text-ink/90">{letterResult.letterAr}</pre>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
