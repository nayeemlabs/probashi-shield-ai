import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { db } from '../lib/firebase'
import { doc, getDoc, setDoc, collection, getDocs, addDoc, deleteDoc, updateDoc } from 'firebase/firestore'

interface DocsCfg {
  visible: boolean
  scheduleEnabled: boolean
  startAt: string
  endAt: string
}

interface DocsSec {
  id: string
  title: string
  kind: 'deck' | 'tech'
  body: string
  order: number
}

interface TeamRow {
  id: string
  name: string
  role: string
  email: string
  photoUrl: string
}

function toLocalDatetimeValue(ms?: number | null): string {
  if (!ms) return ''
  const d = new Date(ms)
  const offsetMs = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16)
}

export default function AdminDocs() {
  const { user, isAdmin, loading } = useAuth()
  const { bi } = usePrefs()
  usePageSeo(
    bi('অ্যাডমিন ডকস ও পিচ এডিটর', 'Admin Docs & Pitch Editor'),
    bi('ডকুমেন্টেশন ও পিচ ডেক কনটেন্ট ম্যানেজার।', 'Documentation and pitch deck content manager.'),
    '/admin/docs',
    { noindex: true },
  )
  const [cfg, setCfg] = useState<DocsCfg>({ visible: true, scheduleEnabled: false, startAt: '', endAt: '' })
  const [sections, setSections] = useState<DocsSec[]>([])
  const [team, setTeam] = useState<TeamRow[]>([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!isAdmin) return
    getDoc(doc(db, 'docsConfig', 'settings'))
      .then((s) => {
        const d = s.data() ?? {}
        setCfg({
          visible: d.visible ?? true,
          scheduleEnabled: d.scheduleEnabled ?? false,
          startAt: toLocalDatetimeValue(d.startAt),
          endAt: toLocalDatetimeValue(d.endAt),
        })
      })
      .catch(() => {})
    getDocs(collection(db, 'docsSections'))
      .then((s) => setSections(s.docs.map((d) => ({ id: d.id, ...d.data() } as DocsSec)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))))
      .catch(() => {})
    getDocs(collection(db, 'team'))
      .then((s) => setTeam(s.docs.map((d) => ({ id: d.id, ...d.data() } as TeamRow))))
      .catch(() => {})
  }, [isAdmin])

  if (loading) return <div className="flex min-h-screen items-center justify-center text-ink/50">লোড হচ্ছে…</div>
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/admin" replace />

  function notify(text: string) {
    setErr('')
    setMsg(text)
    setTimeout(() => setMsg(''), 2500)
  }

  async function saveCfg() {
    try {
      await setDoc(doc(db, 'docsConfig', 'settings'), {
        visible: cfg.visible,
        scheduleEnabled: cfg.scheduleEnabled,
        startAt: cfg.startAt ? new Date(cfg.startAt).getTime() : null,
        endAt: cfg.endAt ? new Date(cfg.endAt).getTime() : null,
      })
      notify(bi('সেটিংস সেভ হয়েছে', 'Settings saved'))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function saveSection(sec: DocsSec) {
    try {
      if (sec.id) {
        await updateDoc(doc(db, 'docsSections', sec.id), {
          title: sec.title,
          kind: sec.kind,
          body: sec.body,
          order: sec.order,
        })
      } else {
        await addDoc(collection(db, 'docsSections'), {
          title: sec.title,
          kind: sec.kind,
          body: sec.body,
          order: sec.order,
        })
      }
      const s = await getDocs(collection(db, 'docsSections'))
      setSections(s.docs.map((d) => ({ id: d.id, ...d.data() } as DocsSec)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))
      notify(bi('সেকশন সেভ হয়েছে', 'Section saved'))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function removeSection(sec: DocsSec) {
    if (!sec.id) {
      setSections((prev) => prev.filter((x) => x !== sec))
      return
    }
    try {
      await deleteDoc(doc(db, 'docsSections', sec.id))
      setSections((prev) => prev.filter((x) => x.id !== sec.id))
      notify(bi('সেকশন মুছে ফেলা হয়েছে', 'Section deleted'))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function addTeam() {
    try {
      await addDoc(collection(db, 'team'), { name: '', role: '', email: '', photoUrl: '' })
      const s = await getDocs(collection(db, 'team'))
      setTeam(s.docs.map((d) => ({ id: d.id, ...d.data() } as TeamRow)))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/admin" className="text-xs font-bold text-brand hover:underline">← {bi('অ্যাডমিন পোর্টালে ফিরুন', 'Back to Admin Portal')}</Link>
            <h1 className="font-display mt-1 text-3xl font-bold text-ink">{bi('/docs ও টিম ম্যানেজমেন্ট', '/docs & Team Editor')}</h1>
          </div>
          <a href="/docs" target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-brand/40">
            {bi('পাবলিক ভিউ', 'Public View')}
          </a>
        </div>

        {msg && <div className="rounded-xl bg-safe/10 px-4 py-2.5 text-xs font-bold text-safe">{msg}</div>}
        {err && <div className="rounded-xl bg-danger/10 px-4 py-2.5 text-xs font-bold text-danger">{err}</div>}

        {/* Visibility */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-ink">{bi('ভিজিবিলিটি ও সময়সূচি', 'Visibility & Schedule')}</h2>
          <label className="mt-3 flex items-center gap-3">
            <input type="checkbox" checked={cfg.visible} onChange={(e) => setCfg({ ...cfg, visible: e.target.checked })} className="h-5 w-5 accent-brand" />
            <span className="text-sm font-medium text-ink">/docs {bi('পাবলিকভাবে খোলা', 'Publicly Visible')}</span>
          </label>
          <label className="mt-3 flex items-center gap-3">
            <input type="checkbox" checked={cfg.scheduleEnabled} onChange={(e) => setCfg({ ...cfg, scheduleEnabled: e.target.checked })} className="h-5 w-5 accent-brand" />
            <span className="text-sm font-medium text-ink">{bi('নির্দিষ্ট শিডিউল অনুযায়ী দেখাবে', 'Show on Scheduled Window')}</span>
          </label>
          {cfg.scheduleEnabled && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-ink/70">{bi('শুরু', 'Start Time')}
                <input type="datetime-local" value={cfg.startAt} onChange={(e) => setCfg({ ...cfg, startAt: e.target.value })} className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-latin text-sm" />
              </label>
              <label className="text-xs font-semibold text-ink/70">{bi('শেষ', 'End Time')}
                <input type="datetime-local" value={cfg.endAt} onChange={(e) => setCfg({ ...cfg, endAt: e.target.value })} className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-latin text-sm" />
              </label>
            </div>
          )}
          <button onClick={() => void saveCfg()} className="mt-4 rounded-xl bg-brand px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-dark">
            {bi('সেভ করুন', 'Save Settings')}
          </button>
        </section>

        {/* Sections */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-ink">{bi('ডকুমেন্ট সেকশন এডিটর', 'Document Sections Editor')}</h2>
          <div className="mt-4 space-y-4">
            {sections.map((s, idx) => (
              <div key={s.id || `draft-${idx}`} className="rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                <div className="flex flex-wrap gap-2">
                  <input value={s.title} onChange={(e) => setSections(sections.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))} className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm font-bold" />
                  <select value={s.kind} onChange={(e) => setSections(sections.map((x, i) => (i === idx ? { ...x, kind: e.target.value as 'deck' | 'tech' } : x)))} className="rounded-xl border border-line px-2.5 text-xs font-bold">
                    <option value="deck">PITCH</option>
                    <option value="tech">TECH</option>
                  </select>
                  <input type="number" value={s.order} onChange={(e) => setSections(sections.map((x, i) => (i === idx ? { ...x, order: +e.target.value } : x)))} className="w-20 rounded-xl border border-line px-2 font-latin text-xs" title="order" />
                  <button onClick={() => void saveSection(s)} className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-90">{bi('সেভ', 'Save')}</button>
                  <button onClick={() => void removeSection(s)} className="rounded-xl bg-danger px-3 py-2 text-xs font-bold text-white">{bi('মুছুন', 'Delete')}</button>
                </div>
                <textarea value={s.body} onChange={(e) => setSections(sections.map((x, i) => (i === idx ? { ...x, body: e.target.value } : x)))} rows={4} className="mt-2.5 w-full rounded-xl border border-line px-3 py-2 text-xs leading-relaxed" />
              </div>
            ))}
            <button
              onClick={() => setSections([...sections, { id: '', title: 'নতুন সেকশন', kind: 'tech', body: '', order: sections.length + 1 }])}
              className="w-full rounded-xl border-2 border-dashed border-line px-4 py-3 text-xs font-bold text-ink/60 hover:border-brand hover:text-brand"
            >
              + {bi('নতুন সেকশন যোগ করুন', 'Add New Section')}
            </button>
          </div>
        </section>

        {/* Team */}
        <section className="rounded-2xl border border-line bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink">{bi('টিম সদস্য', 'Team Members')}</h2>
            <button onClick={() => void addTeam()} className="rounded-xl border border-brand/30 bg-brand/8 px-4 py-2 text-xs font-bold text-brand">
              + {bi('সদস্য যোগ', 'Add Member')}
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {team.map((m) => (
              <div key={m.id} className="grid gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-xs sm:grid-cols-4">
                <input value={m.name} placeholder={bi('নাম', 'Name')} onChange={(e) => setTeam(team.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2" />
                <input value={m.role} placeholder={bi('ভূমিকা', 'Role')} onChange={(e) => setTeam(team.map((x) => (x.id === m.id ? { ...x, role: e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2" />
                <input value={m.email} placeholder={bi('ইমেইল', 'Email')} onChange={(e) => setTeam(team.map((x) => (x.id === m.id ? { ...x, email: e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2 font-latin" />
                <div className="flex gap-2">
                  <input value={m.photoUrl} placeholder="Photo URL" onChange={(e) => setTeam(team.map((x) => (x.id === m.id ? { ...x, photoUrl: e.target.value } : x)))} className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 font-latin" />
                  <button
                    onClick={async () => {
                      try {
                        await setDoc(doc(db, 'team', m.id), { name: m.name, role: m.role, email: m.email, photoUrl: m.photoUrl })
                        notify(bi('টিম সেভ', 'Team member saved'))
                      } catch (e) { setErr(String((e as Error)?.message ?? e)) }
                    }}
                    className="rounded-xl bg-brand px-3 py-2 font-bold text-white"
                  >
                    {bi('সেভ', 'Save')}
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await deleteDoc(doc(db, 'team', m.id))
                        setTeam(team.filter((x) => x.id !== m.id))
                      } catch (e) { setErr(String((e as Error)?.message ?? e)) }
                    }}
                    className="rounded-xl bg-danger px-3 py-2 font-bold text-white"
                  >
                    {bi('মুছুন', 'Delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
