import { useEffect, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, getDocs, query, where, addDoc, updateDoc, doc, arrayUnion, serverTimestamp, onSnapshot } from 'firebase/firestore'
import { usePageSeo } from '../lib/seo'

interface Worker {
  id: string
  name: string
  country: string
  status: string
  lastCheckIn?: { toDate?: () => Date } | string
  linkCode?: string
  ownerId: string
}
interface Incident { id: string; status: string; severity?: number }

const statusStyle: Record<string, { label: string; cls: string }> = {
  safe: { label: 'সব ঠিক আছে', cls: 'bg-safe/10 text-safe' },
  attention: { label: 'খোঁজ দরকার', cls: 'bg-warn/10 text-warn' },
  critical: { label: 'জরুরি', cls: 'bg-danger/10 text-danger' },
}

const safetyChecklist = [
  'পাসপোর্ট সর্বদা নিজের হেফাজতে রাখুন (কফিলের কাছে নয়)',
  'বেতন হাতে নয়, WPS ব্যাংক অ্যাকাউন্টের মাধ্যমে নিন',
  'BMET স্মার্ট কার্ড ও কন্ট্রাক্টের কপি পরিবারকে দিন',
  'জরুরি প্রয়োজনে লিংক কোড ও ১৬১৩৫ হেল্পলাইন সংরক্ষণ করুন',
]

function genCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

export default function Family() {
  usePageSeo('পরিবার ও নিরাপদ অবস্থান ট্র্যাকিং', 'দেশে থাকা পরিবারের জন্য প্রবাসীর নিরাপদ চেক-ইন, লিংক কোড এবং তাৎক্ষণিক SOS মনিটরিং।', '/family')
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
    try {
      await addDoc(collection(db, 'workers'), {
        ownerId: user.uid, name: name.trim(), country: country.trim() || 'গালফ',
        status: 'safe', familyIds: [], linkCode: genCode(),
        lastCheckIn: serverTimestamp(), createdAt: serverTimestamp(),
      })
      setName(''); setCountry(''); setTab('track'); setMsg('প্রিয়জন যোগ হয়েছে!')
    } catch { setMsg('যোগ করতে ব্যর্থ — আবার চেষ্টা করুন') }
    setBusy(false)
  }

  async function linkByCode(e: FormEvent) {
    e.preventDefault()
    if (!user || !linkCode.trim()) return
    setBusy(true); setMsg('')
    try {
      const snap = await getDocs(query(collection(db, 'workers'), where('linkCode', '==', linkCode.trim().toUpperCase())))
      if (snap.empty) { setMsg('কোড পাওয়া যায়নি'); setBusy(false); return }
      await updateDoc(doc(db, 'workers', snap.docs[0].id), { familyIds: arrayUnion(user.uid), updatedAt: serverTimestamp() })
      setLinkCode(''); setTab('track'); setMsg('লিংক হয়েছে! এখন থেকে ট্র্যাক করতে পারবেন')
    } catch { setMsg('লিংক করতে ব্যর্থ') }
    setBusy(false)
  }

  async function checkInSafe(workerId: string) {
    try {
      await updateDoc(doc(db, 'workers', workerId), { lastCheckIn: serverTimestamp(), status: 'safe', updatedAt: serverTimestamp() })
      setWorkers((prev) => prev.map((w) => (w.id === workerId ? { ...w, status: 'safe' } : w)))
      setMsg('নিরাপদ চেক-ইন আপডেট হয়েছে ✓')
    } catch {
      setMsg('চেক-ইন আপডেট করা যায়নি')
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
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <span className="font-latin inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
          24/7 WELFARE TELEMETRY
        </span>
        <h1 className="mt-2 text-3xl font-bold text-brand">পরিবার ও নিরাপদ অবস্থান ট্র্যাকিং</h1>
        <p className="mt-1 text-sm text-ink/70">প্রবাসীর মাসিক চেক-ইন, বর্তমান অবস্থা ও তাৎক্ষণিক SOS আপডেট।</p>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center font-medium text-warn">চালিয়ে যেতে লগইন করুন</div>
        ) : (
          <>
            {/* Summary Telemetry Strip */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-2xl font-extrabold text-brand">{workers.length}</div>
                <div className="text-xs text-ink/60">যুক্ত প্রবাসী</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-2xl font-extrabold text-safe">{safeCount}</div>
                <div className="text-xs text-ink/60">নিরাপদ অবস্থা</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className={`font-latin text-2xl font-extrabold ${totalSos > 0 ? 'text-danger' : 'text-ink/50'}`}>{totalSos}</div>
                <div className="text-xs text-ink/60">সক্রিয় SOS</div>
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              {([['track', 'ট্র্যাক করুন'], ['add', 'প্রিয়জন যোগ / লিংক করুন']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${tab === k ? 'bg-brand text-white shadow-xs' : 'border border-line bg-white text-ink/75 hover:border-brand/40'}`}>
                  {l}
                </button>
              ))}
            </div>

            {msg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-sm font-bold text-safe">{msg}</div>}

            {tab === 'add' ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <form onSubmit={addWorker} className="space-y-4 rounded-2xl border border-line bg-white p-6">
                  <h2 className="font-bold text-ink">আপনি নিজে প্রবাসী? প্রোফাইল তৈরি করুন</h2>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="আপনার পূর্ণ নাম"
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
                  <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="দেশ (যেমন: সৌদি আরব)"
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                    {busy ? 'যোগ হচ্ছে…' : 'প্রোফাইল যোগ করুন'}
                  </button>
                </form>
                <form onSubmit={linkByCode} className="space-y-4 rounded-2xl border border-line bg-white p-6">
                  <h2 className="font-bold text-ink">পরিবারের সদস্য? লিংক কোড দিয়ে যুক্ত হন</h2>
                  <input required value={linkCode} onChange={(e) => setLinkCode(e.target.value.toUpperCase())} placeholder="লিংক কোড (যেমন: AB12CD)"
                    className="w-full rounded-xl border border-line px-4 py-2.5 text-center font-latin text-lg tracking-widest outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-safe py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
                    {busy ? 'লিংক হচ্ছে…' : 'লিংক করুন'}
                  </button>
                </form>
              </div>
            ) : !loaded ? (
              <p className="mt-8 text-center text-ink/50">লোড হচ্ছে…</p>
            ) : workers.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-line bg-white p-8 text-center">
                <p className="text-lg font-bold text-ink">এখনো কোনো প্রিয়জন যুক্ত হয়নি</p>
                <p className="mt-2 text-sm text-ink/60">“প্রিয়জন যোগ / লিংক করুন” ট্যাবে গিয়ে নিজেকে যোগ করুন এবং লিংক কোড পরিবারকে দিন।</p>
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
                            {lc?.toDate ? ` · শেষ চেক-ইন: ${lc.toDate().toLocaleDateString('bn-BD')}` : ''}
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
                                {copiedId === w.id ? 'কপি হয়েছে ✓' : 'কপি'}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${s.cls}`}>{s.label}</span>
                          {w.ownerId === user.uid && (
                            <button
                              onClick={() => checkInSafe(w.id)}
                              className="rounded-lg bg-safe px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                            >
                              ✓ আমি নিরাপদ আছি
                            </button>
                          )}
                        </div>
                      </div>
                      {activeSos > 0 && (
                        <div className="mt-3 rounded-xl bg-danger/10 p-3 text-sm font-bold text-danger">
                          ⚠️ {activeSos}টি সক্রিয় SOS — দূতাবাসে জরুরি ডসিয়ার পাঠানো হয়েছে
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {/* Pre-departure safety checklist */}
            <section className="mt-10 rounded-2xl border border-line bg-white p-6">
              <h2 className="text-base font-bold text-ink">প্রবাসী নিরাপত্তা চেকলিস্ট</h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {safetyChecklist.map((item) => (
                  <li key={item} className="flex items-start gap-2 rounded-xl bg-[var(--color-surface-2)] p-3 text-xs font-medium text-ink/80">
                    <span className="font-bold text-safe">✓</span>
                    <span>{item}</span>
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
