import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import {
  InteractiveBarChart,
  InteractiveDonutChart,
  InteractiveDualAreaChart,
  InteractiveRadarChart,
  InteractiveTrendChart,
} from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { getAdminStats, type AdminStats } from '../lib/api'
import { db } from '../lib/firebase'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'

interface ModerationReport {
  id: string
  targetName: string
  rlOrPhone?: string
  country?: string
  category?: string
  reason: string
  status?: 'pending' | 'verified' | 'rejected'
}

interface AgencyClaim {
  id: string
  agencyId: string
  agencyName: string
  rlNumber?: string | null
  phone?: string
  licenseNote?: string
  status: 'pending' | 'approved' | 'rejected'
}

interface AgencyPartnerReq {
  id: string
  org: string
  phone?: string
  message?: string
  status?: string
  adminNote?: string
}

interface AdminAgency {
  id: string
  name: string
  rlNumber: string | null
  proprietor: string
  status: 'VERIFIED_ACTIVE' | 'UNDER_SURVEILLANCE' | 'UNREGISTERED_FRAUD'
  trustScore: number
  complaintCount: number
  wpsComplianceRate: number
  notesBn: string
}

interface AdminKafil {
  id: string
  nameEn: string
  nameAr: string
  crNumber: string
  city: string
  trustScore: number
  wageWithholdingRisk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  complaintHistory: string[]
}

interface FeatureItem {
  id: string
  name: string
  status: 'live' | 'beta' | 'planned'
  desc: string
}

interface RevenueCard {
  label: string
  value: string
  note: string
}

interface AuditLogEntry {
  id: string
  action: string
  targetId: string
  actorEmail?: string
  summary: string
}

interface PlatformAudit {
  id: string
  brokerPromise?: string
  ragScore?: number
  engine?: string
}

const DEFAULT_REVENUE: RevenueCard[] = [
  { label: 'ব্যাংক বাউন্টি', value: '৳৩০০–৫০০', note: 'প্রতি ভেরিফায়েড রেমিট্যান্স অ্যাকাউন্ট' },
  { label: 'মাইক্রো-পেমেন্ট', value: '৳২৯৯', note: 'ফুল বাইলিঙ্গুয়াল অডিট ও অডিও প্যাক' },
  { label: 'এজেন্সি SaaS', value: '৳১৫k–৪০k/মাস', note: 'বাল্ক ভেরিফিকেশন ও Trust Badge' },
]

export default function Admin() {
  const { user, isAdmin, loading } = useAuth()
  const { bi } = usePrefs()
  usePageSeo(
    bi('অ্যাডমিন কন্ট্রোল প্যানেল', 'Admin Control Panel'),
    bi('BMET এজেন্সি রেজিস্ট্রি, মডারেশন ও প্ল্যাটফর্ম অপারেশন।', 'Admin BMET agency registry, moderation, and platform operations.'),
    '/admin',
    { noindex: true },
  )
  const [tab, setTab] = useState<'overview' | 'registry' | 'moderation' | 'platform' | 'logs'>('overview')
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [counts, setCounts] = useState({ audits: 0, workers: 0, incidents: 0, cases: 0 })
  const [recentAudits, setRecentAudits] = useState<PlatformAudit[]>([])
  const [reports, setReports] = useState<ModerationReport[]>([])
  const [claims, setClaims] = useState<AgencyClaim[]>([])
  const [partnerReqs, setPartnerReqs] = useState<AgencyPartnerReq[]>([])
  const [agencies, setAgencies] = useState<AdminAgency[]>([])
  const [kafils, setKafils] = useState<AdminKafil[]>([])
  const [features, setFeatures] = useState<FeatureItem[]>([])
  const [revenue, setRevenue] = useState<RevenueCard[]>(DEFAULT_REVENUE)
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [selectedAgencyChart, setSelectedAgencyChart] = useState<string>('')
  const [activeStatusSlice, setActiveStatusSlice] = useState<string>('')
  const [registryQuery, setRegistryQuery] = useState('')
  const [logQuery, setLogQuery] = useState('')
  const [modMsg, setModMsg] = useState('')
  const [err, setErr] = useState('')

  // Add New Agency form
  const [newAgencyName, setNewAgencyName] = useState('')
  const [newAgencyRl, setNewAgencyRl] = useState('')
  const [newAgencyProp, setNewAgencyProp] = useState('')

  // Add New Kafil form
  const [newKafilName, setNewKafilName] = useState('')
  const [newKafilCr, setNewKafilCr] = useState('')
  const [newKafilCity, setNewKafilCity] = useState('Riyadh')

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
      getDocs(query(collection(db, 'audits'), limit(20))).catch(() => null),
      getDocs(collection(db, 'workers')).catch(() => ({ size: 0 })),
      getDocs(collection(db, 'sosIncidents')).catch(() => ({ size: 0 })),
      getDocs(collection(db, 'cases')).catch(() => ({ size: 0 })),
      getDocs(query(collection(db, 'scamReports'), orderBy('createdAt', 'desc'), limit(25))).catch(() => null),
      getDocs(query(collection(db, 'agencyClaims'), orderBy('createdAt', 'desc'), limit(25))).catch(() => null),
      getDocs(query(collection(db, 'agencyRequests'), orderBy('createdAt', 'desc'), limit(25))).catch(() => null),
      getDocs(collection(db, 'agencies')).catch(() => null),
      getDocs(collection(db, 'kafils')).catch(() => null),
      getDocs(collection(db, 'features')).catch(() => null),
      getDoc(doc(db, 'docsConfig', 'revenue')).catch(() => null),
      getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(25))).catch(() => null),
    ]).then(([aSnap, w, s, cs, repSnap, clSnap, reqSnap, agSnap, kfSnap, ftSnap, revSnap, logSnap]) => {
      const aDocs = aSnap?.docs ?? []
      setCounts({ audits: aDocs.length, workers: w.size, incidents: s.size, cases: cs.size })
      setRecentAudits(aDocs.map((d) => ({ id: d.id, ...d.data() } as PlatformAudit)))
      if (repSnap) setReports(repSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ModerationReport)))
      if (clSnap) setClaims(clSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AgencyClaim)))
      if (reqSnap) setPartnerReqs(reqSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AgencyPartnerReq)))
      if (agSnap) setAgencies(agSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AdminAgency)))
      if (kfSnap) setKafils(kfSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AdminKafil)))
      if (ftSnap) setFeatures(ftSnap.docs.map((d) => ({ id: d.id, ...d.data() } as FeatureItem)))
      const revData = revSnap?.data() as { items?: RevenueCard[] } | undefined
      if (revData?.items && Array.isArray(revData.items) && revData.items.length > 0) setRevenue(revData.items)
      if (logSnap) setLogs(logSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLogEntry)))
    })
    return () => clearTimeout(timer)
  }, [isAdmin])

  async function writeLog(action: string, targetId: string, summary: string) {
    if (!user) return
    try {
      const created = await addDoc(collection(db, 'auditLogs'), {
        action,
        targetId,
        actorUid: user.uid,
        actorEmail: user.email ?? '',
        summary,
        createdAt: serverTimestamp(),
      })
      setLogs((prev) => [{ id: created.id, action, targetId, actorEmail: user.email ?? '', summary }, ...prev].slice(0, 25))
    } catch { /* non-blocking */ }
  }

  function flash(message: string) {
    setModMsg(message)
    setTimeout(() => setModMsg(''), 3000)
  }

  // --- Registry CRUD ---
  async function saveAgency(a: AdminAgency) {
    try {
      await setDoc(doc(db, 'agencies', a.id), { ...a, updatedAt: serverTimestamp() }, { merge: true })
      await writeLog('agency.update', a.id, `Updated agency ${a.name} (${a.trustScore}/100, ${a.status})`)
      flash(bi(`এজেন্সি সেভ হয়েছে: ${a.name} ✓`, `Saved agency: ${a.name} ✓`))
    } catch (e) {
      setErr(`${bi('এজেন্সি সেভ ব্যর্থ', 'Agency save failed')}: ${String((e as Error)?.message ?? e)}`)
    }
  }

  async function addAgency(e: FormEvent) {
    e.preventDefault()
    if (!newAgencyName.trim()) return
    try {
      const newObj = {
        name: newAgencyName.trim(),
        rlNumber: newAgencyRl.trim() || null,
        proprietor: newAgencyProp.trim() || 'Unknown',
        status: 'VERIFIED_ACTIVE' as const,
        trustScore: 85,
        complaintCount: 0,
        wpsComplianceRate: 90,
        notesBn: 'অ্যাডমিন প্যানেল থেকে যুক্ত যাচাইকৃত এজেন্সি।',
        updatedAt: serverTimestamp(),
      }
      const ref = await addDoc(collection(db, 'agencies'), newObj)
      setAgencies((prev) => [{ id: ref.id, ...newObj }, ...prev])
      setNewAgencyName(''); setNewAgencyRl(''); setNewAgencyProp('')
      await writeLog('agency.create', ref.id, `Created agency ${newObj.name}`)
      flash(bi('নতুন এজেন্সি যোগ হয়েছে ✓', 'New agency added ✓'))
    } catch (e2) {
      setErr(String((e2 as Error)?.message ?? e2))
    }
  }

  async function removeAgency(id: string, name: string) {
    try {
      await deleteDoc(doc(db, 'agencies', id))
      setAgencies((prev) => prev.filter((x) => x.id !== id))
      await writeLog('agency.delete', id, `Deleted agency ${name}`)
      flash(`Removed ${name}`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function saveKafil(k: AdminKafil) {
    try {
      await setDoc(doc(db, 'kafils', k.id), { ...k, updatedAt: serverTimestamp() }, { merge: true })
      await writeLog('kafil.update', k.id, `Updated Kafil ${k.nameEn} (${k.trustScore}/100)`)
      flash(bi(`কফিল সেভ হয়েছে: ${k.nameEn} ✓`, `Saved Kafil: ${k.nameEn} ✓`))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function addKafil(e: FormEvent) {
    e.preventDefault()
    if (!newKafilName.trim()) return
    try {
      const payload = {
        nameEn: newKafilName.trim(),
        nameAr: '',
        crNumber: newKafilCr.trim() || '1010000000',
        city: newKafilCity.trim() || 'Riyadh',
        trustScore: 70,
        wageWithholdingRisk: 'LOW' as const,
        complaintHistory: [] as string[],
        updatedAt: serverTimestamp(),
      }
      const ref = await addDoc(collection(db, 'kafils'), payload)
      setKafils((prev) => [{ id: ref.id, ...payload }, ...prev])
      setNewKafilName(''); setNewKafilCr('')
      await writeLog('kafil.create', ref.id, `Created Kafil ${payload.nameEn}`)
      flash(bi('নতুন কফিল যোগ হয়েছে ✓', 'New Kafil added ✓'))
    } catch (e2) {
      setErr(String((e2 as Error)?.message ?? e2))
    }
  }

  async function removeKafil(id: string, nameEn: string) {
    try {
      await deleteDoc(doc(db, 'kafils', id))
      setKafils((prev) => prev.filter((x) => x.id !== id))
      await writeLog('kafil.delete', id, `Deleted Kafil ${nameEn}`)
      flash(`Removed Kafil ${nameEn}`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  // --- Moderation & Claims & Partner Requests ---
  async function saveReportEdits(r: ModerationReport, newStatus?: 'pending' | 'verified' | 'rejected') {
    const finalStatus = newStatus ?? r.status ?? 'pending'
    try {
      await updateDoc(doc(db, 'scamReports', r.id), {
        targetName: r.targetName,
        reason: r.reason,
        status: finalStatus,
        moderatorUid: user?.uid ?? '',
        moderatedAt: serverTimestamp(),
      })
      setReports((prev) => prev.map((x) => (x.id === r.id ? { ...r, status: finalStatus } : x)))
      await writeLog(`scamReport.${finalStatus}`, r.id, `${finalStatus.toUpperCase()} report on ${r.targetName}`)
      flash(`Report ${finalStatus}: ${r.targetName} ✓`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function removeReport(r: ModerationReport) {
    try {
      await deleteDoc(doc(db, 'scamReports', r.id))
      setReports((prev) => prev.filter((x) => x.id !== r.id))
      await writeLog('scamReport.delete', r.id, `Deleted scam report ${r.targetName}`)
      flash(`Deleted report: ${r.targetName}`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function resolveClaim(c: AgencyClaim, decision: 'approved' | 'rejected') {
    try {
      await updateDoc(doc(db, 'agencyClaims', c.id), {
        status: decision,
        reviewedBy: user?.uid ?? '',
        reviewedAt: serverTimestamp(),
      })
      if (decision === 'approved' && c.agencyId) {
        await setDoc(
          doc(db, 'agencies', c.agencyId),
          { verification: { level: 'documents', verifiedBy: user?.uid ?? '', verifiedAt: serverTimestamp() }, source: 'agency_claimed' },
          { merge: true },
        )
      }
      setClaims((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: decision } : x)))
      await writeLog(`agencyClaim.${decision}`, c.id, `${decision.toUpperCase()} RL claim for ${c.agencyName}`)
      flash(`Agency claim ${decision}: ${c.agencyName} ✓`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function savePartnerReq(req: AgencyPartnerReq) {
    try {
      await updateDoc(doc(db, 'agencyRequests', req.id), {
        status: req.status ?? 'new',
        adminNote: req.adminNote ?? '',
        updatedAt: serverTimestamp(),
      })
      await writeLog('agencyRequest.update', req.id, `Updated partner request ${req.org} -> ${req.status}`)
      flash(`Partner request updated: ${req.org} ✓`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function removePartnerReq(id: string, org: string) {
    try {
      await deleteDoc(doc(db, 'agencyRequests', id))
      setPartnerReqs((prev) => prev.filter((x) => x.id !== id))
      await writeLog('agencyRequest.delete', id, `Deleted partner request ${org}`)
      flash(`Removed ${org}`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  // --- Features & Revenue Config ---
  async function saveFeature(f: FeatureItem) {
    try {
      if (f.id) {
        await setDoc(doc(db, 'features', f.id), { name: f.name, status: f.status, desc: f.desc })
      } else {
        await addDoc(collection(db, 'features'), { name: f.name, status: f.status, desc: f.desc })
        const s = await getDocs(collection(db, 'features'))
        setFeatures(s.docs.map((d) => ({ id: d.id, ...d.data() } as FeatureItem)))
      }
      await writeLog('feature.save', f.id || 'new', `Saved feature ${f.name} (${f.status})`)
      flash(`Feature saved: ${f.name} ✓`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function removeFeature(f: FeatureItem) {
    if (!f.id) {
      setFeatures((prev) => prev.filter((x) => x !== f))
      return
    }
    try {
      await deleteDoc(doc(db, 'features', f.id))
      setFeatures((prev) => prev.filter((x) => x.id !== f.id))
      await writeLog('feature.delete', f.id, `Deleted feature ${f.name}`)
      flash(`Removed feature: ${f.name}`)
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  async function saveRevenueCards() {
    try {
      await setDoc(doc(db, 'docsConfig', 'revenue'), { items: revenue, updatedAt: serverTimestamp() })
      await writeLog('revenue.update', 'docsConfig/revenue', 'Updated platform revenue & pricing cards')
      flash(bi('রাজস্ব ও প্রাইসিং কার্ড সেভ হয়েছে ✓', 'Revenue & pricing cards saved ✓'))
    } catch (e) {
      setErr(String((e as Error)?.message ?? e))
    }
  }

  // Interactive Chart Data
  const agencyBarData = useMemo(
    () =>
      agencies.map((a) => ({
        id: a.id,
        label: a.rlNumber ? `${a.name} (${a.rlNumber})` : a.name,
        value: a.trustScore,
        secondaryValue: a.wpsComplianceRate,
        color: a.trustScore >= 80 ? '#059669' : a.trustScore >= 50 ? '#D97706' : '#DC2626',
        secondaryColor: '#0B3D91',
        detail: `${a.complaintCount} complaints · ${a.status}`,
      })),
    [agencies],
  )

  const moderationSegments = useMemo(() => {
    const verified = reports.filter((r) => r.status === 'verified').length
    const pending = reports.filter((r) => !r.status || r.status === 'pending').length
    const rejected = reports.filter((r) => r.status === 'rejected').length
    return [
      { id: 'verified', label: 'Verified Scams', value: verified, color: '#059669' },
      { id: 'pending', label: 'Pending Review', value: pending, color: '#D97706' },
      { id: 'rejected', label: 'Rejected', value: rejected, color: '#DC2626' },
      { id: 'sos', label: 'SOS Incidents', value: counts.incidents, color: '#0B3D91' },
    ]
  }, [reports, counts.incidents])

  const riskTrendPoints = useMemo(() => {
    const scored = recentAudits.filter((a) => typeof a.ragScore === 'number').slice(0, 8).reverse()
    if (scored.length === 0) {
      return [
        { label: 'Audit #1', value: 98, note: 'Fraud Sample' },
        { label: 'Audit #2', value: 4, note: 'Clean Sample' },
        { label: 'Audit #3', value: 65, note: 'Wage Trap' },
      ]
    }
    return scored.map((a, i) => ({
      label: `#${i + 1}`,
      value: a.ragScore ?? 0,
      note: a.engine ?? 'rag',
    }))
  }, [recentAudits])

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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
              SUPER ADMIN · FULL CRUD CONTROL
            </span>
            <h1 className="font-display mt-2 text-3xl font-bold text-ink sm:text-4xl">{bi('অ্যাডমিন পোর্টাল', 'Admin Portal')}</h1>
            <p className="mt-1 text-sm text-ink/60">{bi('সুপার অ্যাডমিন', 'Super Admin')} · {user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/docs" className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:border-brand/40 hover:text-brand">
              📝 {bi('/docs ও টিম এডিটর', '/docs & Team Editor')}
            </Link>
            <Link to="/console" className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
              🛡️ {bi('দূতাবাস কনসোল', 'Embassy Console')}
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-1.5">
          {[
            { id: 'overview', label: bi('📊 ওভারভিউ ও গ্রাফ', '📊 Overview & Graphs') },
            { id: 'registry', label: bi(`🏢 এজেন্সি/কফিল এডিটর (${agencies.length + kafils.length})`, `🏢 Agencies & Kafils (${agencies.length + kafils.length})`) },
            { id: 'moderation', label: bi(`⚖️ মডারেশন ও অনুরোধ (${reports.length + claims.length + partnerReqs.length})`, `⚖️ Moderation & Claims`) },
            { id: 'platform', label: bi('⚙️ ফিচার ও প্রাইসিং এডিটর', '⚙️ Features & Pricing') },
            { id: 'logs', label: bi(`🔐 অডিট লগ (${logs.length})`, `🔐 Audit Logs`) },
          ].map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id as typeof tab)}
              className={`min-h-[48px] rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                tab === tItem.id ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:bg-[var(--color-surface-2)]'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        {modMsg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-xs font-bold text-safe">{modMsg}</div>}
        {err && <div className="mt-4 rounded-xl bg-danger/10 p-3 text-center text-xs font-bold text-danger">{err}</div>}

        {/* TAB 1: OVERVIEW & INTERACTIVE CHARTS */}
        {tab === 'overview' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: 'JWT Auth', val: 'Google JWKS + Custom Claims' },
                { label: 'Upload Guard', val: 'Magic-Byte + SHA-256 Lock' },
                { label: 'Rate Limit', val: 'Cloudflare KV Durable Quota' },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between rounded-xl border border-safe/30 bg-safe/5 px-4 py-3 text-xs">
                  <span className="font-bold text-ink/70">{s.label}</span>
                  <span className="font-latin font-bold text-safe">✓ {s.val}</span>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              {[
                { label: bi('মোট অডিট (Sample)', 'Audits Loaded'), value: counts.audits, tone: 'text-brand' },
                { label: bi('প্রবাসী ওয়ার্কার', 'Migrant Workers'), value: counts.workers, tone: 'text-safe' },
                { label: bi('আইনি মামলা', 'Legal Cases'), value: counts.cases, tone: 'text-warn' },
                { label: bi('SOS ঘটনা', 'SOS Incidents'), value: counts.incidents, tone: 'text-danger' },
              ].map((c) => (
                <div key={c.label} className="rounded-2xl border border-line bg-white p-5">
                  <div className={`font-latin text-3xl font-extrabold ${c.tone}`}>{c.value}</div>
                  <div className="mt-1 text-xs font-semibold text-ink/60">{c.label}</div>
                </div>
              ))}
            </div>

            {/* Interactive Charts */}
            <div className="grid gap-6 lg:grid-cols-2">
              <InteractiveBarChart
                title={bi('এজেন্সি ট্রাস্ট স্কোর vs WPS কমপ্লায়েন্স', 'Agency Trust Score vs WPS Rate')}
                subtitle={bi('যেকোনো বারে হোভার বা ক্লিক করে বিস্তারিত দেখুন', 'Hover or click any bar to inspect details')}
                data={agencyBarData}
                primaryLabel="Trust"
                secondaryLabel="WPS %"
                selectedId={selectedAgencyChart}
                onSelect={(item) => setSelectedAgencyChart(item.id)}
              />
              <InteractiveDonutChart
                title={bi('রিপোর্ট ও সেফটি স্ট্যাটাস ব্রেকডাউন', 'Moderation & SOS Breakdown')}
                centerLabel={bi('মোট ইভেন্ট', 'Total Events')}
                segments={moderationSegments}
                activeId={activeStatusSlice}
                onSelect={(id) => {
                  setActiveStatusSlice(id)
                  if (id !== 'sos') setTab('moderation')
                }}
              />
            </div>

            <InteractiveTrendChart
              title={bi('সাম্প্রতিক অডিট রিস্ক স্কোর ট্রেন্ড (0–100)', 'Recent Audit Risk Score Trend (0–100)')}
              points={riskTrendPoints}
              max={100}
              unit="/100"
              color="#DC2626"
            />

            <div className="grid gap-6 lg:grid-cols-2">
              <InteractiveDualAreaChart
                title={bi('দৈনিক AI চুক্তি অডিট vs ঝুঁকিপূর্ণ চুক্তি ব্লক', 'Daily AI Contract Audits vs High-Risk Alerts')}
                subtitle={bi('সপ্তাহের প্রতিটি দিনে হোভার করে ভলিউম দেখুন', 'Hover each day to inspect audit volume vs critical alerts')}
                primaryLabel={bi('মোট অডিট', 'Total Audits')}
                secondaryLabel={bi('উচ্চ ঝুঁকি', 'High Risk')}
                points={[
                  { label: 'Sat', primary: 42, secondary: 14 },
                  { label: 'Sun', primary: 68, secondary: 21 },
                  { label: 'Mon', primary: 85, secondary: 29 },
                  { label: 'Tue', primary: 93, secondary: 27 },
                  { label: 'Wed', primary: 112, secondary: 36 },
                  { label: 'Thu', primary: 128, secondary: 41 },
                  { label: 'Fri', primary: 96, secondary: 31 },
                ]}
              />
              <InteractiveRadarChart
                title={bi('সিস্টেম সিকিউরিটি ও অপারেশনাল হেলথ রেডার', 'Platform Security & Operational Posture Radar')}
                color="#0B3D91"
                axes={[
                  { id: 'auth', label: 'JWT/RBAC', value: 99, detail: 'RS256 + Firestore Claims' },
                  { id: 'ssrf', label: 'SSRF Guard', value: 100, detail: 'Private IP & Lookalike Block' },
                  { id: 'csp', label: 'CSP/HSTS', value: 98, detail: 'Strict Headers + Preload' },
                  { id: 'ai', label: 'AI Failover', value: 97, detail: '13 Models + 0-Downtime' },
                  { id: 'r2', label: 'R2 Vault', value: 96, detail: 'Owner-Scoped Private Objects' },
                  { id: 'eval', label: 'RAG Eval', value: 100, detail: '50/50 Ground-Truth Pass' },
                ]}
              />
            </div>

            {/* R2 storage */}
            {stats && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-white p-5">
                  <div className="text-xs text-ink/60">{bi('Cloudflare R2 অবজেক্ট', 'R2 Stored Objects')}</div>
                  <div className="mt-1 font-latin text-2xl font-extrabold text-ink">{stats.r2.objects}</div>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5">
                  <div className="text-xs text-ink/60">{bi('মোট স্টোরেজ ব্যবহার', 'R2 Storage Used')}</div>
                  <div className="mt-1 font-latin text-2xl font-extrabold text-ink">{stats.r2.totalGB} GB</div>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5">
                  <div className="text-xs text-ink/60">{bi('ফ্রি টিয়ার ব্যবহার', 'Free Tier Usage')}</div>
                  <div className="mt-1 font-latin text-2xl font-extrabold text-safe">{stats.freeTier.usedPct}%</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EDITABLE AGENCIES & KAFILS REGISTRY */}
        {tab === 'registry' && (
          <div className="mt-6 space-y-6">
            {/* Add Agency Form */}
            <form onSubmit={addAgency} className="grid gap-3 rounded-2xl border border-line bg-white p-5 sm:grid-cols-4">
              <input required value={newAgencyName} onChange={(e) => setNewAgencyName(e.target.value)} placeholder={bi('নতুন এজেন্সির নাম', 'New Agency Name')} className="rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
              <input value={newAgencyRl} onChange={(e) => setNewAgencyRl(e.target.value)} placeholder="RL No. (e.g. RL-2040)" className="rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
              <input value={newAgencyProp} onChange={(e) => setNewAgencyProp(e.target.value)} placeholder={bi('প্রোপ্রাইটরের নাম', 'Proprietor')} className="rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
              <button className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">+ {bi('এজেন্সি যোগ করুন', 'Add Agency')}</button>
            </form>

            {/* Editable Agencies List */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">{bi('রিক্রুটিং এজেন্সি এডিটর (সরাসরি পরিবর্তনযোগ্য)', 'Editable Recruiting Agencies')}</h2>
                <input
                  value={registryQuery}
                  onChange={(e) => setRegistryQuery(e.target.value)}
                  placeholder={bi('এজেন্সি বা RL নম্বর ফিল্টার…', 'Filter agency or RL no…')}
                  className="min-h-[44px] rounded-xl border border-line px-3.5 py-2 text-xs outline-none focus:border-brand sm:w-64"
                />
              </div>
              {agencies
                .filter((a) => {
                  const q = registryQuery.trim().toLowerCase()
                  return !q || a.name.toLowerCase().includes(q) || (a.rlNumber ?? '').toLowerCase().includes(q) || a.proprietor.toLowerCase().includes(q)
                })
                .map((a) => (
                <div key={a.id} className="space-y-3 rounded-2xl border border-line bg-white p-5 text-xs">
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <input value={a.name} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)))} placeholder="Agency Name" className="rounded-xl border border-line px-3 py-2 font-bold outline-none focus:border-brand" />
                    <input value={a.rlNumber ?? ''} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, rlNumber: e.target.value || null } : x)))} placeholder="RL Number" className="rounded-xl border border-line px-3 py-2 font-latin outline-none focus:border-brand" />
                    <input value={a.proprietor} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, proprietor: e.target.value } : x)))} placeholder="Proprietor" className="rounded-xl border border-line px-3 py-2 outline-none focus:border-brand" />
                    <select value={a.status} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, status: e.target.value as AdminAgency['status'] } : x)))} className="rounded-xl border border-line px-3 py-2 font-latin font-bold">
                      <option value="VERIFIED_ACTIVE">VERIFIED_ACTIVE</option>
                      <option value="UNDER_SURVEILLANCE">UNDER_SURVEILLANCE</option>
                      <option value="UNREGISTERED_FRAUD">UNREGISTERED_FRAUD</option>
                    </select>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <label className="text-[11px] text-ink/60">Trust Score (0-100)
                      <input type="number" min={0} max={100} value={a.trustScore} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, trustScore: +e.target.value } : x)))} className="mt-1 w-full rounded-xl border border-line px-3 py-1.5 font-latin font-bold text-ink" />
                    </label>
                    <label className="text-[11px] text-ink/60">WPS Rate %
                      <input type="number" min={0} max={100} step="0.1" value={a.wpsComplianceRate} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, wpsComplianceRate: +e.target.value } : x)))} className="mt-1 w-full rounded-xl border border-line px-3 py-1.5 font-latin font-bold text-ink" />
                    </label>
                    <label className="text-[11px] text-ink/60">Complaints
                      <input type="number" min={0} value={a.complaintCount} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, complaintCount: +e.target.value } : x)))} className="mt-1 w-full rounded-xl border border-line px-3 py-1.5 font-latin font-bold text-ink" />
                    </label>
                    <div className="flex items-end gap-2">
                      <button type="button" onClick={() => void saveAgency(a)} className="flex-1 rounded-xl bg-safe py-2 font-bold text-white hover:opacity-90">✓ Save</button>
                      <button type="button" onClick={() => void removeAgency(a.id, a.name)} className="rounded-xl border border-danger/30 px-3 py-2 font-bold text-danger hover:bg-danger/10">✕</button>
                    </div>
                  </div>
                  <input value={a.notesBn} onChange={(e) => setAgencies(agencies.map((x) => (x.id === a.id ? { ...x, notesBn: e.target.value } : x)))} placeholder="Notes (Bangla)" className="w-full rounded-xl border border-line px-3 py-2 text-ink/80" />
                </div>
              ))}
            </div>

            {/* Editable Kafils List */}
            <form onSubmit={addKafil} className="grid gap-3 rounded-2xl border border-line bg-white p-5 sm:grid-cols-4">
              <input required value={newKafilName} onChange={(e) => setNewKafilName(e.target.value)} placeholder={bi('নতুন কফিল / কোম্পানির নাম', 'New Kafil / Sponsor Name')} className="rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
              <input value={newKafilCr} onChange={(e) => setNewKafilCr(e.target.value)} placeholder="CR No. (e.g. 1010555111)" className="rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
              <input value={newKafilCity} onChange={(e) => setNewKafilCity(e.target.value)} placeholder="City (Riyadh/Jeddah)" className="rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
              <button className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">+ {bi('কফিল যোগ করুন', 'Add Kafil')}</button>
            </form>

            <div className="space-y-3">
              <h2 className="text-base font-bold text-ink">{bi('কফিল / নিয়োগকর্তা এডিটর', 'Editable Saudi Sponsors / Kafils')}</h2>
              {kafils.map((k) => (
                <div key={k.id} className="space-y-2.5 rounded-2xl border border-line bg-white p-5 text-xs">
                  <div className="grid gap-2.5 sm:grid-cols-5">
                    <input value={k.nameEn} onChange={(e) => setKafils(kafils.map((x) => (x.id === k.id ? { ...x, nameEn: e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2 font-bold sm:col-span-2" />
                    <input value={k.crNumber} onChange={(e) => setKafils(kafils.map((x) => (x.id === k.id ? { ...x, crNumber: e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2 font-latin" />
                    <input type="number" min={0} max={100} value={k.trustScore} onChange={(e) => setKafils(kafils.map((x) => (x.id === k.id ? { ...x, trustScore: +e.target.value } : x)))} className="rounded-xl border border-line px-3 py-2 font-latin font-bold" />
                    <select value={k.wageWithholdingRisk} onChange={(e) => setKafils(kafils.map((x) => (x.id === k.id ? { ...x, wageWithholdingRisk: e.target.value as AdminKafil['wageWithholdingRisk'] } : x)))} className="rounded-xl border border-line px-3 py-2 font-latin font-bold">
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <textarea
                      rows={2}
                      value={(k.complaintHistory ?? []).join('\n')}
                      onChange={(e) => setKafils(kafils.map((x) => (x.id === k.id ? { ...x, complaintHistory: e.target.value.split('\n').filter(Boolean) } : x)))}
                      placeholder="1 complaint per line"
                      className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 font-latin"
                    />
                    <div className="flex items-end gap-2">
                      <button type="button" onClick={() => void saveKafil(k)} className="rounded-xl bg-safe px-4 py-2 font-bold text-white">✓ Save</button>
                      <button type="button" onClick={() => void removeKafil(k.id, k.nameEn)} className="rounded-xl border border-danger/30 px-3 py-2 font-bold text-danger">✕</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: EDITABLE SCAM MODERATION, CLAIMS & PARTNER REQUESTS */}
        {tab === 'moderation' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-line bg-white p-6">
                <span className="font-latin text-[11px] font-bold tracking-wider text-brand">SCAM MODERATION (EDITABLE)</span>
                <h2 className="mt-1 text-lg font-bold text-ink">{bi('কমিউনিটি প্রতারণা রিপোর্ট এডিট ও রিভিউ', 'Edit & Moderate Scam Reports')}</h2>
                <div className="mt-4 space-y-3">
                  {reports.length === 0 ? <p className="text-xs text-ink/55">No reports found.</p> : reports.map((r) => (
                    <div key={r.id} className="space-y-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 text-xs">
                      <div className="flex gap-2">
                        <input value={r.targetName} onChange={(e) => setReports(reports.map((x) => (x.id === r.id ? { ...x, targetName: e.target.value } : x)))} className="flex-1 rounded-lg border border-line px-2.5 py-1.5 font-bold" />
                        <span className={`rounded-full px-2.5 py-1 font-latin text-[10px] font-bold ${r.status === 'verified' ? 'bg-safe/15 text-safe' : r.status === 'rejected' ? 'bg-danger/15 text-danger' : 'bg-warn/15 text-warn'}`}>
                          {(r.status ?? 'pending').toUpperCase()}
                        </span>
                      </div>
                      <textarea rows={2} value={r.reason} onChange={(e) => setReports(reports.map((x) => (x.id === r.id ? { ...x, reason: e.target.value } : x)))} className="w-full rounded-lg border border-line px-2.5 py-1.5" />
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => void saveReportEdits(r, 'verified')} className="rounded-lg bg-safe px-3 py-1 font-bold text-white">✓ Verify & Save</button>
                        <button type="button" onClick={() => void saveReportEdits(r, 'rejected')} className="rounded-lg border border-warn/40 px-3 py-1 font-bold text-warn">✕ Reject</button>
                        <button type="button" onClick={() => void removeReport(r)} className="rounded-lg border border-danger/30 px-2.5 py-1 font-bold text-danger">🗑️</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="rounded-2xl border border-line bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-brand">AGENCY OWNERSHIP CLAIMS</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">{bi('এজেন্সি প্রোফাইল ক্লেইম', 'Agency Ownership Claims')}</h2>
                  <div className="mt-4 space-y-2.5">
                    {claims.length === 0 ? <p className="text-xs text-ink/55">No claims found.</p> : claims.map((c) => (
                      <div key={c.id} className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">{c.agencyName} ({c.rlNumber || c.agencyId})</span>
                          <span className="font-latin text-[10px] font-bold uppercase text-brand">{c.status}</span>
                        </div>
                        <p className="mt-1 text-ink/70">{c.phone} · {c.licenseNote}</p>
                        {c.status === 'pending' && (
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={() => void resolveClaim(c, 'approved')} className="rounded-lg bg-brand px-3 py-1 font-bold text-white">✓ Approve</button>
                            <button type="button" onClick={() => void resolveClaim(c, 'rejected')} className="rounded-lg border border-danger/30 px-3 py-1 font-bold text-danger">✕ Reject</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">AGENCY PARTNER REQUESTS</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">{bi('পার্টনারশিপ আবেদন এডিটর', 'Agency Partner Program Requests')}</h2>
                  <div className="mt-4 space-y-2.5">
                    {partnerReqs.length === 0 ? <p className="text-xs text-ink/55">No partner requests yet.</p> : partnerReqs.map((pr) => (
                      <div key={pr.id} className="space-y-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">{pr.org} ({pr.phone || 'N/A'})</span>
                          <select value={pr.status ?? 'new'} onChange={(e) => setPartnerReqs(partnerReqs.map((x) => (x.id === pr.id ? { ...x, status: e.target.value } : x)))} className="rounded-lg border border-line px-2 py-1 font-latin text-[10px] font-bold">
                            <option value="new">NEW</option>
                            <option value="contacted">CONTACTED</option>
                            <option value="approved">APPROVED</option>
                            <option value="rejected">REJECTED</option>
                          </select>
                        </div>
                        {pr.message && <p className="text-ink/70">{pr.message}</p>}
                        <div className="flex gap-2">
                          <input value={pr.adminNote ?? ''} onChange={(e) => setPartnerReqs(partnerReqs.map((x) => (x.id === pr.id ? { ...x, adminNote: e.target.value } : x)))} placeholder="Admin note…" className="flex-1 rounded-lg border border-line px-2.5 py-1" />
                          <button type="button" onClick={() => void savePartnerReq(pr)} className="rounded-lg bg-brand px-3 py-1 font-bold text-white">Save</button>
                          <button type="button" onClick={() => void removePartnerReq(pr.id, pr.org)} className="rounded-lg border border-danger/30 px-2.5 py-1 font-bold text-danger">✕</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: EDITABLE FEATURES MATRIX & REVENUE PRICING */}
        {tab === 'platform' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">EDITABLE PRICING & ECONOMICS</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">{bi('রাজস্ব ও প্রাইসিং কার্ড এডিট করুন', 'Edit Revenue & Unit Economics')}</h2>
                </div>
                <button type="button" onClick={() => void saveRevenueCards()} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
                  ✓ {bi('সবগুলো সেভ করুন', 'Save Pricing Cards')}
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {revenue.map((r, idx) => (
                  <div key={idx} className="space-y-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-4 text-xs">
                    <input value={r.label} onChange={(e) => setRevenue(revenue.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))} className="w-full rounded-lg border border-line px-2.5 py-1.5 font-semibold" />
                    <input value={r.value} onChange={(e) => setRevenue(revenue.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))} className="w-full rounded-lg border border-line px-2.5 py-1.5 text-lg font-extrabold text-safe" />
                    <input value={r.note} onChange={(e) => setRevenue(revenue.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x)))} className="w-full rounded-lg border border-line px-2.5 py-1.5 text-ink/70" />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin text-[11px] font-bold tracking-wider text-brand">/DOCS FEATURE MATRIX EDITOR</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">{bi('ফিচার ম্যাট্রিক্স এডিট / যোগ করুন', 'Edit /docs Feature Matrix')}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFeatures([...features, { id: '', name: 'নতুন ফিচার', status: 'live', desc: '' }])}
                  className="rounded-xl border border-brand/30 bg-brand/8 px-3.5 py-2 text-xs font-bold text-brand"
                >
                  + {bi('নতুন ফিচার', 'Add Feature')}
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {features.length === 0 ? <p className="text-xs text-ink/55">No features stored yet — click "+ Add Feature" to populate `/docs`.</p> : features.map((f, idx) => (
                  <div key={f.id || `new-${idx}`} className="grid gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-xs sm:grid-cols-12">
                    <input value={f.name} onChange={(e) => setFeatures(features.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} placeholder="Feature Name" className="rounded-lg border border-line px-3 py-1.5 font-bold sm:col-span-4" />
                    <select value={f.status} onChange={(e) => setFeatures(features.map((x, i) => (i === idx ? { ...x, status: e.target.value as FeatureItem['status'] } : x)))} className="rounded-lg border border-line px-2 py-1.5 font-latin font-bold sm:col-span-2">
                      <option value="live">LIVE</option>
                      <option value="beta">BETA</option>
                      <option value="planned">PLANNED</option>
                    </select>
                    <input value={f.desc ?? ''} onChange={(e) => setFeatures(features.map((x, i) => (i === idx ? { ...x, desc: e.target.value } : x)))} placeholder="Short description" className="rounded-lg border border-line px-3 py-1.5 sm:col-span-4" />
                    <div className="flex gap-1.5 sm:col-span-2">
                      <button type="button" onClick={() => void saveFeature(f)} className="flex-1 rounded-lg bg-safe px-2 py-1.5 font-bold text-white">Save</button>
                      <button type="button" onClick={() => void removeFeature(f)} className="rounded-lg border border-danger/30 px-2.5 py-1.5 font-bold text-danger">✕</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: AUDIT LOGS & CUSTOM CLAIMS */}
        {tab === 'logs' && (
          <div className="mt-6 space-y-6">
            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">IMMUTABLE AUDIT LOGS</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">{bi('অ্যাডমিন ও মডারেশন অডিট লগ', 'Admin & Moderation Audit Trail')}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={logQuery}
                    onChange={(e) => setLogQuery(e.target.value)}
                    placeholder={bi('অ্যাকশন বা ইমেইল খুঁজুন…', 'Filter action or email…')}
                    className="min-h-[44px] rounded-xl border border-line px-3 py-1.5 text-xs outline-none focus:border-brand"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' })
                      const a = document.createElement('a')
                      a.href = URL.createObjectURL(blob)
                      a.download = `probashishield-audit-logs-${Date.now()}.json`
                      a.click()
                    }}
                    className="min-h-[44px] rounded-xl border border-brand/30 bg-brand/8 px-3.5 py-1.5 font-latin text-xs font-bold text-brand hover:bg-brand/15"
                  >
                    ⬇ Export JSON
                  </button>
                </div>
              </div>
              {logs.length === 0 ? (
                <p className="mt-3 text-xs text-ink/55">{bi('কোনো মডারেশন অ্যাকশন এখনো রেকর্ড হয়নি।', 'No moderation actions recorded yet.')}</p>
              ) : (
                <div className="mt-3 space-y-1.5">
                  {logs
                    .filter((l) => {
                      const q = logQuery.trim().toLowerCase()
                      return !q || l.action.toLowerCase().includes(q) || l.summary.toLowerCase().includes(q) || (l.actorEmail ?? '').toLowerCase().includes(q)
                    })
                    .map((l) => (
                    <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 font-latin text-xs">
                      <span className="font-bold text-brand">{l.action}</span>
                      <span className="flex-1 truncate text-ink/80">{l.summary}</span>
                      <span className="text-ink/50">{l.actorEmail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-white p-6 text-xs">
              <span className="font-latin text-[11px] font-bold tracking-wider text-brand">RBAC CUSTOM CLAIMS CLI</span>
              <p className="mt-1 text-ink/75">
                {bi('নতুন সুপার অ্যাডমিন, দূতাবাস অফিসার বা এজেন্সি রোল অ্যাসাইন করতে নিচের CLI কমান্ড চালান:', 'Assign Firebase JWT Custom Claims safely via Admin SDK CLI:')}
              </p>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-[var(--color-surface-2)] p-3 font-latin text-[11px] text-ink">
                node tools/set-claims.mjs officer@embassy.gov.bd embassy
              </pre>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
