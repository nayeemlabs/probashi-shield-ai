import { useEffect, useState } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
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

export default function Eoc() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('দূতাবাস জরুরি সেবা কেন্দ্র (EOC)', 'Embassy Emergency Operations Center (EOC)'),
    bi('সক্রিয় GPS SOS ঘটনা, তীব্রতা স্কোর এবং ১-ক্লিক প্রিন্টযোগ্য রেসকিউ ডসিয়ার ড্যাশবোর্ড।', 'Live GPS SOS incidents, AI severity scores, and one-click rescue dossier dashboard.'),
    '/eoc',
    { noindex: true },
  )
  const { user, loading } = useAuth()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loaded, setLoaded] = useState(false)
  const [denied, setDenied] = useState(false)
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged' | 'resolved'>('all')
  const [searchQ, setSearchQ] = useState('')
  const [dossier, setDossier] = useState<Incident | null>(null)

  const statusBn: Record<string, string> = {
    active: bi('সক্রিয়', 'Active'),
    acknowledged: bi('গৃহীত', 'Acknowledged'),
    resolved: bi('সমাধান', 'Resolved'),
  }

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

  const filtered = incidents.filter((i) => {
    if (filter !== 'all' && i.status !== filter) return false
    const q = searchQ.trim().toLowerCase()
    if (!q) return true
    return (
      (i.workerName ?? '').toLowerCase().includes(q) ||
      (i.country ?? '').toLowerCase().includes(q) ||
      (i.location ?? '').toLowerCase().includes(q)
    )
  })
  const activeCount = incidents.filter((i) => i.status === 'active').length
  const ackCount = incidents.filter((i) => i.status === 'acknowledged').length
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <span className="font-latin inline-block rounded-full border border-danger/20 bg-danger/10 px-3 py-1 text-[11px] font-bold tracking-wider text-danger">
          EMBASSY EMERGENCY OPERATIONS CENTER
        </span>
        <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">{bi('জরুরি সেবা কেন্দ্র (EOC)', 'Emergency Operations Center (EOC)')}</h1>
        <p className="mt-1 text-sm text-ink/70">{bi('সক্রিয় SOS ঘটনা, দূতাবাস ও নিয়ন্ত্রণ কক্ষের জন্য রেসকিউ ডসিয়ার ড্যাশবোর্ড।', 'Active SOS queue and rescue dossier dashboard for Bangladesh Embassy welfare wings.')}</p>

        {loading ? (
          <p className="mt-8 text-center text-ink/50">{bi('লোড হচ্ছে…', 'Loading…')}</p>
        ) : denied ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center">
            <p className="font-bold text-warn">{bi('এই সেকশনটি কেবল দূতাবাস ও অনুমোদিত অ্যাকাউন্টের জন্য', 'Restricted to Embassy & Authorized Accounts')}</p>
            <p className="mt-2 text-sm text-ink/60">{bi('নিয়ন্ত্রক অ্যাক্সেসের জন্য embassy বা admin রোল প্রয়োজন।', 'Requires embassy or admin custom claim.')}</p>
          </div>
        ) : !loaded ? (
          <p className="mt-8 text-center text-ink/50">{bi('লোড হচ্ছে…', 'Loading…')}</p>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className="font-latin text-xl font-extrabold text-danger sm:text-2xl">{activeCount}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('সক্রিয় SOS', 'Active SOS')}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className="font-latin text-xl font-extrabold text-warn sm:text-2xl">{ackCount}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('গৃহীত (চলমান)', 'Acknowledged')}</div>
              </div>
              <div className="rounded-2xl border border-line bg-white p-3 text-center sm:p-4">
                <div className="font-latin text-xl font-extrabold text-safe sm:text-2xl">{resolvedCount}</div>
                <div className="text-[11px] text-ink/60 sm:text-xs">{bi('সমাধানকৃত', 'Resolved')}</div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {([['all', bi('সব ঘটনা', 'All')], ['active', bi('সক্রিয়', 'Active')], ['acknowledged', bi('গৃহীত', 'Acknowledged')], ['resolved', bi('সমাধান', 'Resolved')]] as const).map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => setFilter(k)}
                    className={`min-h-[48px] rounded-xl px-4 py-2 text-xs font-bold transition ${
                      filter === k ? 'bg-brand text-white' : 'border border-line bg-[var(--color-surface-2)] text-ink hover:border-brand/40'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder={bi('নাম বা দেশ খুঁজুন…', 'Search worker or country…')}
                  className="min-h-[48px] rounded-xl border border-line px-3.5 py-2 text-xs outline-none focus:border-brand"
                />
                <a
                  href="tel:16135"
                  className="inline-flex min-h-[48px] items-center rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95"
                >
                  BMET 16135
                </a>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-line bg-white p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-safe/10 font-latin text-sm font-extrabold text-safe">OK</div>
                <p className="mt-3 font-bold text-ink">{bi('এই ফিল্টারে কোনো জরুরি ঘটনা নেই', 'No emergencies in this filter')}</p>
                <p className="mt-1 text-sm text-ink/60">{bi('সবাই নিরাপদে আছে; নতুন SOS এলে রিয়েল-টাইমে এখানে দেখা যাবে।', 'Everyone is safe; new SOS incidents stream here in real time.')}</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filtered.map((i) => (
                  <div key={i.id} className="rounded-2xl border border-line bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold text-ink">{i.workerName ?? 'প্রবাসী'} · {i.country ?? '-'}</div>
                        <div className="mt-0.5 text-xs text-ink/60">
                          {i.location ?? bi('লোকেশন প্রক্রিয়াধীন', 'Location pending')}
                          {i.createdAt?.toDate ? ` · ${i.createdAt.toDate().toLocaleString('bn-BD')}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-latin text-2xl font-extrabold ${severityColor(i.severity)}`}>{i.severity}</div>
                        <div className="text-[11px] text-ink/50">{bi('তীব্রতা স্কোর', 'Severity')}</div>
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
                        {bi('রেসকিউ ডসিয়ার', 'Rescue Dossier')}
                      </button>
                      {i.mapsUrl && (
                        <a href={i.mapsUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-safe/30 bg-safe/10 px-3 py-1.5 text-xs font-bold text-safe hover:bg-safe/15">
                          {bi('GPS ম্যাপ', 'GPS Map')}
                        </a>
                      )}
                      {i.status === 'active' && (
                        <button onClick={() => setStatus(i.id, 'acknowledged')} className="rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-dark">
                          {bi('গৃহীত চিহ্নিত করুন', 'Mark Acknowledged')}
                        </button>
                      )}
                      {i.status !== 'resolved' && (
                        <button onClick={() => setStatus(i.id, 'resolved')} className="rounded-lg border border-line px-3.5 py-1.5 text-xs font-bold text-ink/75 hover:bg-[var(--color-surface-2)]">
                          {bi('সমাধান চিহ্নিত', 'Mark Resolved')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {dossier && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <span className="font-latin text-xs font-bold text-danger">EMBASSY RESCUE DOSSIER</span>
                  <h2 className="text-xl font-bold text-ink">{dossier.workerName ?? 'Migrant Worker'}</h2>
                </div>
                <button onClick={() => setDossier(null)} className="rounded-lg border border-line px-3 py-1 text-xs font-bold">{bi('বন্ধ', 'Close')}</button>
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between"><dt className="text-ink/60">Incident ID</dt><dd className="font-latin font-bold">{dossier.id}</dd></div>
                <div className="flex justify-between"><dt className="text-ink/60">Country / Corridor</dt><dd className="font-bold">{dossier.country || 'Gulf'}</dd></div>
                <div className="flex justify-between"><dt className="text-ink/60">Severity Score</dt><dd className={`font-latin font-extrabold ${severityColor(dossier.severity)}`}>{dossier.severity} / 100</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-ink/60">Location</dt><dd className="text-right font-medium">{dossier.location ?? 'GPS Telemetry Pending'}</dd></div>
                {dossier.mapsUrl && (
                  <div className="flex justify-between"><dt className="text-ink/60">GPS Map Link</dt><dd><a href={dossier.mapsUrl} target="_blank" rel="noreferrer" className="font-latin font-bold text-brand underline">Open Google Maps</a></dd></div>
                )}
                <div className="flex justify-between"><dt className="text-ink/60">Status</dt><dd className="font-bold">{statusBn[dossier.status] ?? dossier.status}</dd></div>
              </dl>
              <div className="mt-4 rounded-xl bg-[var(--color-surface-2)] p-3.5 text-xs leading-relaxed text-ink/80">
                <span className="font-bold text-brand">{bi('এস্কেলেশন প্রটোকল:', 'Escalation Protocol:')}</span> {bi('নিকটস্থ শ্রম উইং (Labor Wing), BMET ইমার্জেন্সি ডেস্ক (16135) এবং নিবন্ধিত পরিবারের সাথে তাৎক্ষণিক সমন্বয় করুন।', 'Coordinate immediately with the Embassy Labor Wing, BMET Emergency Desk (16135), and registered family.')}
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button onClick={() => window.print()} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
                  {bi('প্রিন্ট ডসিয়ার', 'Print Dossier')}
                </button>
                <button onClick={() => setDossier(null)} className="rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink/75">
                  {bi('বন্ধ করুন', 'Close')}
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
