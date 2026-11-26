import { useEffect, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import {
  collection, getDocs, query, where, addDoc, updateDoc, doc,
  arrayUnion, serverTimestamp, onSnapshot,
} from 'firebase/firestore'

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

function genCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

export default function Family() {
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
  }, [user])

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
      setLinkCode(''); setMsg('লিংক হয়েছে! এখন থেকে ট্র্যাক করতে পারবেন')
    } catch { setMsg('লিংক করতে ব্যর্থ') }
    setBusy(false)
  }

  return (
    <div className="min-h-screen">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-brand">পরিবার ট্র্যাকিং</h1>
        <p className="mt-2 text-ink/70">আপনার প্রিয়জনদের বর্তমান অবস্থা, মাসিক চেক-ইন ও SOS আপডেট।</p>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center font-medium text-warn">চালিয়ে যেতে লগইন করুন</div>
        ) : (
          <>
            <div className="mt-6 flex gap-2">
              {([['track', 'ট্র্যাক করুন'], ['add', 'প্রিয়জন যোগ করুন']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`rounded-xl px-5 py-2.5 text-sm font-bold ${tab === k ? 'bg-brand text-white' : 'bg-white border border-line text-ink/70'}`}>
                  {l}
                </button>
              ))}
            </div>

            {msg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-sm font-bold text-safe">{msg}</div>}

            {tab === 'add' ? (
              <div className="mt-6 space-y-4">
                <form onSubmit={addWorker} className="rounded-2xl border border-line bg-white p-6 space-y-4">
                  <h2 className="font-bold text-ink">আপনি নিজে প্রবাসী? নিজেকে যোগ করুন</h2>
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="আপনার নাম"
                    className="w-full rounded-lg border border-line px-4 py-2.5 outline-none focus:border-brand" />
                  <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="দেশ (যেমন: সৌদি আরব)"
                    className="w-full rounded-lg border border-line px-4 py-2.5 outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-brand py-3 font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                    {busy ? 'যোগ হচ্ছে…' : 'যোগ করুন'}
                  </button>
                </form>
                <form onSubmit={linkByCode} className="rounded-2xl border border-line bg-white p-6 space-y-4">
                  <h2 className="font-bold text-ink">পরিবারের সদস্য? লিংক কোড দিয়ে যুক্ত হন</h2>
                  <input required value={linkCode} onChange={(e) => setLinkCode(e.target.value.toUpperCase())} placeholder="লিংক কোড (যেমন: AB12CD)"
                    className="w-full rounded-lg border border-line px-4 py-2.5 font-latin text-center text-lg tracking-widest outline-none focus:border-brand" />
                  <button disabled={busy} className="w-full rounded-xl bg-safe py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
                    {busy ? 'লিংক হচ্ছে…' : 'লিংক করুন'}
                  </button>
                </form>
              </div>
            ) : !loaded ? (
              <p className="mt-8 text-center text-ink/50">লোড হচ্ছে…</p>
            ) : workers.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-line bg-white p-8 text-center">
                <p className="text-lg font-medium text-ink">এখনো কোনো প্রিয়জন যুক্ত হয়নি</p>
                <p className="mt-2 text-sm text-ink/60">"প্রিয়জন যোগ করুন" ট্যাবে গিয়ে নিজেকে যোগ করুন, তারপর লিংক কোড পরিবারকে দিন।</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {workers.map((w) => {
                  const s = statusStyle[w.status] ?? statusStyle.safe
                  const activeSos = incidents[w.id]?.length ?? 0
                  const lc = w.lastCheckIn as { toDate?: () => Date } | undefined
                  return (
                    <div key={w.id} className={`rounded-2xl border bg-white p-5 ${activeSos ? 'border-danger/50' : 'border-line'}`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-lg font-bold text-ink">{w.name}</div>
                          <div className="text-sm text-ink/60">
                            {w.country}
                            {lc?.toDate ? ` · শেষ চেক-ইন: ${lc.toDate().toLocaleDateString('bn-BD')}` : ''}
                          </div>
                          {w.ownerId === user.uid && w.linkCode && (
                            <div className="mt-1 font-latin text-xs font-bold tracking-widest text-brand">লিংক কোড: {w.linkCode}</div>
                          )}
                        </div>
                        <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${s.cls}`}>{s.label}</span>
                      </div>
                      {activeSos > 0 && (
                        <div className="mt-3 rounded-lg bg-danger/10 p-3 text-sm font-bold text-danger">
                          ⚠️ {activeSos}টি সক্রিয় SOS — জরুরি সাহায্য চলছে
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
