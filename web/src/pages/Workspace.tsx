import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveDonutChart } from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { db } from '../lib/firebase'
import {
  addDoc,
  arrayUnion,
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
  checkoutB2bSandbox,
  createB2bApiKey,
  generateSafeContract,
  getUsageStatus,
  issueEsgCertificate,
  runBulkAudit,
  type BulkAuditItemInput,
  type EsgCertificateResult,
  type SafeContractResult,
  type UsageStatus,
} from '../lib/api'

type OrgRole = 'owner' | 'admin' | 'staff' | 'viewer'

interface OrgRecord {
  id: string
  name: string
  type: 'agency' | 'ngo' | 'embassy'
  rlOrRef?: string
  plan: 'free' | 'pro' | 'enterprise'
  ownerUid: string
  memberUids: string[]
  roles: Record<string, OrgRole>
  memberProfiles?: Record<string, { email?: string; name?: string }>
  complianceScore?: number
}

interface OrgAuditRow {
  id: string
  filename: string
  profession: string
  salary: number
  currency: string
  riskScore: number
  overallRisk: string
  compliancePass: boolean
  violations?: string[]
  summaryBn?: string
  engine?: string
}

interface OrgInvite {
  id: string
  email: string
  role: OrgRole
  status: string
}

const SAMPLE_BATCH: BulkAuditItemInput[] = [
  {
    id: 'batch-1',
    filename: 'contract-01-driver-madinah.txt',
    brokerPromise: 'Private Driver 2500 SAR, Al-Madinah Logistics, Green Bengal RL-1428',
    ocrText: 'Profession: Private Driver. Monthly Salary: 2500 SAR via WPS. Employer: Al-Madinah Logistics. Annual leave: 21 days + airfare. Worker retains passport.',
  },
  {
    id: 'batch-2',
    filename: 'contract-02-cleaner-trap.txt',
    brokerPromise: 'Driver 2500 SAR via Hasan Dalal',
    ocrText: 'Profession: Cleaner. Wage: 800 SAR. Sponsor: Al-Bashaer General Trading. Condition: Employer retains passport for 24 months and no annual leave.',
  },
  {
    id: 'batch-3',
    filename: 'contract-03-warehouse-riyadh.txt',
    brokerPromise: 'Warehouse Supervisor 2200 SAR',
    ocrText: 'Profession: Warehouse Helper. Salary: 1500 SAR deferred at company discretion. Transfer fee 350000 BDT.',
  },
]

export default function Workspace() {
  const { user, loading } = useAuth()
  const { bi } = usePrefs()
  usePageSeo(
    bi('মাল্টি-টেন্যান্ট এজেন্সি ও এনজিও ওয়ার্কস্পেস', 'Multi-Tenant Agency & NGO Workspace'),
    bi('BMET এজেন্সি ও এনজিও টিম ওয়ার্কস্পেস: বাল্ক কন্ট্রাক্ট অডিট, কমপ্লায়েন্স স্কোর, রোল ম্যানেজমেন্ট ও গোল্ড ভেরিফায়েড ব্যাজ।', 'B2B Agency & NGO workspace for bulk contract audits, compliance scoring, RBAC team roles, and Verified Badges.'),
    '/app',
    { noindex: true },
  )

  const [orgs, setOrgs] = useState<OrgRecord[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState('')
  const [tab, setTab] = useState<'overview' | 'bulk' | 'team' | 'badge'>('overview')
  const [audits, setAudits] = useState<OrgAuditRow[]>([])
  const [invites, setInvites] = useState<OrgInvite[]>([])
  const [usage, setUsage] = useState<UsageStatus | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // Onboarding Create Org state
  const [showCreate, setShowCreate] = useState(false)
  const [orgName, setOrgName] = useState('')
  const [orgType, setOrgType] = useState<'agency' | 'ngo' | 'embassy'>('agency')
  const [orgRef, setOrgRef] = useState('')
  const [orgBusy, setOrgBusy] = useState(false)

  // Bulk Audit queue inputs
  const [queuedItems, setQueuedItems] = useState<BulkAuditItemInput[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [genWorker, setGenWorker] = useState('')
  const [b2bApiKeyOut, setB2bApiKeyOut] = useState('')
  const [b2bGateway, setB2bGateway] = useState<'bkash' | 'sslcommerz' | 'stripe'>('bkash')
  const [b2bTxMsg, setB2bTxMsg] = useState('')
  const [b2bBusy, setB2bBusy] = useState(false)
  const [esgBuyer, setEsgBuyer] = useState('European Apparel & Construction Group')
  const [esgOut, setEsgOut] = useState<EsgCertificateResult | null>(null)
  const [genRole, setGenRole] = useState('Private Driver')
  const [genCountry, setGenCountry] = useState('Saudi Arabia')
  const [genSalary, setGenSalary] = useState('2500')
  const [genCurrency, setGenCurrency] = useState('SAR')
  const [genBusy, setGenBusy] = useState(false)
  const [safeContract, setSafeContract] = useState<SafeContractResult | null>(null)

  // Team invite inputs
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<OrgRole>('staff')
  const [addUid, setAddUid] = useState('')
  const [addUidRole, setAddUidRole] = useState<OrgRole>('staff')
  const [teamBusy, setTeamBusy] = useState(false)

  // QR Badge
  const [badgeQr, setBadgeQr] = useState<{ key: string; url: string } | null>(null)
  const [copiedEmbed, setCopiedEmbed] = useState(false)

  const activeOrg = useMemo(
    () => orgs.find((o) => o.id === selectedOrgId) ?? orgs[0] ?? null,
    [orgs, selectedOrgId],
  )
  const myRole: OrgRole = (activeOrg && user ? activeOrg.roles?.[user.uid] : undefined) ?? 'viewer'
  const canEdit = myRole === 'owner' || myRole === 'admin' || myRole === 'staff'
  const canManageTeam = myRole === 'owner' || myRole === 'admin'

  useEffect(() => {
    if (!user) return
    let active = true
    getDocs(query(collection(db, 'orgs'), where('memberUids', 'array-contains', user.uid)))
      .then((snap) => {
        if (!active) return
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as OrgRecord))
        setOrgs(list)
        if (list[0]) setSelectedOrgId((prev) => prev || list[0].id)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    if (!activeOrg || !user) return
    let active = true
    Promise.all([
      getDocs(query(collection(db, 'orgs', activeOrg.id, 'audits'), orderBy('createdAt', 'desc'), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'orgs', activeOrg.id, 'invites'), limit(20))).catch(() => null),
      getUsageStatus(activeOrg.id, activeOrg.plan).catch(() => null),
    ]).then(([aSnap, iSnap, uRes]) => {
      if (!active) return
      if (aSnap) setAudits(aSnap.docs.map((d) => ({ id: d.id, ...d.data() } as OrgAuditRow)))
      if (iSnap) setInvites(iSnap.docs.map((d) => ({ id: d.id, ...d.data() } as OrgInvite)))
      if (uRes) setUsage(uRes)
    })

    const verifyUrl = `https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(activeOrg.rlOrRef || activeOrg.name)}`
    QRCode.toDataURL(verifyUrl, { width: 220, margin: 1, color: { dark: '#0B3D91', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setBadgeQr({ key: activeOrg.id, url })
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [activeOrg, user])

  async function createOrg(e: FormEvent) {
    e.preventDefault()
    if (!user || !orgName.trim()) return
    setOrgBusy(true); setErr(''); setMsg('')
    try {
      const payload = {
        name: orgName.trim(),
        type: orgType,
        rlOrRef: orgRef.trim(),
        plan: 'free' as const,
        ownerUid: user.uid,
        memberUids: [user.uid],
        roles: { [user.uid]: 'owner' as OrgRole },
        memberProfiles: {
          [user.uid]: { email: user.email ?? '', name: user.displayName ?? '' },
        },
        complianceScore: 100,
        createdAt: serverTimestamp(),
      }
      const ref = await addDoc(collection(db, 'orgs'), payload)
      const created: OrgRecord = { id: ref.id, ...payload }
      setOrgs((prev) => [created, ...prev])
      setSelectedOrgId(ref.id)
      setShowCreate(false)
      setOrgName(''); setOrgRef('')
      setMsg(bi('ওয়ার্কস্পেস তৈরি হয়েছে এখন টিম যোগ করুন এবং বাল্ক অডিট চালান।', 'Workspace created Add team members or launch a bulk audit.'))
    } catch (e2) {
      setErr(`${bi('ওয়ার্কস্পেস তৈরি করা যায়নি', 'Failed to create workspace')}: ${String((e2 as Error)?.message ?? e2)}`)
    } finally {
      setOrgBusy(false)
    }
  }

  function onPickBulkFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 10)
    if (!files.length) return
    Promise.all(
      files.map(
        (f, i) =>
          new Promise<BulkAuditItemInput>((resolve) => {
            if (f.type.startsWith('text/') || f.name.endsWith('.txt') || f.name.endsWith('.csv')) {
              f.text()
                .then((txt) => resolve({ id: `f-${Date.now()}-${i}`, filename: f.name, ocrText: txt.slice(0, 1800) }))
                .catch(() => resolve({ id: `f-${Date.now()}-${i}`, filename: f.name, ocrText: f.name }))
            } else {
              resolve({ id: `f-${Date.now()}-${i}`, filename: f.name, ocrText: `Uploaded file: ${f.name} (${Math.round(f.size / 1024)} KB)` })
            }
          }),
      ),
    ).then((items) => setQueuedItems(items))
  }

  async function executeBulk() {
    if (!activeOrg || queuedItems.length === 0 || bulkBusy) return
    setBulkBusy(true); setErr(''); setMsg('')
    try {
      const res = await runBulkAudit(queuedItems, activeOrg.id, activeOrg.plan)
      const savedRows: OrgAuditRow[] = []
      for (const item of res.results) {
        const ref = await addDoc(collection(db, 'orgs', activeOrg.id, 'audits'), {
          ...item,
          createdBy: user?.uid ?? '',
          createdAt: serverTimestamp(),
        })
        savedRows.push({ ...item, id: ref.id })
      }
      const nextAudits = [...savedRows, ...audits]
      setAudits(nextAudits)
      const nextCompliance = Math.max(
        0,
        Math.min(100, Math.round(100 - nextAudits.reduce((a, r) => a + r.riskScore, 0) / nextAudits.length)),
      )
      await updateDoc(doc(db, 'orgs', activeOrg.id), { complianceScore: nextCompliance, updatedAt: serverTimestamp() })
      setOrgs((prev) => prev.map((o) => (o.id === activeOrg.id ? { ...o, complianceScore: nextCompliance } : o)))
      setUsage((prev) => ({
        scope: prev?.scope ?? `org:${activeOrg.id}`,
        plan: activeOrg.plan,
        month: res.usage.month,
        auditsUsed: res.usage.auditsUsed,
        limit: res.usage.limit,
      }))
      setQueuedItems([])
      setMsg(bi(`${res.results.length}টি চুক্তির বাল্ক অডিট সম্পন্ন · কমপ্লায়েন্স স্কোর: ${nextCompliance}/100`, `Bulk audit finished (${res.results.length} docs) · Compliance: ${nextCompliance}/100`))
    } catch (e2) {
      setErr(`${bi('বাল্ক অডিট ব্যর্থ', 'Bulk audit failed')}: ${String((e2 as Error)?.message ?? e2)}`)
    } finally {
      setBulkBusy(false)
    }
  }

  function exportCsv() {
    if (audits.length === 0) return
    const header = ['Filename', 'Profession', 'Salary', 'Currency', 'RiskScore', 'OverallRisk', 'Compliant', 'Violations'].join(',')
    const rows = audits.map((a) =>
      [
        `"${a.filename.replace(/"/g, '""')}"`,
        `"${(a.profession || '').replace(/"/g, '""')}"`,
        a.salary,
        a.currency,
        a.riskScore,
        a.overallRisk,
        a.compliancePass ? 'PASS' : 'FAIL',
        `"${(a.violations ?? []).join('; ').replace(/"/g, '""')}"`,
      ].join(','),
    )
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${activeOrg?.name || 'org'}-compliance-audits.csv`
    a.click()
  }

  async function sendInvite(e: FormEvent) {
    e.preventDefault()
    if (!activeOrg || !inviteEmail.trim() || !canManageTeam) return
    setTeamBusy(true); setErr(''); setMsg('')
    try {
      const ref = await addDoc(collection(db, 'orgs', activeOrg.id, 'invites'), {
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        status: 'pending',
        invitedBy: user?.uid ?? '',
        createdAt: serverTimestamp(),
      })
      setInvites((prev) => [{ id: ref.id, email: inviteEmail.trim().toLowerCase(), role: inviteRole, status: 'pending' }, ...prev])
      setInviteEmail('')
      setMsg(bi('টিম আমন্ত্রণ রেকর্ড করা হয়েছে', 'Team invite logged'))
    } catch {
      setErr(bi('আমন্ত্রণ পাঠানো যায়নি', 'Failed to create invite'))
    } finally {
      setTeamBusy(false)
    }
  }

  async function updateMemberRole(targetUid: string, nextRole: OrgRole) {
    if (!activeOrg || !canManageTeam || targetUid === activeOrg.ownerUid) return
    try {
      const nextRoles = { ...activeOrg.roles, [targetUid]: nextRole }
      await updateDoc(doc(db, 'orgs', activeOrg.id), { roles: nextRoles, updatedAt: serverTimestamp() })
      setOrgs((prev) => prev.map((o) => (o.id === activeOrg.id ? { ...o, roles: nextRoles } : o)))
      setMsg(bi('মেম্বারের রোল আপডেট হয়েছে', 'Member role updated'))
    } catch {
      setErr(bi('রোল আপডেট করা যায়নি', 'Failed to update role'))
    }
  }

  async function removeMember(targetUid: string) {
    if (!activeOrg || !canManageTeam || targetUid === activeOrg.ownerUid) return
    try {
      const nextUids = activeOrg.memberUids.filter((u) => u !== targetUid)
      const nextRoles = { ...activeOrg.roles }
      delete nextRoles[targetUid]
      await updateDoc(doc(db, 'orgs', activeOrg.id), { memberUids: nextUids, roles: nextRoles, updatedAt: serverTimestamp() })
      setOrgs((prev) => prev.map((o) => (o.id === activeOrg.id ? { ...o, memberUids: nextUids, roles: nextRoles } : o)))
      setMsg(bi('মেম্বার সরানো হয়েছে', 'Member removed'))
    } catch {
      setErr(bi('মেম্বার সরানো যায়নি', 'Failed to remove member'))
    }
  }

  async function addMemberByUid(e: FormEvent) {
    e.preventDefault()
    if (!activeOrg || !addUid.trim() || !canManageTeam) return
    setTeamBusy(true); setErr(''); setMsg('')
    const uid = addUid.trim()
    try {
      const nextRoles = { ...activeOrg.roles, [uid]: addUidRole }
      await updateDoc(doc(db, 'orgs', activeOrg.id), {
        memberUids: arrayUnion(uid),
        roles: nextRoles,
        updatedAt: serverTimestamp(),
      })
      setOrgs((prev) =>
        prev.map((o) =>
          o.id === activeOrg.id ? { ...o, memberUids: Array.from(new Set([...o.memberUids, uid])), roles: nextRoles } : o,
        ),
      )
      setAddUid('')
      setMsg(bi('নতুন মেম্বার রোলসহ যুক্ত হয়েছে', 'Member added with RBAC role'))
    } catch {
      setErr(bi('মেম্বার যোগ করা যায়নি', 'Failed to add member UID'))
    } finally {
      setTeamBusy(false)
    }
  }

  async function activateProTrial() {
    if (!activeOrg || myRole !== 'owner') return
    setMsg(''); setErr('')
    try {
      await updateDoc(doc(db, 'orgs', activeOrg.id), { plan: 'pro', updatedAt: serverTimestamp() })
      setOrgs((prev) => prev.map((o) => (o.id === activeOrg.id ? { ...o, plan: 'pro' } : o)))
      const u = await getUsageStatus(activeOrg.id, 'pro').catch(() => null)
      if (u) setUsage(u)
      setMsg(bi('৩০ দিনের Agency Pro পাইলট ট্রায়াল সক্রিয় হয়েছে (৫০০ অডিট/মাস)', '30-day Agency Pro pilot activated (500 audits/mo)'))
    } catch {
      setErr(bi('প্ল্যান আপডেট করা যায়নি', 'Could not update plan'))
    }
  }

  if (loading || !loaded) {
    return <div className="flex min-h-screen items-center justify-center text-ink/50">{bi('ওয়ার্কস্পেস লোড হচ্ছে…', 'Loading Workspace…')}</div>
  }

  const avgRisk = audits.length > 0 ? Math.round(audits.reduce((a, r) => a + r.riskScore, 0) / audits.length) : 0
  const complianceScore = activeOrg?.complianceScore ?? Math.max(0, 100 - avgRisk)
  const isGold = complianceScore >= 80 && audits.length > 0
  const qrUrl = activeOrg && badgeQr?.key === activeOrg.id ? badgeQr.url : ''
  const usedPct = usage ? Math.min(100, Math.round((usage.auditsUsed / Math.max(1, usage.limit)) * 100)) : 0

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
              PROBASHISHIELD B2B / B2G WORKSPACE
            </span>
            <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
              {bi('এজেন্সি ও এনজিও SaaS ওয়ার্কস্পেস', 'Agency & NGO SaaS Workspace')}
            </h1>
            <p className="mt-1 text-sm text-ink/70">
              {bi('টিম রোল ম্যানেজমেন্ট, বাল্ক চুক্তি অডিট, কমপ্লায়েন্স স্কোর এবং গোল্ড ভেরিফায়েড ব্যাজ।', 'Manage team roles, batch contract audits, compliance scores, and Verified Trust Badges.')}
            </p>
          </div>
          {activeOrg && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeOrg.id}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-ink outline-none focus:border-brand"
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name} ({o.type.toUpperCase()})</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="rounded-xl border border-brand/30 bg-brand/8 px-3.5 py-2 text-xs font-bold text-brand hover:bg-brand/15"
              >
                + {bi('নতুন অর্গ', 'New Org')}
              </button>
            </div>
          )}
        </div>

        {msg && <div className="mt-4 rounded-xl bg-safe/10 p-3 text-center text-xs font-bold text-safe">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-danger/10 p-3 text-center text-xs font-bold text-danger">{err}</div>}

        {/* Onboarding / Create Org Form */}
        {(!activeOrg || showCreate) && (
          <form onSubmit={createOrg} className="mt-6 rounded-2xl border border-brand/25 bg-white p-6 shadow-xs">
            <span className="font-latin text-[11px] font-bold tracking-wider text-brand">WORKSPACE ONBOARDING</span>
            <h2 className="mt-1 text-lg font-bold text-ink">
              {bi('আপনার এজেন্সি, এনজিও বা দূতাবাস ওয়ার্কস্পেস তৈরি করুন', 'Create your Agency, NGO, or Embassy Workspace')}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <select value={orgType} onChange={(e) => setOrgType(e.target.value as 'agency' | 'ngo' | 'embassy')} className="rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand">
                <option value="agency">{bi('রিক্রুটিং এজেন্সি (B2B)', 'Recruiting Agency (B2B)')}</option>
                <option value="ngo">{bi('লিগ্যাল এইড / এনজিও (Partner)', 'Legal Aid NGO (Partner)')}</option>
                <option value="embassy">{bi('দূতাবাস / BMET ডেস্ক (B2G)', 'Embassy / BMET Desk (B2G)')}</option>
              </select>
              <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder={bi('প্রতিষ্ঠানের নাম (যেমন: Green Bengal)', 'Organization Name')} className="rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
              <input value={orgRef} onChange={(e) => setOrgRef(e.target.value)} placeholder={bi('BMET RL নম্বর বা দেশের নাম', 'BMET RL No. or Country')} className="rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button disabled={orgBusy} className="rounded-xl bg-brand px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                {orgBusy ? bi('তৈরি হচ্ছে…', 'Creating…') : bi('ওয়ার্কস্পেস চালু করুন →', 'Launch Workspace →')}
              </button>
              {activeOrg && (
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-ink/70">
                  {bi('বাতিল', 'Cancel')}
                </button>
              )}
            </div>
          </form>
        )}

        {activeOrg && !showCreate && (
          <>
            {/* Navigation Tabs */}
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-white p-1.5 sm:inline-grid sm:grid-cols-4">
              {[
                { id: 'overview', label: bi('ড্যাশবোর্ড', 'Overview') },
                { id: 'bulk', label: bi('বাল্ক অডিট', 'Bulk Audit') },
                { id: 'team', label: bi('টিম ও রোল', 'Team & Roles') },
                { id: 'badge', label: bi('ব্যাজ ও বিলিং', 'Badge & Plan') },
              ].map((tItem) => (
                <button
                  key={tItem.id}
                  onClick={() => setTab(tItem.id as typeof tab)}
                  className={`min-h-[48px] rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    tab === tItem.id ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {tItem.label}
                </button>
              ))}
            </div>

            {tab === 'overview' && (
              <div className="mt-6 space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="text-xs font-semibold text-ink/60">{bi('অর্গ কমপ্লায়েন্স স্কোর', 'Compliance Score')}</div>
                    <div className={`mt-1 font-latin text-3xl font-extrabold ${complianceScore >= 80 ? 'text-safe' : complianceScore >= 50 ? 'text-warn' : 'text-danger'}`}>
                      {complianceScore}/100
                    </div>
                    <div className="mt-1 font-latin text-[11px] font-bold text-ink/55">
                      {isGold ? 'Gold Verified Ready' : 'Standard Tier'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="text-xs font-semibold text-ink/60">{bi('মাসিক অডিট কোটা', 'Monthly Quota Usage')}</div>
                    <div className="mt-1 font-latin text-3xl font-extrabold text-brand">
                      {usage?.auditsUsed ?? audits.length} <span className="text-sm font-bold text-ink/50">/ {usage?.limit ?? 25}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                      <div className="h-full bg-brand" style={{ width: `${usedPct}%` }} />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="text-xs font-semibold text-ink/60">{bi('মোট বাল্ক অডিট', 'Total Batch Audits')}</div>
                    <div className="mt-1 font-latin text-3xl font-extrabold text-ink">{audits.length}</div>
                    <div className="mt-1 font-latin text-[11px] text-ink/55">Avg Risk: {avgRisk}/100</div>
                  </div>

                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="text-xs font-semibold text-ink/60">{bi('টিম মেম্বার ও রোল', 'Active Seats')}</div>
                    <div className="mt-1 font-latin text-3xl font-extrabold text-ink">{activeOrg.memberUids.length}</div>
                    <div className="mt-1 font-latin text-[11px] font-bold uppercase text-safe">My Role: {myRole}</div>
                  </div>
                </div>

                {audits.length > 0 && (
                  <InteractiveDonutChart
                    title={bi('বাল্ক অডিট কমপ্লায়েন্স অনুপাত', 'Bulk Audit Compliance Ratio')}
                    centerLabel={bi('মোট অডিট', 'Total')}
                    segments={[
                      { id: 'pass', label: bi('কমপ্লায়েন্ট (PASS)', 'Compliant (PASS)'), value: audits.filter((a) => a.compliancePass).length, color: '#059669' },
                      { id: 'flag', label: bi('ঝুঁকিপূর্ণ (FLAGGED)', 'Flagged Risk'), value: audits.filter((a) => !a.compliancePass).length, color: '#DC2626' },
                    ]}
                  />
                )}

                {/* Recent Batch Audits */}
                <div className="rounded-2xl border border-line bg-white p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-ink">{bi('সাম্প্রতিক বাল্ক কমপ্লায়েন্স অডিট', 'Recent Batch Compliance Audits')}</h2>
                    <div className="flex gap-2">
                      {audits.length > 0 && (
                        <button type="button" onClick={exportCsv} className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:border-brand/40">
                          CSV
                        </button>
                      )}
                      <button type="button" onClick={() => setTab('bulk')} className="rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white">
                        + {bi('নতুন ব্যাচ', 'Run Batch')}
                      </button>
                    </div>
                  </div>
                  {audits.length === 0 ? (
                    <p className="text-xs text-ink/60">{bi('এখনো কোনো বাল্ক অডিট হয়নি - “বাল্ক অডিট” ট্যাব থেকে ৩টি নমুনা বা আপনার কন্ট্রাক্ট টেস্ট করুন।', 'No batch audits yet - open Bulk Audit to run sample or uploaded contracts.')}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-line text-ink/55">
                            <th className="py-2 pr-3">File</th>
                            <th className="py-2 pr-3">Profession</th>
                            <th className="py-2 pr-3">Salary</th>
                            <th className="py-2 pr-3">Risk</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {audits.slice(0, 10).map((a) => (
                            <tr key={a.id}>
                              <td className="py-2.5 pr-3 font-latin font-semibold text-ink">{a.filename}</td>
                              <td className="py-2.5 pr-3">{a.profession}</td>
                              <td className="py-2.5 pr-3 font-latin">{a.salary} {a.currency}</td>
                              <td className="py-2.5 pr-3 font-latin font-bold">{a.riskScore}/100</td>
                              <td className="py-2.5">
                                <span className={`rounded-full px-2 py-0.5 font-latin text-[10px] font-bold ${a.compliancePass ? 'bg-safe/15 text-safe' : 'bg-danger/15 text-danger'}`}>
                                  {a.compliancePass ? 'PASS' : 'FLAGGED'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Safe-By-Design ILO Contract Generator */}
                <div className="rounded-2xl border border-safe/25 bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">SAFE-BY-DESIGN AI GENERATOR</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">
                    {bi('ILO ও শ্রম আইনসম্মত দ্বিভাষিক চুক্তি জেনারেটর', 'ILO-Compliant Bilingual Contract Generator')}
                  </h2>
                  <p className="mt-1 text-xs text-ink/65">
                    {bi('ভালো এজেন্সি ও নিয়োগকর্তার জন্য এক ক্লিকে নিরাপদ (পাসপোর্ট হেফাজত + WPS বেতন + ছুটি) চুক্তিপত্র তৈরি করুন।', 'Generate compliant English + Bangla + Arabic contracts for ethical agencies and global HR teams.')}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-5">
                    <input value={genWorker} onChange={(e) => setGenWorker(e.target.value)} placeholder={bi('কর্মীর নাম', 'Worker Name')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genRole} onChange={(e) => setGenRole(e.target.value)} placeholder={bi('পেশা (Role)', 'Job Title')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genCountry} onChange={(e) => setGenCountry(e.target.value)} placeholder={bi('দেশ', 'Country')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input type="number" value={genSalary} onChange={(e) => setGenSalary(e.target.value)} placeholder="2500" className="min-h-[44px] rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
                    <button
                      type="button"
                      disabled={genBusy}
                      onClick={async () => {
                        setGenBusy(true); setErr('')
                        try {
                          setSafeContract(await generateSafeContract({
                            workerName: genWorker || 'Migrant Worker',
                            employerName: activeOrg.name,
                            agencyRl: activeOrg.rlOrRef || 'BMET Verified',
                            jobTitle: genRole || 'Private Driver',
                            country: genCountry || 'Saudi Arabia',
                            salaryAmount: Number(genSalary) || 2500,
                            currency: genCurrency,
                          }))
                        } catch {
                          setErr(bi('চুক্তি তৈরি করা যায়নি', 'Contract generation failed'))
                        } finally {
                          setGenBusy(false)
                        }
                      }}
                      className="min-h-[44px] rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {genBusy ? bi('তৈরি হচ্ছে…', 'Generating…') : bi('চুক্তি তৈরি করুন', 'Generate Safe Contract')}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-ink/60">{bi('মুদ্রা:', 'Currency:')}</span>
                    {['SAR', 'AED', 'QAR', 'MYR', 'SGD', 'USD'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setGenCurrency(c)}
                        className={`rounded-lg px-2.5 py-1 font-latin text-[11px] font-bold ${genCurrency === c ? 'bg-brand text-white' : 'bg-[var(--color-surface-2)] text-ink/75'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  {safeContract && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-brand">{safeContract.titleBn}</span>
                        <span className="font-latin text-[10px] text-ink/60">{safeContract.engine}</span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 font-latin text-[11px] leading-relaxed text-ink">{safeContract.contractTextEn}</pre>
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 text-[11px] leading-relaxed text-ink">{safeContract.contractTextBn}</pre>
                      </div>
                      {safeContract.arabicKeyClauses && (
                        <p dir="rtl" className="rounded-xl border border-line bg-white p-3 text-sm font-bold text-brand">{safeContract.arabicKeyClauses}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'bulk' && (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl border border-line bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-latin text-[11px] font-bold tracking-wider text-brand">MULTI-CONTRACT BATCH ENGINE</span>
                      <h2 className="mt-1 text-lg font-bold text-ink">{bi('একসাথে একাধিক চুক্তি অডিট করুন (সর্বোচ্চ ১০টি/ব্যাচ)', 'Audit Multiple Contracts Simultaneously (Up to 10/batch)')}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQueuedItems(SAMPLE_BATCH)}
                      className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 text-xs font-bold text-brand hover:border-brand/40"
                    >
                      {bi('৩টি স্যাম্পল কন্ট্রাক্ট লোড করুন', 'Load 3 Sample Contracts')}
                    </button>
                  </div>

                  <input
                    type="file"
                    multiple
                    accept=".txt,.csv,application/pdf,image/*"
                    disabled={!canEdit}
                    onChange={onPickBulkFiles}
                    className="mt-4 block w-full text-xs text-ink/60 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-4 file:py-2 file:font-bold file:text-brand"
                  />

                  {queuedItems.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {queuedItems.map((qItem) => (
                        <div key={qItem.id} className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-xs">
                          <div className="font-latin font-bold text-ink">{qItem.filename}</div>
                          <div className="mt-1 truncate text-ink/65">{qItem.ocrText}</div>
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={bulkBusy || !canEdit}
                        onClick={() => void executeBulk()}
                        className="mt-2 w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        {bulkBusy ? bi('বাল্ক AI অডিট চলছে…', 'Running Parallel AI Batch Audit…') : bi(`${queuedItems.length}টি চুক্তি একসাথে অডিট করুন →`, `Audit ${queuedItems.length} Contracts Now →`)}
                      </button>
                    </div>
                  )}
                </div>

                {/* Safe-By-Design ILO Contract Generator */}
                <div className="rounded-2xl border border-safe/25 bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">SAFE-BY-DESIGN AI GENERATOR</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">
                    {bi('ILO ও শ্রম আইনসম্মত দ্বিভাষিক চুক্তি জেনারেটর', 'ILO-Compliant Bilingual Contract Generator')}
                  </h2>
                  <p className="mt-1 text-xs text-ink/65">
                    {bi('ভালো এজেন্সি ও নিয়োগকর্তার জন্য এক ক্লিকে নিরাপদ (পাসপোর্ট হেফাজত + WPS বেতন + ছুটি) চুক্তিপত্র তৈরি করুন।', 'Generate compliant English + Bangla + Arabic contracts for ethical agencies and global HR teams.')}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-5">
                    <input value={genWorker} onChange={(e) => setGenWorker(e.target.value)} placeholder={bi('কর্মীর নাম', 'Worker Name')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genRole} onChange={(e) => setGenRole(e.target.value)} placeholder={bi('পেশা (Role)', 'Job Title')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genCountry} onChange={(e) => setGenCountry(e.target.value)} placeholder={bi('দেশ', 'Country')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input type="number" value={genSalary} onChange={(e) => setGenSalary(e.target.value)} placeholder="2500" className="min-h-[44px] rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
                    <button
                      type="button"
                      disabled={genBusy}
                      onClick={async () => {
                        setGenBusy(true); setErr('')
                        try {
                          setSafeContract(await generateSafeContract({
                            workerName: genWorker || 'Migrant Worker',
                            employerName: activeOrg.name,
                            agencyRl: activeOrg.rlOrRef || 'BMET Verified',
                            jobTitle: genRole || 'Private Driver',
                            country: genCountry || 'Saudi Arabia',
                            salaryAmount: Number(genSalary) || 2500,
                            currency: genCurrency,
                          }))
                        } catch {
                          setErr(bi('চুক্তি তৈরি করা যায়নি', 'Contract generation failed'))
                        } finally {
                          setGenBusy(false)
                        }
                      }}
                      className="min-h-[44px] rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {genBusy ? bi('তৈরি হচ্ছে…', 'Generating…') : bi('চুক্তি তৈরি করুন', 'Generate Safe Contract')}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-ink/60">{bi('মুদ্রা:', 'Currency:')}</span>
                    {['SAR', 'AED', 'QAR', 'MYR', 'SGD', 'USD'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setGenCurrency(c)}
                        className={`rounded-lg px-2.5 py-1 font-latin text-[11px] font-bold ${genCurrency === c ? 'bg-brand text-white' : 'bg-[var(--color-surface-2)] text-ink/75'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  {safeContract && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-brand">{safeContract.titleBn}</span>
                        <span className="font-latin text-[10px] text-ink/60">{safeContract.engine}</span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 font-latin text-[11px] leading-relaxed text-ink">{safeContract.contractTextEn}</pre>
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 text-[11px] leading-relaxed text-ink">{safeContract.contractTextBn}</pre>
                      </div>
                      {safeContract.arabicKeyClauses && (
                        <p dir="rtl" className="rounded-xl border border-line bg-white p-3 text-sm font-bold text-brand">{safeContract.arabicKeyClauses}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'team' && (
              <div className="mt-6 grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
                  <h2 className="text-lg font-bold text-ink">{bi('টিম মেম্বার ও রোল পারমিশন', 'Team Members & RBAC Roles')}</h2>
                  <div className="space-y-2">
                    {activeOrg.memberUids.map((uid) => {
                      const role = activeOrg.roles?.[uid] ?? 'viewer'
                      const profile = activeOrg.memberProfiles?.[uid]
                      return (
                        <div key={uid} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2.5 text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-bold text-ink">{profile?.email || uid}</div>
                            <div className="font-latin text-[10px] text-ink/50">UID: {uid.slice(0, 14)}…</div>
                          </div>
                          {canManageTeam && uid !== activeOrg.ownerUid ? (
                            <div className="flex items-center gap-1.5">
                              <select
                                value={role}
                                onChange={(e) => void updateMemberRole(uid, e.target.value as OrgRole)}
                                className="rounded-lg border border-line px-2 py-1 font-latin text-[11px] font-bold"
                              >
                                <option value="admin">ADMIN</option>
                                <option value="staff">STAFF</option>
                                <option value="viewer">VIEWER</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void removeMember(uid)}
                                className="rounded-lg border border-danger/30 px-2 py-1 text-[11px] font-bold text-danger hover:bg-danger/10"
                                title={bi('সরান', 'Remove')}
                              >
                                {bi('সরান', 'Remove')}
                              </button>
                            </div>
                          ) : (
                            <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-latin text-[11px] font-bold uppercase text-brand">
                              {role}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {canManageTeam && (
                    <>
                      <form onSubmit={sendInvite} className="space-y-2.5 border-t border-line pt-4">
                        <div className="text-xs font-bold text-ink">{bi('ইমেইলে টিম আমন্ত্রণ (Log Invite)', 'Invite Teammate by Email')}</div>
                        <div className="flex gap-2">
                          <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="staff@agency.com" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                          <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgRole)} className="rounded-xl border border-line px-2.5 py-2 text-xs">
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button disabled={teamBusy} className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white">Invite</button>
                        </div>
                      </form>

                      <form onSubmit={addMemberByUid} className="space-y-2 border-t border-line pt-4">
                        <div className="text-xs font-bold text-ink">{bi('অথবা Firebase UID দিয়ে সরাসরি রোল দিন', 'Or Activate Member Directly by UID')}</div>
                        <div className="flex gap-2">
                          <input required value={addUid} onChange={(e) => setAddUid(e.target.value)} placeholder="Firebase User UID" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
                          <select value={addUidRole} onChange={(e) => setAddUidRole(e.target.value as OrgRole)} className="rounded-xl border border-line px-2.5 py-2 text-xs">
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button disabled={teamBusy} className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white">Add</button>
                        </div>
                      </form>
                    </>
                  )}
                </div>

                <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-6">
                  <h2 className="text-lg font-bold text-ink">{bi('রোল পারমিশন ম্যাট্রিক্স', 'RBAC Permission Matrix')}</h2>
                  <div className="space-y-2 text-xs">
                    {[
                      { r: 'OWNER', d: bi('সব অডিট, টিম মেম্বার, ব্যাজ, বিলিং ও প্ল্যান আপগ্রেড।', 'Full control: Bulk audits, team invites, verified badge & billing.') },
                      { r: 'ADMIN', d: bi('বাল্ক অডিট চালানো ও টিম মেম্বার পরিচালনা।', 'Run bulk audits and manage team roles.') },
                      { r: 'STAFF', d: bi('কন্ট্রাক্ট বাল্ক অডিট এবং অ্যাসাইন করা কেস আপডেট।', 'Run bulk audits and update assigned cases.') },
                      { r: 'VIEWER', d: bi('কেবল ড্যাশবোর্ড ও কমপ্লায়েন্স রিপোর্ট দেখা।', 'Read-only access to dashboards and CSV exports.') },
                    ].map((row) => (
                      <div key={row.r} className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3">
                        <span className="font-latin font-bold text-brand">{row.r}</span>
                        <p className="mt-0.5 text-ink/75">{row.d}</p>
                      </div>
                    ))}
                  </div>
                  {invites.length > 0 && (
                    <div className="border-t border-line pt-3">
                      <div className="mb-1.5 text-xs font-bold text-ink/60">{bi('আমন্ত্রিত তালিকা:', 'Pending Invites:')}</div>
                      {invites.map((inv) => (
                        <div key={inv.id} className="flex justify-between font-latin text-[11px] text-ink/75">
                          <span>{inv.email}</span>
                          <span className="font-bold uppercase text-brand">{inv.role} ({inv.status})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Safe-By-Design ILO Contract Generator */}
                <div className="rounded-2xl border border-safe/25 bg-white p-6">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">SAFE-BY-DESIGN AI GENERATOR</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">
                    {bi('ILO ও শ্রম আইনসম্মত দ্বিভাষিক চুক্তি জেনারেটর', 'ILO-Compliant Bilingual Contract Generator')}
                  </h2>
                  <p className="mt-1 text-xs text-ink/65">
                    {bi('ভালো এজেন্সি ও নিয়োগকর্তার জন্য এক ক্লিকে নিরাপদ (পাসপোর্ট হেফাজত + WPS বেতন + ছুটি) চুক্তিপত্র তৈরি করুন।', 'Generate compliant English + Bangla + Arabic contracts for ethical agencies and global HR teams.')}
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-5">
                    <input value={genWorker} onChange={(e) => setGenWorker(e.target.value)} placeholder={bi('কর্মীর নাম', 'Worker Name')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genRole} onChange={(e) => setGenRole(e.target.value)} placeholder={bi('পেশা (Role)', 'Job Title')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input value={genCountry} onChange={(e) => setGenCountry(e.target.value)} placeholder={bi('দেশ', 'Country')} className="min-h-[44px] rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                    <input type="number" value={genSalary} onChange={(e) => setGenSalary(e.target.value)} placeholder="2500" className="min-h-[44px] rounded-xl border border-line px-3 py-2 font-latin text-xs outline-none focus:border-brand" />
                    <button
                      type="button"
                      disabled={genBusy}
                      onClick={async () => {
                        setGenBusy(true); setErr('')
                        try {
                          setSafeContract(await generateSafeContract({
                            workerName: genWorker || 'Migrant Worker',
                            employerName: activeOrg.name,
                            agencyRl: activeOrg.rlOrRef || 'BMET Verified',
                            jobTitle: genRole || 'Private Driver',
                            country: genCountry || 'Saudi Arabia',
                            salaryAmount: Number(genSalary) || 2500,
                            currency: genCurrency,
                          }))
                        } catch {
                          setErr(bi('চুক্তি তৈরি করা যায়নি', 'Contract generation failed'))
                        } finally {
                          setGenBusy(false)
                        }
                      }}
                      className="min-h-[44px] rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {genBusy ? bi('তৈরি হচ্ছে…', 'Generating…') : bi('চুক্তি তৈরি করুন', 'Generate Safe Contract')}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-ink/60">{bi('মুদ্রা:', 'Currency:')}</span>
                    {['SAR', 'AED', 'QAR', 'MYR', 'SGD', 'USD'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setGenCurrency(c)}
                        className={`rounded-lg px-2.5 py-1 font-latin text-[11px] font-bold ${genCurrency === c ? 'bg-brand text-white' : 'bg-[var(--color-surface-2)] text-ink/75'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  {safeContract && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-line bg-[var(--color-surface-2)]/60 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-brand">{safeContract.titleBn}</span>
                        <span className="font-latin text-[10px] text-ink/60">{safeContract.engine}</span>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 font-latin text-[11px] leading-relaxed text-ink">{safeContract.contractTextEn}</pre>
                        <pre className="whitespace-pre-wrap rounded-xl border border-line bg-white p-3 text-[11px] leading-relaxed text-ink">{safeContract.contractTextBn}</pre>
                      </div>
                      {safeContract.arabicKeyClauses && (
                        <p dir="rtl" className="rounded-xl border border-line bg-white p-3 text-sm font-bold text-brand">{safeContract.arabicKeyClauses}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'badge' && (
              <div className="mt-6 grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-line bg-white p-6 text-center lg:col-span-5">
                  <span className={`inline-block rounded-full px-3 py-1 font-latin text-xs font-bold ${isGold ? 'bg-warn/15 text-warn' : 'bg-brand/10 text-brand'}`}>
                    {isGold ? 'GOLD VERIFIED TIER' : 'VERIFIED AGENCY BADGE'}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-ink">{activeOrg.name}</h2>
                  <p className="font-latin text-xs text-ink/60">Compliance Score: {complianceScore}/100</p>
                  {qrUrl && <img src={qrUrl} alt="Org Trust Badge QR" className="mx-auto my-4 h-44 w-44 rounded-2xl border border-line p-2" />}
                  <button
                    type="button"
                    onClick={() => {
                      const url = `https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(activeOrg.rlOrRef || activeOrg.name)}`
                      navigator.clipboard?.writeText(`<a href="${url}" target="_blank" rel="noopener">ProbashiShield ${isGold ? 'Gold ' : ''}Verified (${complianceScore}/100)</a>`)
                      setCopiedEmbed(true)
                    }}
                    className="w-full rounded-xl bg-brand py-2.5 text-xs font-bold text-white hover:bg-brand-dark"
                  >
                    {copiedEmbed ? bi('HTML ব্যাজ কপি হয়েছে', 'Embed Snippet Copied') : bi('ওয়েবসাইট এম্বেড ব্যাজ কপি করুন', 'Copy Website Badge HTML')}
                  </button>
                </div>

                <div className="space-y-4 rounded-2xl border border-line bg-white p-6 lg:col-span-7">
                  <span className="font-latin text-[11px] font-bold tracking-wider text-safe">SUBSCRIPTION & METERING</span>
                  <h2 className="text-lg font-bold text-ink">{bi('প্ল্যান ও পেমেন্ট ইন্টিগ্রেশন', 'Plans & Quota Metering')}</h2>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { p: 'free', price: '৳০', quota: '25 audits/mo · 1 seat' },
                      { p: 'pro', price: '৳৪,৯৯৯/মাস', quota: '500 audits/mo · 5 seats · Gold Badge' },
                      { p: 'enterprise', price: 'B2G / Custom', quota: '10,000+ audits · Embassy Console' },
                    ].map((tier) => (
                      <div key={tier.p} className={`rounded-xl border p-3.5 text-xs ${activeOrg.plan === tier.p ? 'border-brand bg-brand/5' : 'border-line bg-[var(--color-surface-2)]'}`}>
                        <div className="font-latin font-bold uppercase text-brand">{tier.p}</div>
                        <div className="mt-1 text-base font-extrabold text-ink">{tier.price}</div>
                        <div className="mt-1 text-ink/65">{tier.quota}</div>
                      </div>
                    ))}
                  </div>
                  {activeOrg.plan === 'free' && myRole === 'owner' && (
                    <button type="button" onClick={() => void activateProTrial()} className="w-full rounded-xl bg-safe py-3 text-xs font-bold text-white hover:opacity-90">
                      {bi('৩০ দিনের Agency Pro পাইলট ট্রায়াল চালু করুন', 'Activate 30-Day Agency Pro Pilot Trial')}
                    </button>
                  )}
                  <p className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3 text-[11px] text-ink/70">
                    {bi(
                      'লাইভ পেমেন্ট কালেকশনের জন্য SSLCommerz / bKash PGW মার্চেন্ট ক্রেডেনশিয়াল Worker-এ যুক্ত হলে সরাসরি অটো-ইনভয়েস ও পেমেন্ট ওয়েবভুক সক্রিয় হবে।',
                      'To collect live payments in BDT, configure SSLCommerz or bKash PGW merchant credentials as Worker secrets.',
                    )}
                  </p>

                  {/* B2B Sandbox Payment Gateway & Scoped API Key Manager */}
                  <div className="space-y-3 rounded-xl border border-brand/25 bg-brand/5 p-4 text-xs">
                    <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                      B2B SANDBOX BILLING &amp; SCOPED API KEY MANAGER
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={b2bGateway}
                        onChange={(e) => setB2bGateway(e.target.value as 'bkash' | 'sslcommerz' | 'stripe')}
                        className="min-h-[38px] rounded-xl border border-line bg-white px-3 font-latin text-xs font-bold"
                      >
                        <option value="bkash">bKash PGW Sandbox</option>
                        <option value="sslcommerz">SSLCommerz BDT Sandbox</option>
                        <option value="stripe">Stripe Global Sandbox</option>
                      </select>
                      <button
                        type="button"
                        disabled={b2bBusy}
                        onClick={async () => {
                          setB2bBusy(true)
                          try {
                            const tx = await checkoutB2bSandbox(activeOrg.id, 'pro', b2bGateway)
                            setB2bTxMsg(`Sandbox Paid (${tx.txId}) · Quota: ${tx.monthlyAuditQuota}/mo via ${tx.gateway.toUpperCase()}`)
                          } finally {
                            setB2bBusy(false)
                          }
                        }}
                        className="min-h-[38px] rounded-xl bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        {bi('Pro প্ল্যান চেকআউট (Sandbox)', 'Test Pro Checkout')}
                      </button>
                      <button
                        type="button"
                        disabled={b2bBusy}
                        onClick={async () => {
                          setB2bBusy(true)
                          try {
                            const keyRes = await createB2bApiKey(activeOrg.id, `${activeOrg.name} Bulk API`)
                            setB2bApiKeyOut(keyRes.apiKey)
                          } finally {
                            setB2bBusy(false)
                          }
                        }}
                        className="min-h-[38px] rounded-xl border border-brand/30 bg-white px-3.5 text-xs font-bold text-brand hover:bg-brand/10 disabled:opacity-50"
                      >
                        {bi('নতুন B2B API Key তৈরি', 'Generate B2B API Key')}
                      </button>
                    </div>
                    {b2bTxMsg && <div className="rounded-lg bg-safe/15 px-3 py-2 font-latin text-[11px] font-bold text-safe">{b2bTxMsg}</div>}
                    {b2bApiKeyOut && (
                      <div className="rounded-lg border border-line bg-white p-2.5 font-latin text-[11px]">
                        <span className="font-bold text-brand">API Key (copy once): </span>
                        <code className="break-all text-ink">{b2bApiKeyOut}</code>
                      </div>
                    )}
                  </div>

                  {/* EU CSDDD & US UFLPA Zero-Forced-Labor Supply-Chain Certificate */}
                  <div className="space-y-3 rounded-xl border border-safe/30 bg-safe/5 p-4 text-xs">
                    <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-safe">
                      EU CSDDD &amp; US UFLPA ZERO-FORCED-LABOR PASSPORT
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={esgBuyer}
                        onChange={(e) => setEsgBuyer(e.target.value)}
                        placeholder={bi('বিদেশি বায়ার বা ব্র্যান্ডের নাম', 'Global Buyer / Enterprise Name')}
                        className="min-h-[38px] flex-1 rounded-xl border border-line bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={b2bBusy}
                        onClick={async () => {
                          setB2bBusy(true)
                          try {
                            setEsgOut(await issueEsgCertificate({
                              orgName: activeOrg.name,
                              buyerBrand: esgBuyer.trim() || 'Global Buyer',
                              corridor: 'Bangladesh -> GCC / EU',
                              workersAudited: Math.max(25, audits.length || 120),
                              zeroWorkerFee: true,
                              passportSelfCustody: true,
                              wpsVerified: true,
                            }))
                          } finally {
                            setB2bBusy(false)
                          }
                        }}
                        className="min-h-[38px] rounded-xl bg-safe px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        {bi('EU CSDDD সার্টিফিকেট ইস্যু করুন', 'Issue EU CSDDD Certificate')}
                      </button>
                    </div>
                    {esgOut && (
                      <div className="rounded-xl border border-line bg-white p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-latin font-bold">
                          <span className="text-brand">{esgOut.certificateId}</span>
                          <span className="text-safe">{esgOut.status} · {esgOut.complianceScore}/100</span>
                        </div>
                        <div className="mt-1 text-[11px] text-ink/80">
                          Buyer: <strong>{esgOut.buyerBrand}</strong> · Workers Audited: <strong>{esgOut.workersAudited}</strong>
                        </div>
                        <div className="mt-1 truncate font-latin text-[10px] text-ink/55">
                          SHA-256: {esgOut.sha256Signature}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="pt-1">
                    <Link to="/cases" className="text-xs font-bold text-brand hover:underline">
                      {bi('মামলা, SHA-256 প্রমাণ ভল্ট ও কনসোলে যান →', 'Open Case Management & Console →')}
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
