import { useEffect, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, deleteDoc, getDoc, getDocs, query, setDoc, where, addDoc, updateDoc, doc, arrayUnion, serverTimestamp, onSnapshot } from 'firebase/firestore'
import { usePageSeo } from '../lib/seo'
import { submitWelfareCheckIn, type WelfareCheckInResult } from '../lib/api'

interface Worker {
  id: string
  name: string
  country: string
  status: string
  lastCheckIn?: { toDate?: () => Date } | string
  linkCode?: string
  ownerId: string
  milestones?: Record<string, boolean>
}
interface Incident { id: string; status: string; severity?: number }

const safetyChecklist = [
  { bn: 'পাসপোর্ট সর্বদা নিজের হেফাজতে রাখুন (কফিলের কাছে নয়)', en: 'Keep your passport in your own custody (never surrender to sponsor)' },
  { bn: 'বেতন হাতে নয়, WPS ব্যাংক অ্যাকাউন্টের মাধ্যমে নিন', en: 'Receive wages through a WPS bank account, not undocumented cash' },
  { bn: 'BMET স্মার্ট কার্ড ও কন্ট্রাক্টের কপি পরিবারকে দিন', en: 'Share copies of your BMET Smart Card and contract with family' },
  { bn: 'জরুরি প্রয়োজনে লিংক কোড ও ১৬১৩৫ হেল্পলাইন সংরক্ষণ করুন', en: 'Save your Family Link Code and the 16135 helpline for emergencies' },
]

function genCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

export default function Family() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('পরিবার ও নিরাপদ অবস্থান ট্র্যাকিং', 'Family & Safe Telemetry Tracking'),
    bi('দেশে থাকা পরিবারের জন্য প্রবাসীর নিরাপদ চেক-ইন, লিংক কোড এবং তাৎক্ষণিক SOS মনিটরিং।', 'Real-time check-ins, link codes, and instant SOS alerts for migrant families.'),
    '/family',
    { noindex: true },
  )
  const { user } = useAuth()
  const [workers, setWorkers] = useState<Worker[]>([])
  const [incidents, setIncidents] = useState<Record<string, Incident[]>>({})
  const [loaded, setLoaded] = useState(false)
  const [tab, setTab] = useState<'track' | 'add'>('track')
  const [name, setName] = useState('')
  const [country, setCountry] = useState('')
  const [linkCode, setLinkCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [copiedId, setCopiedId] = useState('')
  const [welfareResults, setWelfareResults] = useState<Record<string, WelfareCheckInResult>>({})
  const [welfareBusyId, setWelfareBusyId] = useState('')

  async function toggleMilestone(w: Worker, key: string) {
    const next = { ...(w.milestones ?? {}), [key]: !w.milestones?.[key] }
    setWorkers((prev) => prev.map((item) => (item.id === w.id ? { ...item, milestones: next } : item)))
    try {
      await updateDoc(doc(db, 'workers', w.id), { milestones: next, updatedAt: serverTimestamp() })
    } catch { /* ignore */ }
  }

  async function runMonthlyWelfarePing(w: Worker, paidOnTime: boolean, holdsPassport: boolean) {
    setWelfareBusyId(w.id)
    try {
      const res = await submitWelfareCheckIn({
        workerName: w.name,
        country: w.country,
        paidOnTime,
        holdsPassport,
        safeHousing: true,
      })
      setWelfareResults((prev) => ({ ...prev, [w.id]: res }))
      const newStatus = res.status === 'CRITICAL_EOC' ? 'critical' : res.status === 'ANOMALY_ALERT' ? 'attention' : 'safe'
      await updateDoc(doc(db, 'workers', w.id), { status: newStatus, lastCheckIn: serverTimestamp() }).catch(() => {})
      setWorkers((prev) => prev.map((item) => (item.id === w.id ? { ...item, status: newStatus } : item)))
    } finally {
      setWelfareBusyId('')
    }
  }

  const statusStyle: Record<string, { label: string; cls: string }> = {
    safe: { label: bi('সব ঠিক আছে', 'All Safe'), cls: 'bg-safe/10 text-safe' },
    attention: { label: bi('খোঁজ দরকার', 'Needs Check'), cls: 'bg-warn/10 text-warn' },
    critical: { label: bi('জরুরি', 'Critical'), cls: 'bg-danger/10 text-danger' },
  }

  useEffect(() => {
    if (!user) return
    const unsubs: (() => void)[] = []
    const load = async () => {
      try {
        const [mine, linked] = await Promise.all([
          getDocs(query(collection(db, 'workers'), where('ownerId', '==', user.uid))),
          getDocs(query(collection(db, 'workers'), where('familyIds', 'array-contains', user.uid))),
        ])
        const map = new Map<string, Worker>()
        for (const d of [...mine.docs, ...linked.docs]) map.set(d.id, { id: d.id, ...d.data() } as Worker)
        const list = [...map.values()]
        setWorkers(list)
        setLoaded(true)
        for (const w of list) {
          unsubs.push(onSnapshot(
            query(collection(db, 'sosIncidents'), where('ownerId', '==', w.ownerId), where('status', '==', 'active')),
            (snap) => setIncidents((prev) => ({ ...prev, [w.id]: snap.docs.map((d) => ({ id: d.id, ...d.data() } as Incident)) })),
            () => {},
          ))
        }
      } catch { setLoaded(true) }
    }
    load()
    return () => unsubs.forEach((u) => u())
  }, [user, tab])

  async function addWorker(e: FormEvent) {
    e.preventDefault()
    if (!user || !name.trim()) return
    setBusy(true); setMsg('')
    const code = genCode()
    try {
      const ref = await addDoc(collection(db, 'workers'), {
        ownerId: user.uid, name: name.trim(), country: country.trim() || 'Gulf',
        status: 'safe', familyIds: [], linkCode: code,
        lastCheckIn: serverTimestamp(), createdAt: serverTimestamp(),
      })
      await setDoc(doc(db, 'workerCodes', code), {
        workerId: ref.id,
        ownerId: user.uid,
        name: name.trim(),
        createdAt: serverTimestamp(),
      })
      setName(''); setCountry(''); setTab('track'); setMsg(bi('প্রিয়জন যোগ হয়েছে!', 'Worker profile added!'))
    } catch { setMsg(bi('যোগ করতে ব্যর্থ - আবার চেষ্টা করুন', 'Failed to add - please try again')) }
    setBusy(false)
  }

  async function linkByCode(e: FormEvent) {
    e.preventDefault()
    if (!user || !linkCode.trim()) return
    setBusy(true); setMsg('')
    const code = linkCode.trim().toUpperCase()
    try {
      const codeSnap = await getDoc(doc(db, 'workerCodes', code)).catch(() => null)
      let workerId = codeSnap?.exists() ? String(codeSnap.data().workerId ?? '') : ''
      if (!workerId) {
        const snap = await getDocs(query(collection(db, 'workers'), where('linkCode', '==', code))).catch(() => null)
        if (snap && !snap.empty) workerId = snap.docs[0].id
      }
      if (!workerId) { setMsg(bi('কোড পাওয়া যায়নি', 'Link code not found')); setBusy(false); return }
      await updateDoc(doc(db, 'workers', workerId), { familyIds: arrayUnion(user.uid), updatedAt: serverTimestamp() })
      setLinkCode(''); setTab('track'); setMsg(bi('লিংক হয়েছে! এখন থেকে ট্র্যাক করতে পারবেন', 'Linked! You can now track status'))
    } catch { setMsg(bi('লিংক করতে ব্যর্থ', 'Failed to link')) }
    setBusy(false)
  }

  async function removeWorker(w: Worker) {
    if (!user || w.ownerId !== user.uid) return
    try {
      await deleteDoc(doc(db, 'workers', w.id))
      if (w.linkCode) await deleteDoc(doc(db, 'workerCodes', w.linkCode)).catch(() => {})
      setWorkers((prev) => prev.filter((x) => x.id !== w.id))
      setMsg(bi('প্রোফাইল সরানো হয়েছে', 'Worker removed'))
    } catch {
      setMsg(bi('সরানো যায়নি', 'Failed to remove'))
    }
  }

  async function checkInSafe(workerId: string) {
    try {
      await updateDoc(doc(db, 'workers', workerId), { lastCheckIn: serverTimestamp(), status: 'safe', updatedAt: serverTimestamp() })
      setWorkers((prev) => prev.map((w) => (w.id === workerId ? { ...w, status: 'safe' } : w)))
      setMsg(bi('নিরাপদ চেক-ইন আপডেট হয়েছে', 'Safe check-in updated'))
    } catch {
      setMsg(bi('চেক-ইন আপডেট করা যায়নি', 'Failed to update check-in'))
    }
  }

  function copyCode(id: string, code: string) {
    navigator.clipboard?.writeText(code)
    setCopiedId(id)
    setTimeout(() => setCopiedId(''), 2000)
  }

  const totalSos = Object.values(incidents).reduce((acc, arr) => acc + arr.length, 0)
  const safeCount = workers.filter((w) => (w.status ?? 'safe') === 'safe').length

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
          24/7 WELFARE TELEMETRY
        </span>
        <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">{bi('পরিবার ও নিরাপদ অবস্থান ট্র্যাকিং', 'Family & Safe Telemetry Tracking')}</h1>
        <p className="mt-1 text-sm text-ink/70">{bi('প্রবাসীর মাসিক চেক-ইন, বর্তমান অবস্থা ও তাৎক্ষণিক SOS আপডেট।', 'Monthly check-ins, safety status, and instant SOS alerts for migrant families.')}</p>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center font-medium text-warn">{bi('চালিয়ে যেতে লগইন করুন', 'Please login to continue')}</div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className="font-latin text-xl font-extrabold text-brand sm:text-2xl">{workers.length}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('যুক্ত প্রবাসী', 'Linked Workers')}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className="font-latin text-xl font-extrabold text-safe sm:text-2xl">{safeCount}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('নিরাপদ অবস্থা', 'Safe Status')}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className={`font-latin text-xl font-extrabold sm:text-2xl ${totalSos > 0 ? 'text-danger' : 'text-ink/50'}`}>{totalSos}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('সক্রিয় SOS', 'Active SOS')}</div>
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              {([['track', bi('ট্র্যাক করুন', 'Track Status')], ['add', bi('প্রিয়জন যোগ / লিংক করুন', 'Add / Link Worker')]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`min-h-[48px] rounded-xl px-5 py-2.5 text-sm font-bold transition ${tab === k ? 'bg-brand text-white shadow-xs' : 'border border-line bg-[var(--color-surface-2)] text-ink hover:border-brand/40'}`}>
                  {l}
                </button>
              ))}
            </div>

            {msg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-sm font-bold text-safe">{msg}</div>}

            {tab === 'add' ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <form onSubmit={addWorker} className="space-y-4 rounded-2xl border border-line bg-white p-6">
                  <h2 className="font-bold text-ink">{bi('আপনি নিজে প্রবাসী? প্রোফাইল তৈরি করুন', 'Are you a migrant worker? Add your profile')}</h2>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={bi('আপনার পূর্ণ নাম', 'Your full name')}
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
                  <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder={bi('দেশ (যেমন: সৌদি আরব)', 'Country (e.g. Saudi Arabia)')}
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                    {busy ? bi('যোগ হচ্ছে…', 'Adding…') : bi('প্রোফাইল যোগ করুন', 'Add Profile')}
                  </button>
                </form>
                <form onSubmit={linkByCode} className="space-y-4 rounded-2xl border border-line bg-white p-6">
                  <h2 className="font-bold text-ink">{bi('পরিবারের সদস্য? লিংক কোড দিয়ে যুক্ত হন', 'Family member? Link using code')}</h2>
                  <input required value={linkCode} onChange={(e) => setLinkCode(e.target.value.toUpperCase())} placeholder={bi('লিংক কোড (যেমন: AB12CD)', 'Link Code (e.g. AB12CD)')}
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-center font-latin text-lg tracking-widest outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-safe py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
                    {busy ? bi('লিংক হচ্ছে…', 'Linking…') : bi('লিংক করুন', 'Link Account')}
                  </button>
                </form>
              </div>
            ) : !loaded ? (
              <p className="mt-8 text-center text-ink/50">{bi('লোড হচ্ছে…', 'Loading…')}</p>
            ) : workers.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-line bg-white p-8 text-center">
                <p className="text-lg font-bold text-ink">{bi('এখনো কোনো প্রিয়জন যুক্ত হয়নি', 'No linked workers yet')}</p>
                <p className="mt-2 text-sm text-ink/60">{bi('“প্রিয়জন যোগ / লিংক করুন” ট্যাবে গিয়ে নিজেকে যোগ করুন এবং লিংক কোড পরিবারকে দিন।', 'Open "Add / Link Worker" to register yourself and share the Link Code with your family.')}</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {workers.map((w) => {
                  const s = statusStyle[w.status] ?? statusStyle.safe
                  const activeSos = incidents[w.id]?.length ?? 0
                  const lc = w.lastCheckIn as { toDate?: () => Date } | undefined
                  return (
                    <div key={w.id} className={`rounded-2xl border bg-white p-5 ${activeSos ? 'border-danger/50' : 'border-line'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-lg font-bold text-ink">{w.name}</div>
                          <div className="text-sm text-ink/60">
                            {w.country}
                            {lc?.toDate ? ` · ${bi('শেষ চেক-ইন:', 'Last check-in:')} ${lc.toDate().toLocaleDateString('bn-BD')}` : ''}
                          </div>
                          {w.ownerId === user.uid && w.linkCode && (
                            <div className="mt-2 flex items-center gap-2">
                              <span className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 font-latin text-xs font-bold tracking-widest text-brand">
                                CODE: {w.linkCode}
                              </span>
                              <button
                                onClick={() => copyCode(w.id, w.linkCode!)}
                                className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink/70 hover:text-brand"
                              >
                                {copiedId === w.id ? bi('কপি হয়েছে', 'Copied') : bi('কপি', 'Copy')}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${s.cls}`}>{s.label}</span>
                          {w.ownerId === user.uid && (
                            <>
                              <button
                                onClick={() => checkInSafe(w.id)}
                                className="rounded-lg bg-safe px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                              >
                                {bi('আমি নিরাপদ আছি', 'I Am Safe')}
                              </button>
                              <button
                                onClick={() => void removeWorker(w)}
                                className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-danger/10"
                                title="Delete"
                              >
                                {bi('মুছুন', 'Delete')}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {activeSos > 0 && (
                        <div className="mt-3 rounded-xl bg-danger/10 p-3 text-sm font-bold text-danger">
                          {bi(`${activeSos}টি সক্রিয় SOS - দূতাবাসে জরুরি ডসিয়ার পাঠানো হয়েছে`, `${activeSos} Active SOS - Emergency dossier dispatched to Embassy`)}
                        </div>
                      )}

                      {/* Family Safe-Landing & 4-Stage Milestone Tracker */}
                      <div className="mt-4 border-t border-line pt-3">
                        <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                          SAFE-LANDING &amp; POST-ARRIVAL MILESTONES
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {[
                            { k: 'landed', label: bi('নিরাপদ অবতরণ', 'Safe Landing') },
                            { k: 'medical', label: bi('মেডিকেল পাস', 'Medical Fit') },
                            { k: 'iqama', label: bi('আকামা / পারমিট', 'Iqama Issued') },
                            { k: 'firstPay', label: bi('১ম WPS বেতন', '1st WPS Salary') },
                          ].map((m) => {
                            const done = Boolean(w.milestones?.[m.k])
                            return (
                              <button
                                key={m.k}
                                type="button"
                                onClick={() => void toggleMilestone(w, m.k)}
                                className={`rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition ${
                                  done ? 'border-safe/40 bg-safe/10 text-safe' : 'border-line bg-[var(--color-surface-2)]/50 text-ink/70 hover:border-brand/40'
                                }`}
                              >
                                {done ? 'Done: ' : ''}{m.label}
                              </button>
                            )
                          })}
                        </div>

                        {/* 30-Day Automated Welfare Check-in Ping */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-surface-2)]/70 p-3 text-xs">
                          <span className="font-bold text-ink">
                            {bi('৩০-দিনের অটো ওয়েলফেয়ার চেক-ইন:', '30-Day Welfare Telemetry Check-in:')}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={welfareBusyId === w.id}
                              onClick={() => void runMonthlyWelfarePing(w, true, true)}
                              className="rounded-lg bg-safe px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                            >
                              {bi('বেতন ও পাসপোর্ট ঠিক আছে', 'Salary & Passport OK')}
                            </button>
                            <button
                              type="button"
                              disabled={welfareBusyId === w.id}
                              onClick={() => void runMonthlyWelfarePing(w, false, false)}
                              className="rounded-lg bg-danger px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                            >
                              {bi('বেতন/পাসপোর্ট সমস্যা রিপোর্ট', 'Report Wage/Passport Issue')}
                            </button>
                          </div>
                        </div>
                        {welfareResults[w.id] && (
                          <div className={`mt-2 rounded-xl border p-2.5 text-xs ${welfareResults[w.id].status === 'SAFE' ? 'border-safe/30 bg-safe/5 text-safe' : 'border-danger/30 bg-danger/5 text-danger'}`}>
                            <strong>{welfareResults[w.id].status}:</strong> {welfareResults[w.id].recommendationBn} (Next: {welfareResults[w.id].nextCheckInDue})
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {workers.length > 0 && (
              <section className="mt-6 rounded-2xl border border-brand/25 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      FAMILY WELFARE DIGEST REPORT
                    </span>
                    <h2 className="mt-0.5 text-base font-extrabold text-ink">
                      {bi('মাসিক পরিবার নিরাপত্তা ও বেতন সারসংক্ষেপ', 'Monthly Family Welfare Summary Digest')}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const summaryLines = workers.map((w) => {
                          const mDone = Object.values(w.milestones ?? {}).filter(Boolean).length
                          return `- ${w.name} (${w.country}): Status=${w.status.toUpperCase()}, Milestones=${mDone}/4`
                        })
                        const msgBody = encodeURIComponent(
                          `ProbashiShield AI Family Welfare Digest\n${summaryLines.join('\n')}\nHelpline: BMET 16135 | Live Check: https://probashi-shield.pages.dev/family`,
                        )
                        window.open(`https://wa.me/?text=${msgBody}`, '_blank', 'noopener,noreferrer')
                      }}
                      className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95"
                    >
                      {bi('WhatsApp ডাইজেস্ট পাঠান', 'Share Digest on WhatsApp')}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink hover:border-brand/40"
                    >
                      {bi('প্রিন্ট / PDF ডাইজেস্ট', 'Print / PDF Digest')}
                    </button>
                  </div>
                </div>
              </section>
            )}

            <section className="mt-6 rounded-2xl border border-line bg-white p-6">
              <h2 className="text-base font-bold text-ink">{bi('প্রবাসী নিরাপত্তা চেকলিস্ট', 'Migrant Safety Checklist')}</h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {safetyChecklist.map((item) => (
                  <li key={item.en} className="flex items-start gap-2 rounded-xl bg-[var(--color-surface-2)] p-3 text-xs font-medium text-ink/80">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-safe" aria-hidden="true" />
                    <span>{bi(item.bn, item.en)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
