import { useEffect, useState } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, query, orderBy, limit, onSnapshot, updateDoc, doc, serverTimestamp } from 'firebase/firestore'
import { usePageSeo } from '../lib/seo'

interface Incident {
  id: string
  workerName: string
  country: string
  severity: number
  status: string
  location?: string
  mapsUrl?: string | null
  createdAt?: { toDate?: () => Date }
}

function severityColor(score: number) {
  if (score >= 75) return 'text-danger'
  if (score >= 40) return 'text-warn'
  return 'text-safe'
}

const statusBn: Record<string, string> = { active: 'সক্রিয়', acknowledged: 'গৃহীত', resolved: 'সমাধান' }

export default function Eoc() {
  usePageSeo('দূতাবাস জরুরি সেবা কেন্দ্র (EOC)', 'সক্রিয় GPS SOS ঘটনা, তীব্রতা স্কোর এবং ১-ক্লিক প্রিন্টযোগ্য রেসকিউ ডসিয়ার ড্যাশবোর্ড।', '/eoc')
  const { user, loading } = useAuth()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loaded, setLoaded] = useState(false)
  const [denied, setDenied] = useState(false)
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('all')
  const [dossier, setDossier] = useState<Incident | null>(null)

  useEffect(() => {
    if (loading || !user) return
    const unsub = onSnapshot(
      query(collection(db, 'sosIncidents'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        setIncidents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Incident)))
        setLoaded(true)
      },
      () => { setDenied(true); setLoaded(true) },
    )
    return unsub
  }, [user, loading])

  async function setStatus(id: string, status: string) {
    try { await updateDoc(doc(db, 'sosIncidents', id), { status, updatedAt: serverTimestamp() }) }
    catch { /* not embassy */ }
  }

  const filtered = incidents.filter((i) => filter === 'all' || i.status === filter)
  const activeCount = incidents.filter((i) => i.status === 'active').length
  const ackCount = incidents.filter((i) => i.status === 'acknowledged').length
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <span className="font-latin inline-block rounded-full bg-danger/10 px-3 py-1 text-xs font-bold text-danger">
          EMBASSY EMERGENCY OPERATIONS CENTER
        </span>
        <h1 className="mt-2 text-3xl font-bold text-brand">জরুরি সেবা কেন্দ্র (EOC)</h1>
        <p className="mt-1 text-sm text-ink/70">সক্রিয় SOS ঘটনা, দূতাবাস ও নিয়ন্ত্রণ কক্ষের জন্য রেসকিউ ডসিয়ার ড্যাশবোর্ড।</p>

        {loading ? (
          <p className="mt-8 text-center text-ink/50">লোড হচ্ছে…</p>
        ) : denied ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center">
            <p className="font-bold text-warn">এই সেকশনটি কেবল দূতাবাস ও অনুমোদিত অ্যাকাউন্টের জন্য</p>
            <p className="mt-2 text-sm text-ink/60">নিয়ন্ত্রক অ্যাক্সেসের জন্য embassy বা admin রোল প্রয়োজন।</p>
          </div>
        ) : !loaded ? (
          <p className="mt-8 text-center text-ink/50">লোড হচ্ছে…</p>
        ) : (
          <>
            {/* KPI Bar */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-2xl font-extrabold text-danger">{activeCount}</div>
                <div className="text-xs text-ink/60">সক্রিয় SOS</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-2xl font-extrabold text-warn">{ackCount}</div>
                <div className="text-xs text-ink/60">গৃহীত (চলমান)</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4 text-center">
                <div className="font-latin text-2xl font-extrabold text-safe">{resolvedCount}</div>
                <div className="text-xs text-ink/60">সমাধানকৃত</div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="mt-6 flex flex-wrap gap-2">
              {([['all', 'সব ঘটনা'], ['active', 'সক্রিয়'], ['acknowledged', 'গৃহীত'], ['resolved', 'সমাধান']] as const).map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    filter === k ? 'bg-brand text-white' : 'border border-line bg-white text-ink/70 hover:border-brand/40'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-line bg-white p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-safe/10 text-xl font-bold text-safe">✓</div>
                <p className="mt-3 font-bold text-ink">এই ফিল্টারে কোনো জরুরি ঘটনা নেই</p>
                <p className="mt-1 text-sm text-ink/60">সবাই নিরাপদে আছে; নতুন SOS এলে রিয়েল-টাইমে এখানে দেখা যাবে।</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filtered.map((i) => (
                  <div key={i.id} className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold text-ink">{i.workerName ?? 'প্রবাসী'} · {i.country ?? '—'}</div>
                        <div className="mt-0.5 text-xs text-ink/60">
                          {i.location ?? 'লোকেশন প্রক্রিয়াধীন'}
                          {i.createdAt?.toDate ? ` · ${i.createdAt.toDate().toLocaleString('bn-BD')}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-latin text-2xl font-extrabold ${severityColor(i.severity)}`}>{i.severity}</div>
                        <div className="text-[11px] text-ink/50">তীব্রতা স্কোর</div>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${i.status === 'active' ? 'bg-danger/10 text-danger' : i.status === 'acknowledged' ? 'bg-warn/10 text-warn' : 'bg-safe/10 text-safe'}`}>
                        {statusBn[i.status] ?? i.status}
                      </span>
                      <button
                        onClick={() => setDossier(i)}
                        className="rounded-lg border border-brand/30 bg-brand/5 px-3.5 py-1.5 text-xs font-bold text-brand hover:bg-brand/10"
                      >
                        📄 রেসকিউ ডসিয়ার
                      </button>
                      {i.mapsUrl && (
                        <a
                          href={i.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-safe/30 bg-safe/10 px-3 py-1.5 text-xs font-bold text-safe hover:bg-safe/15"
                        >
                          📍 GPS ম্যাপ
                        </a>
                      )}
                      {i.status === 'active' && (
                        <button onClick={() => setStatus(i.id, 'acknowledged')} className="rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-dark">
                          গৃহীত চিহ্নিত করুন
                        </button>
                      )}
                      {i.status !== 'resolved' && (
                        <button onClick={() => setStatus(i.id, 'resolved')} className="rounded-lg border border-line px-3.5 py-1.5 text-xs font-bold text-ink/75 hover:bg-[var(--color-surface-2)]">
                          সমাধান চিহ্নিত
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Rescue Dossier Modal */}
        {dossier && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <span className="font-latin text-xs font-bold text-danger">EMBASSY RESCUE DOSSIER</span>
                  <h2 className="text-xl font-bold text-ink">{dossier.workerName ?? 'প্রবাসী'}</h2>
                </div>
                <button onClick={() => setDossier(null)} className="rounded-lg border border-line px-3 py-1 text-xs font-bold">✕</button>
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between"><dt className="text-ink/60">Incident ID</dt><dd className="font-latin font-bold">{dossier.id}</dd></div>
                <div className="flex justify-between"><dt className="text-ink/60">Country / Corridor</dt><dd className="font-bold">{dossier.country || 'Gulf'}</dd></div>
                <div className="flex justify-between"><dt className="text-ink/60">Severity Score</dt><dd className={`font-latin font-extrabold ${severityColor(dossier.severity)}`}>{dossier.severity} / 100</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-ink/60">Location</dt><dd className="text-right font-medium">{dossier.location ?? 'GPS Telemetry Pending'}</dd></div>
                {dossier.mapsUrl && (
                  <div className="flex justify-between"><dt className="text-ink/60">GPS Map Link</dt><dd><a href={dossier.mapsUrl} target="_blank" rel="noreferrer" className="font-latin font-bold text-brand underline">Open Google Maps ↗</a></dd></div>
                )}
                <div className="flex justify-between"><dt className="text-ink/60">Status</dt><dd className="font-bold">{statusBn[dossier.status] ?? dossier.status}</dd></div>
              </dl>
              <div className="mt-4 rounded-xl bg-[var(--color-surface-2)] p-3.5 text-xs leading-relaxed text-ink/80">
                <span className="font-bold text-brand">এস্কেলেশন প্রটোকল:</span> নিকটস্থ শ্রম উইং (Labor Wing), BMET ইমার্জেন্সি ডেস্ক (16135) এবং নিবন্ধিত পরিবারের সাথে তাৎক্ষণিক সমন্বয় করুন।
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button onClick={() => window.print()} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
                  প্রিন্ট ডসিয়ার
                </button>
                <button onClick={() => setDossier(null)} className="rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink/75">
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
