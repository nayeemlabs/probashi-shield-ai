import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { getAdminStats, type AdminStats } from '../lib/api'
import { db } from '../lib/firebase'
import { collection, getDocs } from 'firebase/firestore'

const ADMIN_EMAIL = 'jannatulnayeemdev@gmail.com'

export default function Admin() {
  const { user, loading } = useAuth()
  const { bi } = usePrefs()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [counts, setCounts] = useState({ audits: 0, workers: 0, incidents: 0 })
  const [err, setErr] = useState('')

  const isAdmin = !!user && (user.email === ADMIN_EMAIL || (user as { admin?: boolean }).admin === true)

  const loadStats = () => {
    setErr('')
    getAdminStats()
      .then(setStats)
      .catch(async (e) => {
        if (String(e?.message).includes('Failed to fetch')) {
          await new Promise((r) => setTimeout(r, 700))
          try {
            const retry = await getAdminStats()
            setStats(retry)
            return
          } catch (e2) {
            setErr(String((e2 as Error)?.message ?? e2))
            return
          }
        }
        setErr(String(e?.message ?? e))
      })
  }

  useEffect(() => {
    if (!isAdmin) return
    const timer = setTimeout(() => { loadStats() }, 0)
    Promise.all([
      getDocs(collection(db, 'audits')).catch(() => ({ size: 0 })),
      getDocs(collection(db, 'workers')).catch(() => ({ size: 0 })),
      getDocs(collection(db, 'sosIncidents')).catch(() => ({ size: 0 })),
    ]).then(([a, w, s]) => setCounts({ audits: a.size, workers: w.size, incidents: s.size }))
    return () => clearTimeout(timer)
  }, [isAdmin])

  if (loading) return <div className="flex min-h-screen items-center justify-center text-ink/50">লোড হচ্ছে…</div>
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col">
        <Nav />
        <main className="mx-auto max-w-md flex-1 px-4 py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-7 w-7"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-brand">প্রবেশাধিকার নেই</h1>
          <p className="mt-2 text-ink/60">এই পোর্টালটি কেবল super admin-এর জন্য।</p>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-brand">{bi('অ্যাডমিন পোর্টাল', 'Admin Portal')}</h1>
            <p className="mt-1 text-sm text-ink/60">{bi('সুপার অ্যাডমিন', 'Super Admin')} · {user.email}</p>
          </div>
          <span className="rounded-full bg-brand/10 px-4 py-1.5 font-latin text-xs font-bold text-brand">SUPER ADMIN</span>
        </div>

        {/* Security Status Bar */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { label: 'JWT Auth', val: 'Google JWKS RS256 Active' },
            { label: 'Upload Guard', val: 'Magic-Byte + 10MB Cap' },
            { label: 'Edge Headers', val: 'Strict CORS + nosniff + RBAC' },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between rounded-xl border border-safe/30 bg-safe/5 px-4 py-3 text-xs">
              <span className="font-bold text-ink/70">{s.label}</span>
              <span className="font-latin font-bold text-safe">✓ {s.val}</span>
            </div>
          ))}
        </div>

        {/* Platform overview */}
        <h2 className="mt-8 mb-4 text-lg font-bold text-ink">{bi('প্ল্যাটফর্ম ওভারভিউ', 'Platform Overview')}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: bi('মোট অডিট', 'Total Audits'), value: counts.audits, tone: 'text-brand' },
            { label: bi('প্রবাসী ওয়ার্কার', 'Migrant Workers'), value: counts.workers, tone: 'text-safe' },
            { label: bi('SOS ঘটনা', 'SOS Incidents'), value: counts.incidents, tone: 'text-danger' },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl border border-line bg-white p-5">
              <div className={`font-latin text-3xl font-extrabold ${c.tone}`}>{c.value}</div>
              <div className="mt-1 text-sm text-ink/60">{c.label}</div>
            </div>
          ))}
        </div>

        {/* R2 storage */}
        <h2 className="mt-10 mb-4 text-lg font-bold text-ink">{bi('Cloudflare R2 স্টোরেজ', 'Cloudflare R2 Storage')}</h2>
        {err ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-6 text-sm text-danger">
            <div>
              <div className="font-bold">R2 স্টোরেজ স্ট্যাটাস লোড করা যায়নি ({err})</div>
              <div className="mt-1 text-xs text-ink/65">নেটওয়ার্ক, ব্রাউজার শিল্ড/অ্যাডব্লকার বা লোকাল সার্ভার পোর্ট চেক করে পুনরায় চেষ্টা করুন।</div>
            </div>
            <button onClick={loadStats} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
              পুনরায় চেষ্টা করুন
            </button>
          </div>
        ) : !stats ? (
          <p className="text-ink/50">লোড হচ্ছে…</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-white p-5">
              <div className="text-sm text-ink/60">মোট অবজেক্ট</div>
              <div className="mt-1 font-latin text-3xl font-extrabold text-ink">{stats.r2.objects}</div>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <div className="text-sm text-ink/60">মোট ব্যবহার</div>
              <div className="mt-1 font-latin text-3xl font-extrabold text-ink">{stats.r2.totalGB} GB</div>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <div className="text-sm text-ink/60">ফ্রি টিয়ার ব্যবহার</div>
              <div className={`mt-1 font-latin text-3xl font-extrabold ${stats.freeTier.usedPct > 80 ? 'text-danger' : 'text-safe'}`}>
                {stats.freeTier.usedPct}%
              </div>
              <div className="font-latin text-xs text-ink/50">of {stats.freeTier.storageGB} GB free</div>
            </div>
          </div>
        )}

        {/* Revenue streams */}
        <h2 className="mt-10 mb-4 text-lg font-bold text-ink">রাজস্ব ও ইউনিট ইকোনমিক্স (Target Model)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'ব্যাংক বাউন্টি', value: '৳৩০০–৫০০', note: 'প্রতি ভেরিফায়েড রেমিট্যান্স অ্যাকাউন্ট' },
            { label: 'মাইক্রো-পেমেন্ট', value: '৳২৯৯', note: 'ফুল বাইলিঙ্গুয়াল অডিট ও অডিও প্যাক' },
            { label: 'এজেন্সি SaaS', value: '৳১৫k–৪০k/মাস', note: 'বাল্ক ভেরিফিকেশন ও Trust Badge' },
          ].map((r) => (
            <div key={r.label} className="rounded-2xl border border-line bg-white p-5">
              <div className="text-sm text-ink/60">{r.label}</div>
              <div className="mt-1 text-2xl font-extrabold text-safe">{r.value}</div>
              <div className="mt-1 text-xs text-ink/50">{r.note}</div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
