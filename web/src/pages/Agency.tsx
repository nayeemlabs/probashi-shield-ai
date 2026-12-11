import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveBarChart, InteractiveDonutChart, InteractiveDualAreaChart } from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore'
import { GRAPH_AGENCIES, GRAPH_KAFILS, type AgencyNode, type KafilNode } from '../lib/rag'
import { usePageSeo } from '../lib/seo'
import { analyzeAgencyBrief, checkVisaUrl, getAgencyBadgeUrl, getCollectiveDefaultRadar, searchGlobalOsint, type AgencyBriefResult, type DefaultRadarAlert, type OsintSearchResponse, type UrlCheckResult } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'

type AgencyRow = AgencyNode & { source?: string; verification?: { level?: string } }

const benefits = [
  { bn: 'বাল্ক চুক্তি অডিট - প্রতিটি কন্ট্রাক্ট স্বয়ংক্রিয় AI যাচাই', en: 'Bulk contract audits - automated AI verification for every placement' },
  { bn: '"Verified Trust Badge" - সৎ এজেন্সিদের জন্য ডিজিটাল সিল', en: '"Verified Trust Badge" - scannable QR digital seal for ethical agencies' },
  { bn: 'কফিলের অভিযোগ-ইতিহাস ও WPS ট্র্যাকিং রিপোর্ট', en: 'Kafil complaint history & WPS compliance tracking reports' },
  { bn: 'BMET কমপ্লায়েন্স ড্যাশবোর্ড ও মাসিক স্বচ্ছতা স্কোর', en: 'BMET compliance dashboard & monthly transparency score' },
]

function AgencyForm() {
  const { user } = useAuth()
  const { bi } = usePrefs()
  const [org, setOrg] = useState('')
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!user || !org.trim()) return
    setBusy(true)
    try {
      await addDoc(collection(db, 'agencyRequests'), {
        ownerId: user.uid, org: org.trim(), phone: phone.trim(), message: msg.trim(), status: 'new', createdAt: serverTimestamp(),
      })
      setDone(bi('অনুরোধ পাঠানো হয়েছে! আমাদের টিম শীঘ্রই যোগাযোগ করবে।', 'Request sent! Our team will contact you shortly.'))
      setOrg(''); setPhone(''); setMsg('')
    } catch { setDone(bi('পাঠাতে ব্যর্থ - আবার চেষ্টা করুন', 'Failed to send - please try again')) }
    setBusy(false)
  }

  if (done) return <div className="mt-4 rounded-xl bg-safe/10 p-4 text-center text-sm font-bold text-safe">{done}</div>
  if (!user) return <p className="mt-4 text-sm text-ink/65">{bi('ফর্ম পূরণ করতে', 'Please')} <a href="/login" className="font-bold text-brand hover:underline">{bi('লগইন', 'login')}</a> {bi('করুন।', 'to submit.')}</p>
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <input required value={org} onChange={(e) => setOrg(e.target.value)} placeholder={bi('এজেন্সির নাম (যেমন: Green Bengal Overseas, RL-1428)', 'Agency Name (e.g. Green Bengal Overseas, RL-1428)')}
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={bi('যোগাযোগ নম্বর (ঐচ্ছিক)', 'Contact Phone (Optional)')}
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} placeholder={bi('বার্তা (ঐচ্ছিক)', 'Message (Optional)')}
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <button disabled={busy} className="w-full rounded-xl bg-safe py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50">
        {busy ? bi('পাঠানো হচ্ছে…', 'Sending…') : bi('পার্টনারশিপ অনুরোধ পাঠান', 'Send Partnership Request')}
      </button>
    </form>
  )
}

interface ScamReport {
  id: string
  targetName: string
  rlOrPhone?: string
  country?: string
  category: string
  reason: string
  status?: 'pending' | 'verified' | 'rejected'
}

export default function Agency() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('BMET এজেন্সি, কফিল যাচাই ও প্রতারণা রিপোর্ট', 'BMET Agency, Kafil Lookup & Scam Reports'),
    bi('RL নম্বর ও কফিল CR নম্বর দিয়ে ৩-স্তরের এজেন্সি ট্রাস্ট স্কোর এবং কমিউনিটি প্রতারণা রিপোর্ট যাচাই করুন।', 'Verify 3-tier BMET agency trust scores, Kafil CR histories, QR Trust Certificates, and community scam reports.'),
    '/agency',
  )
  const { user } = useAuth()
  const [params] = useSearchParams()
  const initialQ = (params.get('q') ?? '').trim()
  const [queryText, setQueryText] = useState(() => initialQ)
  const [domainInput, setDomainInput] = useState('')
  const [osintResult, setOsintResult] = useState<OsintSearchResponse | null>(null)
  const [osintBusy, setOsintBusy] = useState(false)
  const [osintErr, setOsintErr] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [urlBusy, setUrlBusy] = useState(false)
  const [urlResult, setUrlResult] = useState<UrlCheckResult | null>(null)
  const [urlErr, setUrlErr] = useState('')
  const [badgeCopied, setBadgeCopied] = useState(false)
  const [camOpen, setCamOpen] = useState(false)
  const [camMsg, setCamMsg] = useState('')
  const [selectedGraphNode, setSelectedGraphNode] = useState<'rl1428' | 'rl0892' | 'dalal' | 'madinah' | 'bashaer' | 'huroob'>('bashaer')
  const [ddAgency, setDdAgency] = useState('')
  const [ddCountry, setDdCountry] = useState('Saudi Arabia')
  const [ddFee, setDdFee] = useState('350000')
  const [ddSalary, setDdSalary] = useState('1800 SAR')
  const [ddBusy, setDdBusy] = useState(false)
  const [ddResult, setDdResult] = useState<AgencyBriefResult | null>(null)
  const [radarAlerts, setRadarAlerts] = useState<DefaultRadarAlert[]>([])

  useEffect(() => {
    getCollectiveDefaultRadar()
      .then((r) => setRadarAlerts(r.alerts))
      .catch(() => {})
  }, [])
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  function stopQrCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setCamOpen(false)
  }

  async function startQrCamera() {
    setCamMsg('')
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamMsg(bi('এই ব্রাউজারে ক্যামেরা সাপোর্ট নেই - QR ছবি আপলোড করুন।', 'Camera API unavailable - upload a QR image below.'))
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setCamOpen(true)
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
          if (!Detector) {
            setCamMsg(bi('ক্যামেরা চালু হয়েছে - সরাসরি QR ডিকোডের জন্য নিচের "QR ছবি স্ক্যান" বাটন বা Chrome/Edge ব্যবহার করুন।', 'Camera active - use Chrome/Android BarcodeDetector or upload QR photo.'))
            return
          }
          const detector = new Detector({ formats: ['qr_code'] })
          const loop = async () => {
            if (!streamRef.current || !videoRef.current) return
            try {
              const codes = await detector.detect(videoRef.current)
              const val = codes[0]?.rawValue?.trim()
              if (val) {
                stopQrCamera()
                setUrlInput(val)
                setUrlBusy(true)
                setUrlErr('')
                checkVisaUrl(val).then(setUrlResult).catch((e) => setUrlErr(e instanceof Error ? e.message : 'Failed')).finally(() => setUrlBusy(false))
                return
              }
            } catch { /* retry next frame */ }
            if (streamRef.current) setTimeout(loop, 450)
          }
          void loop()
        }
      }, 150)
    } catch {
      setCamMsg(bi('ক্যামেরা পারমিশন পাওয়া যায়নি।', 'Camera permission denied.'))
    }
  }

  async function scanQrFromImage(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setCamMsg('')
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector
    if (!Detector) {
      setCamMsg(bi('এই ব্রাউজারে QR ইমেজ ডিকোডার নেই - লিংকটি সরাসরি বক্সে পেস্ট করুন।', 'BarcodeDetector not supported in this browser - paste URL directly.'))
      return
    }
    try {
      const bmp = await createImageBitmap(f)
      const detector = new Detector({ formats: ['qr_code'] })
      const hits = await detector.detect(bmp)
      const val = hits[0]?.rawValue?.trim()
      if (!val) {
        setCamMsg(bi('ছবিতে কোনো স্পষ্ট QR কোড পাওয়া যায়নি।', 'No readable QR code found in image.'))
        return
      }
      setUrlInput(val)
      setUrlBusy(true)
      setUrlErr('')
      setUrlResult(await checkVisaUrl(val))
    } catch (err) {
      setUrlErr(err instanceof Error ? err.message : 'QR decode failed')
    } finally {
      setUrlBusy(false)
    }
  }
  const [agencyRows, setAgencyRows] = useState<AgencyRow[]>(() => Object.values(GRAPH_AGENCIES))
  const [kafilRows, setKafilRows] = useState<KafilNode[]>(() => Object.values(GRAPH_KAFILS))
  const [dataSourceLabel, setDataSourceLabel] = useState<'cache' | 'live'>('cache')
  const [reports, setReports] = useState<ScamReport[]>([])
  const [targetName, setTargetName] = useState('')
  const [rlOrPhone, setRlOrPhone] = useState('')
  const [reportCountry, setReportCountry] = useState('সৌদি আরব')
  const [reportCat, setReportCat] = useState('বেতন কম / পেশা পরিবর্তন')
  const [reason, setReason] = useState('')
  const [reportMsg, setReportMsg] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [qrAgency, setQrAgency] = useState<AgencyRow | null>(null)
  const [qrData, setQrData] = useState<{ id: string; url: string } | null>(null)
  const [copiedEmbed, setCopiedEmbed] = useState(false)
  const [claimAgency, setClaimAgency] = useState<AgencyRow | null>(null)
  const [claimPhone, setClaimPhone] = useState('')
  const [claimNote, setClaimNote] = useState('')
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimMsg, setClaimMsg] = useState('')

  const tierBadge: Record<string, { label: string; cls: string; dot: string }> = {
    VERIFIED_ACTIVE: { label: bi('Green Tier · BMET অনুমোদিত', 'Green Tier · BMET Verified'), cls: 'bg-safe/10 text-safe border-safe/30', dot: 'bg-safe' },
    UNDER_SURVEILLANCE: { label: bi('Amber Tier · নজরদারিতে', 'Amber Tier · Surveillance'), cls: 'bg-warn/10 text-warn border-warn/30', dot: 'bg-warn' },
    UNREGISTERED_FRAUD: { label: bi('Red Tier · অননুমোদিত দালাল', 'Red Tier · Unregistered Broker'), cls: 'bg-danger/10 text-danger border-danger/30', dot: 'bg-danger' },
  }

  useEffect(() => {
    if (!initialQ) return
    let active = true
    void Promise.resolve()
      .then(() => {
        if (active) setOsintBusy(true)
        return searchGlobalOsint(initialQ)
      })
      .then((res) => {
        if (active) setOsintResult(res)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setOsintBusy(false)
      })
    return () => {
      active = false
    }
  }, [initialQ])

  useEffect(() => {
    getDocs(query(collection(db, 'scamReports'), orderBy('createdAt', 'desc'), limit(12)))
      .then((s) => setReports(s.docs.map((d) => ({ id: d.id, ...d.data() } as ScamReport)).filter((r) => r.status !== 'rejected')))
      .catch(() => {})
    Promise.all([
      getDocs(collection(db, 'agencies')).catch(() => null),
      getDocs(collection(db, 'kafils')).catch(() => null),
    ]).then(([agSnap, kfSnap]) => {
      let updated = false
      if (agSnap && !agSnap.empty) {
        setAgencyRows(agSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AgencyRow)))
        updated = true
      }
      if (kfSnap && !kfSnap.empty) {
        setKafilRows(kfSnap.docs.map((d) => ({ id: d.id, ...d.data() } as KafilNode)))
        updated = true
      }
      if (updated) setDataSourceLabel('live')
    })
  }, [])

  useEffect(() => {
    if (!qrAgency) return
    let active = true
    const verifyUrl = `https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(qrAgency.rlNumber || qrAgency.name)}`
    QRCode.toDataURL(verifyUrl, { width: 240, margin: 1, color: { dark: '#0B3D91', light: '#FFFFFF' } })
      .then((url) => {
        if (active) setQrData({ id: qrAgency.id, url })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [qrAgency])
  const qrDataUrl = qrAgency && qrData?.id === qrAgency.id ? qrData.url : ''

  async function submitScamReport(e: FormEvent) {
    e.preventDefault()
    if (!user || !targetName.trim() || !reason.trim()) return
    setReportBusy(true); setReportMsg('')
    try {
      const ref = await addDoc(collection(db, 'scamReports'), {
        ownerId: user.uid,
        targetName: targetName.trim(),
        rlOrPhone: rlOrPhone.trim(),
        country: reportCountry,
        category: reportCat,
        reason: reason.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
      })
      setReports((prev) => [{ id: ref.id, targetName: targetName.trim(), rlOrPhone: rlOrPhone.trim(), country: reportCountry, category: reportCat, reason: reason.trim(), status: 'pending' }, ...prev])
      setTargetName(''); setRlOrPhone(''); setReason('')
      setReportMsg(bi('রিপোর্ট জমা হয়েছে - অ্যাডমিন যাচাইয়ের পর ভেরিফায়েড সতর্কতা হিসেবে দেখাবে', 'Scam report submitted - visible with moderation badge after review'))
    } catch {
      setReportMsg(bi('রিপোর্ট পাঠানো যায়নি - আবার চেষ্টা করুন', 'Failed to submit report - please retry'))
    } finally {
      setReportBusy(false)
    }
  }

  async function submitClaim(e: FormEvent) {
    e.preventDefault()
    if (!user || !claimAgency) return
    setClaimBusy(true); setClaimMsg('')
    try {
      await addDoc(collection(db, 'agencyClaims'), {
        ownerId: user.uid,
        agencyId: claimAgency.id,
        agencyName: claimAgency.name,
        rlNumber: claimAgency.rlNumber ?? null,
        phone: claimPhone.trim(),
        licenseNote: claimNote.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
      })
      setClaimPhone(''); setClaimNote('')
      setClaimMsg(bi('মালিকানা দাবি জমা হয়েছে - অ্যাডমিন যাচাই করে ব্যাজ সক্রিয় করবেন', 'Ownership claim submitted - an admin will verify your RL documents'))
    } catch {
      setClaimMsg(bi('অনুরোধ পাঠানো যায়নি - আবার চেষ্টা করুন', 'Could not submit claim - please retry'))
    } finally {
      setClaimBusy(false)
    }
  }

  function shareWhatsApp(text: string) {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  const agencies = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return agencyRows.filter((a) =>
      !q || a.name.toLowerCase().includes(q) || (a.rlNumber ?? '').toLowerCase().includes(q) || a.proprietor.toLowerCase().includes(q))
  }, [agencyRows, queryText])

  const kafils = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return kafilRows.filter((k) =>
      !q || k.nameEn.toLowerCase().includes(q) || k.crNumber.includes(q) || k.city.toLowerCase().includes(q))
  }, [kafilRows, queryText])

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <span className="font-latin inline-block rounded-full border border-safe/20 bg-safe/10 px-3 py-1 text-[11px] font-bold tracking-wider text-safe">
          LIVE GLOBAL OSINT + BMET REGISTRY
        </span>
        <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">{bi('গ্লোবাল এজেন্সি, নিয়োগকর্তা ও ডোমেইন যাচাই কেন্দ্র', 'Global Agency, Employer & Domain Intelligence Hub')}</h1>
        <p className="mt-1 text-sm text-ink/70">
          {bi('যেকোনো আন্তর্জাতিক কোম্পানি, ওয়েবসাইট ডোমেইন, BMET RL নম্বর বা কফিলের নাম লিখে ৬টি লাইভ পাবলিক রেজিস্ট্রি ও কমিউনিটি রেকর্ড একসাথে যাচাই করুন।', 'Search any global company, offer domain, BMET RL number, or Kafil across 6 live open-source public registries and local safety records.')}
        </p>

        {/* Live Graph + Open-Source OSINT Search */}
        <div className="mt-6 rounded-2xl border border-line bg-white p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const q = queryText.trim()
              const d = domainInput.trim()
              if ((!q && !d) || osintBusy) return
              setOsintBusy(true)
              setOsintErr('')
              try {
                const res = await searchGlobalOsint(q || d, d || undefined)
                setOsintResult(res)
              } catch {
                setOsintErr(bi('লাইভ রেজিস্ট্রি অনুসন্ধান ব্যর্থ হয়েছে - আবার চেষ্টা করুন।', 'Live OSINT lookup failed - please retry.'))
              } finally {
                setOsintBusy(false)
              }
            }}
            className="flex flex-col gap-2 lg:flex-row lg:items-center"
          >
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={bi('কোম্পানি, RL-1428, Al-Bashaer বা Qatar Airways লিখুন…', 'Company, RL-1428, Al-Bashaer, or Qatar Airways…')}
              className="min-h-[48px] flex-1 rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
            />
            <input
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder={bi('ডোমেইন/ইমেইল (ঐচ্ছিক: aramco.com)', 'Offer domain / email (optional)')}
              className="min-h-[48px] rounded-xl border border-line px-3.5 py-3 font-latin text-sm outline-none focus:border-brand lg:w-64"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={osintBusy || (!queryText.trim() && !domainInput.trim())}
                className="min-h-[48px] flex-1 rounded-xl bg-brand px-5 py-3 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-50 sm:flex-none"
              >
                {osintBusy ? bi('খোঁজা হচ্ছে…', 'Searching…') : bi('লাইভ OSINT সার্চ', 'Live OSINT Search')}
              </button>
              {(queryText || domainInput || osintResult) && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryText('')
                    setDomainInput('')
                    setOsintResult(null)
                    setOsintErr('')
                  }}
                  className="min-h-[48px] rounded-xl border border-line px-4 py-3 text-xs font-bold text-ink/75 hover:border-brand/40"
                >
                  {bi('মুছুন', 'Clear')}
                </button>
              )}
            </div>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 font-latin text-[11px]">
            <span className="font-semibold text-ink/55">{bi('দ্রুত স্যাম্পল:', 'Quick tests:')}</span>
            {[
              { q: 'Qatar Airways', d: 'qatarairways.com' },
              { q: 'Saudi Aramco', d: 'aramco.com' },
              { q: 'Almarai', d: 'almarai.com' },
              { q: 'RL-1428', d: '' },
              { q: 'Al-Bashaer', d: '' },
            ].map((item) => (
              <button
                key={item.q}
                type="button"
                onClick={async () => {
                  setQueryText(item.q)
                  setDomainInput(item.d)
                  setOsintBusy(true)
                  setOsintErr('')
                  try {
                    setOsintResult(await searchGlobalOsint(item.q, item.d || undefined))
                  } catch {
                    setOsintErr(bi('লাইভ অনুসন্ধান ব্যর্থ', 'Live search failed'))
                  } finally {
                    setOsintBusy(false)
                  }
                }}
                className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1 font-semibold text-ink/80 hover:border-brand/40 hover:text-brand"
              >
                {item.q}{item.d ? ` (${item.d})` : ''}
              </button>
            ))}
            <Link
              to="/tools"
              className="ms-auto rounded-lg border border-brand/30 bg-brand/5 px-2.5 py-1 font-bold text-brand hover:bg-brand/10"
            >
              {bi('১৯৫ দেশের দূতাবাস ডিরেক্টরি ->', '195-Country BD Embassy Registry ->')}
            </Link>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink/65">
            <span>{bi(`পাইলট স্যাম্পল ও কমিউনিটি রেজিস্ট্রি: এজেন্সি ${agencies.length} · কফিল ${kafils.length}`, `Pilot Sample + Live Registry: Agencies ${agencies.length} · Kafils ${kafils.length}`)}</span>
            <div className="flex items-center gap-2">
              {queryText && <span className="font-latin">Filter: “{queryText}”</span>}
              <span className={`font-latin rounded-full px-2 py-0.5 text-[10px] font-bold ${dataSourceLabel === 'live' ? 'bg-safe/10 text-safe' : 'bg-[var(--color-surface-2)] text-ink/60'}`}>
                {dataSourceLabel === 'live' ? '● Live Firestore + 6 OSINT APIs' : 'Pilot Dataset + Live OSINT APIs'}
              </span>
            </div>
          </div>
          {osintErr && <p className="mt-2 text-xs font-bold text-danger">{osintErr}</p>}
        </div>

        <LiveOsintPanel result={osintResult} loading={osintBusy} />

        {/* Collective Employer Default & Wage-Delay Early-Warning Radar */}
        {radarAlerts.length > 0 && (
          <section className="mt-6 rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-latin inline-block rounded-full bg-danger/10 px-2.5 py-0.5 text-[10px] font-bold text-danger">
                  COLLECTIVE COMPANY DEFAULT RADAR
                </span>
                <h2 className="mt-1 text-base font-extrabold text-ink">
                  {bi('বিদেশি কোম্পানির বেতন-বকেয়া আগাম সতর্কতা রাডার', 'Collective Employer Wage-Delay Early-Warning Radar')}
                </h2>
              </div>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {radarAlerts.map((al) => {
                const tone =
                  al.alertLevel === 'RED_FREEZE'
                    ? 'border-danger/35 bg-danger/5 text-danger'
                    : al.alertLevel === 'AMBER_WATCH'
                      ? 'border-warn/35 bg-warn/5 text-warn'
                      : 'border-safe/35 bg-safe/5 text-safe'
                return (
                  <div key={al.id} className={`rounded-xl border p-3.5 text-xs ${tone}`}>
                    <div className="flex items-center justify-between font-latin text-[10px] font-extrabold">
                      <span>{al.alertLevel.replace('_', ' ')}</span>
                      <span>{al.signalCount} {bi('রিপোর্ট', 'Signals')}</span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-ink">{al.employer}</div>
                    <div className="font-latin text-[11px] text-ink/60">{al.city}</div>
                    <p className="mt-1.5 leading-relaxed text-ink/80">{bi(al.reasonBn, al.reasonEn)}</p>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* QR / Fake Visa Link & Lookalike URL Inspector + Live SVG Trust Badge */}
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-white p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-latin inline-flex rounded-full bg-danger/10 px-2.5 py-0.5 text-[10px] font-bold text-danger">
                  SSRF-SAFE PHISHING &amp; LOOKALIKE GUARD
                </span>
                <h2 className="mt-1 text-base font-extrabold text-ink">
                  {bi('ভুয়া ভিসা লিংক / QR URL চেকার', 'Fake Visa Link & QR URL Inspector')}
                </h2>
              </div>
            </div>
            <p className="mt-1 text-xs text-ink/65">
              {bi(
                'ভিসার QR কোড বা হোয়াটসঅ্যাপে পাওয়া লিংকটি আসল সরকারি পোর্টাল (mofa.gov.sa / qiwa.sa / mom.gov.sg) নাকি নকল ফিশিং সাইট তা যাচাই করুন।',
                'Check whether a visa QR link is an official portal or a lookalike phishing domain.',
              )}
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const u = urlInput.trim()
                if (!u || urlBusy) return
                setUrlBusy(true)
                setUrlErr('')
                setUrlResult(null)
                try {
                  setUrlResult(await checkVisaUrl(u))
                } catch (err) {
                  setUrlErr(err instanceof Error ? err.message : bi('URL যাচাই ব্যর্থ হয়েছে', 'URL check failed'))
                } finally {
                  setUrlBusy(false)
                }
              }}
              className="mt-3 flex flex-col gap-2 sm:flex-row"
            >
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://visa.mofa.gov.sa বা https://mofa-sa-visa-check.xyz"
                className="min-h-[44px] flex-1 rounded-xl border border-line px-3.5 font-latin text-sm outline-none focus:border-brand"
              />
              <button
                type="submit"
                disabled={urlBusy || !urlInput.trim()}
                className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
              >
                {urlBusy ? bi('যাচাই হচ্ছে…', 'Scanning…') : bi('লিংক যাচাই করুন', 'Inspect URL')}
              </button>
              <button
                type="button"
                onClick={() => (camOpen ? stopQrCamera() : void startQrCamera())}
                className="min-h-[44px] rounded-xl border border-brand/30 bg-brand/5 px-3.5 py-2.5 text-xs font-bold text-brand hover:bg-brand/10"
              >
                {camOpen ? bi('ক্যামেরা বন্ধ', 'Stop Cam') : bi('লাইভ QR ক্যামেরা', 'Live QR Cam')}
              </button>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-2.5 text-xs font-bold text-ink/80 hover:border-brand/40">
                {bi('QR ছবি', 'QR Photo')}
                <input type="file" accept="image/*" onChange={(ev) => void scanQrFromImage(ev)} className="hidden" />
              </label>
            </form>
            {camOpen && (
              <div className="mt-3 overflow-hidden rounded-xl border border-brand/30 bg-black p-2">
                <video ref={videoRef} playsInline muted className="mx-auto max-h-52 rounded-lg" />
              </div>
            )}
            {camMsg && <p className="mt-2 text-xs font-semibold text-warn">{camMsg}</p>}
            {urlErr && <p className="mt-2 text-xs font-semibold text-danger">{urlErr}</p>}
            {urlResult && (
              <div className={`mt-3 rounded-xl border p-3.5 text-xs ${
                urlResult.verdict === 'OFFICIAL'
                  ? 'border-safe/35 bg-safe/5 text-safe'
                  : urlResult.verdict === 'HIGH_RISK'
                    ? 'border-danger/35 bg-danger/5 text-danger'
                    : 'border-warn/35 bg-warn/5 text-warn'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span className="font-latin">
                    {urlResult.verdict} · {urlResult.hostname} ({urlResult.protocol.replace(':', '').toUpperCase()})
                  </span>
                  {urlResult.domainReport?.domainAgeDays != null && (
                    <span className="font-latin text-[11px]">
                      Age: {urlResult.domainReport.domainAgeDays}d · MX: {urlResult.domainReport.hasMx ? 'Yes' : 'No'}
                    </span>
                  )}
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-ink/85">
                  {urlResult.reasonsBn.map((r, idx) => <li key={idx}>{r}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-white p-5">
            <span className="font-latin inline-flex rounded-full bg-safe/10 px-2.5 py-0.5 text-[10px] font-bold text-safe">
              LIVE SVG TRUST BADGE
            </span>
            <h2 className="mt-1 text-base font-extrabold text-ink">
              {bi('এজেন্সি ভেরিফায়েড ব্যাজ', 'Embeddable Trust Badge')}
            </h2>
            <p className="mt-1 text-xs text-ink/65">
              {bi('যেকোনো লাইসেন্সড এজেন্সি তাদের ওয়েবসাইটে সরাসরি লাইভ ট্রাস্ট ব্যাজ এম্বেড করতে পারবে।', 'Agencies can embed this live edge-verified SVG badge directly on their websites.')}
            </p>
            <div className="mt-3 flex justify-center rounded-xl border border-line bg-[var(--color-surface-2)] p-3">
              <img
                src={getAgencyBadgeUrl('RL-1428')}
                alt="ProbashiShield Verified Badge RL-1428"
                width={320}
                height={44}
                loading="lazy"
                className="h-auto max-w-full"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const snippet = `<img src="${getAgencyBadgeUrl('RL-1428')}" alt="ProbashiShield Verified RL-1428" width="320" height="44" />`
                navigator.clipboard?.writeText(snippet).catch(() => {})
                setBadgeCopied(true)
                setTimeout(() => setBadgeCopied(false), 2000)
              }}
              className="mt-3 min-h-[40px] w-full rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink transition hover:border-brand/40 hover:text-brand"
            >
              {badgeCopied ? bi('কোড কপি হয়েছে!', 'Embed HTML Copied!') : bi('Embed HTML কপি করুন', 'Copy Embed HTML')}
            </button>
          </div>
        </div>

        {/* Interactive Trust Comparison Bar Chart */}
        {agencyRows.length > 0 && (
          <div className="mt-6">
            <InteractiveBarChart
              title={bi('এজেন্সি ট্রাস্ট স্কোর বনাম WPS কমপ্লায়েন্স তুলনা', 'Agency Trust Score vs WPS Compliance Chart')}
              subtitle={bi('যেকোনো এজেন্সির বারে ক্লিক করলে নিচে ফিল্টার হবে', 'Click any agency bar to filter results below')}
              headingAs="h2"
              primaryLabel="Trust Score"
              secondaryLabel="WPS %"
              selectedId={agencies.length === 1 ? agencies[0].id : undefined}
              onSelect={(item) => {
                const match = agencyRows.find((a) => a.id === item.id)
                if (match) setQueryText(match.rlNumber || match.name)
              }}
              data={agencyRows.map((a) => ({
                id: a.id,
                label: a.rlNumber ? `${a.name} (${a.rlNumber})` : a.name,
                value: a.trustScore,
                secondaryValue: a.wpsComplianceRate,
                color: a.trustScore >= 80 ? '#059669' : a.trustScore >= 50 ? '#D97706' : '#DC2626',
                secondaryColor: '#0B3D91',
                detail: `${a.complaintCount} complaints`,
              }))}
            />
          </div>
        )}

        {/* Agency Cards */}
        {(agencies.length > 0 || !queryText) && (
          <>
            <h2 className="mt-8 mb-4 text-lg font-bold text-ink">{bi('এজেন্সি প্রোফাইল (BMET ৩-স্তর)', 'Agency Profiles (BMET 3-Tier)')}</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {agencies.map((a) => {
                const badge = tierBadge[a.status]
                const cleanSafety = Math.max(0, 100 - a.complaintCount * 5)
                return (
                  <div key={a.id} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badge.cls}`}>
                        <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
                        {badge.label}
                      </span>
                      <h3 className="mt-3 text-base font-bold text-ink">{a.name}</h3>
                      <p className="mt-0.5 font-latin text-xs text-ink/60">
                        {a.rlNumber ? `License: ${a.rlNumber}` : 'Unregistered Broker'} · {a.proprietor}
                      </p>
                      <p className="mt-3 text-xs leading-relaxed text-ink/75">{a.notesBn}</p>
                    </div>
                    <div className="mt-4 space-y-2.5 border-t border-line pt-3">
                      {[
                        { label: 'Trust Score', val: a.trustScore, text: `${a.trustScore}/100`, bar: a.trustScore >= 80 ? 'bg-safe' : a.trustScore >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: 'WPS Compliance', val: a.wpsComplianceRate, text: `${a.wpsComplianceRate}%`, bar: a.wpsComplianceRate >= 80 ? 'bg-safe' : a.wpsComplianceRate >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: 'Complaint Safety', val: cleanSafety, text: `${a.complaintCount} complaints`, bar: cleanSafety >= 80 ? 'bg-safe' : cleanSafety >= 50 ? 'bg-warn' : 'bg-danger' },
                      ].map((m) => (
                        <div key={m.label}>
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-ink/60">{m.label}</span>
                            <span className="font-latin text-ink">{m.text}</span>
                          </div>
                          <div className="trust-bar mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]" role="progressbar" aria-label={m.label} aria-valuenow={Math.round(m.val)} aria-valuemin={0} aria-valuemax={100}>
                            <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${Math.min(100, Math.max(4, m.val))}%` }} />
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          onClick={() => { setCopiedEmbed(false); setQrAgency(a) }}
                          className="flex-1 rounded-lg border border-brand/30 bg-brand/5 py-1.5 text-xs font-bold text-brand hover:bg-brand/10"
                        >
                          {bi('QR সার্টিফিকেট', 'QR Certificate')}
                        </button>
                        <Link
                          to={`/verify?verify=${encodeURIComponent(a.rlNumber || a.name)}`}
                          className="rounded-lg border border-line bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-bold text-ink/80 hover:border-brand/40 hover:text-brand"
                          title={bi('পাবলিক ভেরিফায়ারে যাচাই করুন', 'Open in Public Verifier')}
                        >
                          {bi('যাচাই', 'Verify')}
                        </Link>
                        {a.rlNumber && (
                          <button
                            onClick={() => { setClaimMsg(''); setClaimAgency(a) }}
                            className="rounded-lg border border-line bg-[var(--color-surface-2)] px-2.5 py-1.5 text-xs font-bold text-ink/80 hover:border-brand/40"
                            title={bi('এজেন্সি মালিকানা দাবি করুন / আপিল', 'Claim or appeal this RL profile')}
                          >
                            {bi('ক্লেইম', 'Claim')}
                          </button>
                        )}
                        <button
                          onClick={() => shareWhatsApp(`ProbashiShield AI Agency Check:\n${a.name} (${a.rlNumber || 'Unregistered'})\nTrust Score: ${a.trustScore}/100 | Status: ${a.status}\nCheck live: https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(a.rlNumber || a.name)}`)}
                          className="rounded-lg bg-safe/10 px-2.5 py-1.5 text-xs font-bold text-safe hover:bg-safe/20"
                          title="Share on WhatsApp"
                        >
                          WA
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {queryText && agencies.length === 0 && (
          <div className="mt-6 rounded-2xl border border-line bg-white p-4 text-xs font-medium text-ink/70">
            {bi(`“${queryText}”-এর জন্য কোনো রিক্রুটিং এজেন্সি রেকর্ড নেই -`, `No recruiting agency profile for “${queryText}” -`)} {kafils.length > 0 ? bi('নিচে কফিল/নিয়োগকর্তা রেকর্ড দেখুন।', 'see Kafil/Employer records below.') : bi('অন্য নাম বা RL নম্বর দিয়ে খুঁজুন।', 'try another name or RL number.')}
          </div>
        )}

        {/* Kafil Graph Lookup */}
        {kafils.length > 0 && (
          <>
            <h2 className="mt-10 mb-4 text-lg font-bold text-ink">{bi('নিয়োগকর্তা / কফিল নলেজ গ্রাফ (CR Lookup)', 'Employer / Kafil Knowledge Graph (CR Lookup)')}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {kafils.map((k) => (
                <div key={k.id} className="rounded-2xl border border-line bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-ink">{k.nameEn}</div>
                      <div dir="rtl" className="text-xs text-ink/60">{k.nameAr}</div>
                      <div className="mt-1 font-latin text-xs text-ink/55">CR: {k.crNumber} · {k.city}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 font-latin text-xs font-bold ${
                      k.trustScore < 50 ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'
                    }`}>
                      {k.trustScore}/100
                    </span>
                  </div>
                  {k.complaintHistory.length > 0 ? (
                    <ul className="mt-3 space-y-1 rounded-xl border border-danger/20 bg-danger/5 p-3 font-latin text-xs text-danger">
                      {k.complaintHistory.map((c) => <li key={c}>• {c}</li>)}
                    </ul>
                  ) : (
                    <div className="mt-3 rounded-xl border border-safe/20 bg-safe/5 p-3 text-xs font-semibold text-safe">
                      {bi('কোনো বকেয়া বেতন বা পাসপোর্ট আটকের অভিযোগ নেই', 'Zero unpaid wage or passport retention complaints')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {queryText && kafils.length === 0 && agencies.length > 0 && (
          <p className="mt-6 text-xs text-ink/55">{bi(`“${queryText}”-এর সাথে মিলে এমন কোনো আলাদা কফিল রেকর্ড নেই।`, `No separate Kafil record matching “${queryText}”.`)}</p>
        )}

        {/* Progressive Disclosure: Advanced Graphs, BMET Fee Caps & AI Due Diligence */}
        <details className="mt-8 rounded-2xl border border-line bg-white p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-brand">
            <span>{bi('বিস্তারিত বিশ্লেষণ (নেটওয়ার্ক গ্রাফ, প্রতারণার চার্ট, সরকারি ফি সীমা ও AI মূল্যায়ন)', 'Advanced Analytics (Network Graph, Scam Charts, BMET Caps & AI Due Diligence)')}</span>
            <span className="rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">{bi('দেখুন ▾', 'Expand ▾')}</span>
          </summary>

        {/* Interactive GraphRAG Network */}
        <div className="mt-5 rounded-2xl border border-line bg-white p-6">
          <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
            INTERACTIVE GRAPHRAG SPONSOR &amp; AGENCY NETWORK
          </span>
          <h2 className="mt-1 text-lg font-extrabold text-ink">
            {bi('এজেন্সি → কফিল → শ্রম আদালত অভিযোগ নেটওয়ার্ক গ্রাফ', 'Interactive Agency–Kafil–Complaint Knowledge Graph')}
          </h2>
          <p className="mt-0.5 text-xs text-ink/65">
            {bi('যেকোনো নোডে ক্লিক করে দেখুন কোন এজেন্সি বা দালাল কোন বিদেশি কফিলের সাথে যুক্ত এবং কোথায় হুরুব/বেতন বকেয়ার মামলা রয়েছে।', 'Click any node to trace agency-to-sponsor supply lines and active Huroob or unpaid-wage complaints.')}
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div className="overflow-x-auto rounded-2xl border border-line bg-[var(--color-surface-2)]/60 p-3 lg:col-span-8">
              <svg viewBox="0 0 620 230" className="h-56 w-full min-w-[500px]" role="img" aria-label="Agency to Kafil Knowledge Graph">
                {/* Edges */}
                <line x1="120" y1="50" x2="310" y2="65" stroke="#0E8F5B" strokeWidth="2.5" />
                <line x1="120" y1="115" x2="310" y2="165" stroke="#B45309" strokeWidth="2" strokeDasharray="5 4" />
                <line x1="120" y1="180" x2="310" y2="165" stroke="#C62828" strokeWidth="3" />
                <line x1="310" y1="165" x2="505" y2="165" stroke="#C62828" strokeWidth="3" />
                <line x1="310" y1="65" x2="505" y2="65" stroke="#0E8F5B" strokeWidth="2" />

                {/* Nodes */}
                {[
                  { id: 'rl1428', x: 20, y: 28, w: 150, label: 'Green Bengal RL-1428', sub: 'Trust 96/100 · Verified', fill: '#ECFDF5', stroke: '#0E8F5B' },
                  { id: 'rl0892', x: 20, y: 93, w: 150, label: 'Surveillance RL-0892', sub: 'Trust 54/100 · Watchlist', fill: '#FFFBEB', stroke: '#B45309' },
                  { id: 'dalal', x: 20, y: 158, w: 150, label: 'Hasan Dalal (Unreg)', sub: 'Trust 12/100 · Illegal', fill: '#FEF2F2', stroke: '#C62828' },
                  { id: 'madinah', x: 235, y: 42, w: 155, label: 'Al-Madinah Logistics', sub: 'CR 1010349821 · 95/100', fill: '#ECFDF5', stroke: '#0E8F5B' },
                  { id: 'bashaer', x: 235, y: 142, w: 155, label: 'Al-Bashaer Trading', sub: 'Kafil Score 18/100', fill: '#FEF2F2', stroke: '#C62828' },
                  { id: 'huroob', x: 435, y: 142, w: 165, label: '3 Labor Court Cases', sub: 'WPS Arrears + Passport', fill: '#FEF2F2', stroke: '#C62828' },
                ].map((n) => (
                  <g
                    key={n.id}
                    onClick={() => setSelectedGraphNode(n.id as typeof selectedGraphNode)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={n.x}
                      y={n.y}
                      width={n.w}
                      height={46}
                      rx={10}
                      fill={n.fill}
                      stroke={selectedGraphNode === n.id ? '#0B3D91' : n.stroke}
                      strokeWidth={selectedGraphNode === n.id ? 3 : 1.5}
                    />
                    <text x={n.x + 10} y={n.y + 19} fontSize="11" fontWeight="700" fill="#0F172A">{n.label}</text>
                    <text x={n.x + 10} y={n.y + 35} fontSize="9.5" fontWeight="600" fill={n.stroke}>{n.sub}</text>
                  </g>
                ))}
                <rect x="435" y="42" width="165" height="46" rx="10" fill="#EFF6FF" stroke="#0B3D91" strokeWidth="1.5" />
                <text x="445" y="61" fontSize="11" fontWeight="700" fill="#0B3D91">100% WPS Compliant</text>
                <text x="445" y="77" fontSize="9.5" fontWeight="600" fill="#0E8F5B">0 Disputes · Qiwa Active</text>
              </svg>
            </div>
            <div className="rounded-2xl border border-line bg-[var(--color-surface-2)]/40 p-4 text-xs lg:col-span-4">
              <div className="font-latin text-[10px] font-bold uppercase text-brand">SELECTED GRAPH NODE</div>
              {{
                rl1428: { title: 'Green Bengal Overseas (RL-1428)', body: bi('BMET ভেরিফায়েড (৯৬/১০০)। সরাসরি Al-Madinah Logistics-এ বৈধ WPS চুক্তিতে কর্মী পাঠায়; কোনো পাসপোর্ট আটকের রেকর্ড নেই।', 'BMET Verified (96/100). Supplies Al-Madinah Logistics with 100% WPS salary compliance and zero passport retention.') },
                rl0892: { title: 'Watchlist Agency (RL-0892)', body: bi('সতর্কতা তালিকায় (৫৪/১০০)। সাব-এজেন্টের মাধ্যমে ঝুঁকিপূর্ণ কফিলের কাছে চুক্তি পাঠানোর ইতিহাস রয়েছে।', 'Surveillance tier (54/100). Linked via sub-agents to sponsors with delayed wage complaints.') },
                dalal: { title: 'Hasan Dalal (Unregistered Broker)', body: bi('লাইসেন্সবিহীন দালাল (১২/১০০)। ৩.৫ লক্ষ টাকা অগ্রিম নিয়ে ড্রাইভার বলে ক্লিনার ভিসায় Al-Bashaer-এ পাঠায়।', 'Unregistered broker (12/100). Extorts 350k BDT and routes victims to Al-Bashaer on downgraded visas.') },
                madinah: { title: 'Al-Madinah Logistics (CR 1010349821)', body: bi('ট্রাস্ট স্কোর ৯৫/১০০। নিয়মিত Qiwa ও WPS ব্যাংকের মাধ্যমে বেতন পরিশোধ করে।', 'Trust Score 95/100. Full Qiwa digital contract & timely WPS bank transfers.') },
                bashaer: { title: 'Al-Bashaer General Trading', body: bi('উচ্চ ঝুঁকিপূর্ণ কফিল (১৮/১০০)! শ্রম আদালতে ৩টি সক্রিয় অভিযোগ: বেতন বকেয়া, পদবি পরিবর্তন ও পাসপোর্ট জব্দ।', 'Critical Risk Sponsor (18/100)! 3 active labor court cases for salary suppression and passport seizure.') },
                huroob: { title: '3 Active Labor Court & Huroob Dossiers', body: bi('KSA Art. 90 (WPS), Art. 38 এবং Decision 166 লঙ্ঘনের প্রমাণসহ EOC রেসকিউ ও ট্রান্সফার কেস।', 'Active statutory violations under KSA Art. 90, Art. 38 & Decision 166 escalated to labor court.') },
              }[selectedGraphNode] && (
                <>
                  <h3 className="mt-1 text-sm font-extrabold text-ink">
                    {{
                      rl1428: 'Green Bengal Overseas (RL-1428)',
                      rl0892: 'Watchlist Agency (RL-0892)',
                      dalal: 'Hasan Dalal (Unregistered)',
                      madinah: 'Al-Madinah Logistics',
                      bashaer: 'Al-Bashaer General Trading',
                      huroob: '3 Labor Court Cases',
                    }[selectedGraphNode]}
                  </h3>
                  <p className="mt-2 leading-relaxed text-ink/80">
                    {{
                      rl1428: bi('BMET ভেরিফায়েড (৯৬/১০০)। সরাসরি Al-Madinah Logistics-এ বৈধ WPS চুক্তিতে কর্মী পাঠায়; কোনো পাসপোর্ট আটকের রেকর্ড নেই।', 'BMET Verified (96/100). Supplies Al-Madinah Logistics with 100% WPS salary compliance and zero passport retention.'),
                      rl0892: bi('সতর্কতা তালিকায় (৫৪/১০০)। সাব-এজেন্টের মাধ্যমে ঝুঁকিপূর্ণ কফিলের কাছে চুক্তি পাঠানোর ইতিহাস রয়েছে।', 'Surveillance tier (54/100). Linked via sub-agents to sponsors with delayed wage complaints.'),
                      dalal: bi('লাইসেন্সবিহীন দালাল (১২/১০০)। ৩.৫ লক্ষ টাকা অগ্রিম নিয়ে ড্রাইভার বলে ক্লিনার ভিসায় Al-Bashaer-এ পাঠায়।', 'Unregistered broker (12/100). Extorts 350k BDT and routes victims to Al-Bashaer on downgraded visas.'),
                      madinah: bi('ট্রাস্ট স্কোর ৯৫/১০০। নিয়মিত Qiwa ও WPS ব্যাংকের মাধ্যমে বেতন পরিশোধ করে।', 'Trust Score 95/100. Full Qiwa digital contract & timely WPS bank transfers.'),
                      bashaer: bi('উচ্চ ঝুঁকিপূর্ণ কফিল (১৮/১০০)! শ্রম আদালতে ৩টি সক্রিয় অভিযোগ: বেতন বকেয়া, পদবি পরিবর্তন ও পাসপোর্ট জব্দ।', 'Critical Risk Sponsor (18/100)! 3 active labor court cases for salary suppression and passport seizure.'),
                      huroob: bi('KSA Art. 90 (WPS), Art. 38 এবং Decision 166 লঙ্ঘনের প্রমাণসহ EOC রেসকিউ ও ট্রান্সফার কেস।', 'Active statutory violations under KSA Art. 90, Art. 38 & Decision 166 escalated to labor court.'),
                    }[selectedGraphNode]}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Fraud Vector Donut + Monthly Verification Trend */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <InteractiveDonutChart
            title={bi('প্রবাসী প্রতারণার প্রধান ধরন (কমিউনিটি রিপোর্ট)', 'Top Migrant Scam Vectors Detected')}
            centerLabel={bi('মোট সতর্কতা', 'Alerts Tracked')}
            segments={[
              { id: 'overcharge', label: bi('অতিরিক্ত ফি দাবি', 'Illegal Fee Overcharge'), value: 38, color: '#C62828' },
              { id: 'salary', label: bi('বেতন ও পদবি প্রতারণা', 'Salary & Trade Swap'), value: 27, color: '#B45309' },
              { id: 'passport', label: bi('পাসপোর্ট জব্দ', 'Passport Confiscation'), value: 18, color: '#0B3D91' },
              { id: 'fakeurl', label: bi('ভুয়া ভিসা লিংক / QR', 'Fake Visa Link / QR'), value: 17, color: '#0E8F5B' },
            ]}
          />
          <InteractiveDualAreaChart
            title={bi('মাসিক যাচাইকৃত নিরাপদ নিয়োগ vs প্রতিহত প্রতারণা', 'Monthly Verified Safe Hires vs Fraud Blocked')}
            subtitle={bi('প্রতি মাসে ক্লিক বা হোভার করে সংখ্যার তুলনা দেখুন', 'Hover or click months to compare safe placements vs blocked scams')}
            primaryLabel={bi('নিরাপদ যাচাই', 'Safe Verified')}
            secondaryLabel={bi('প্রতারণা শনাক্ত', 'Fraud Caught')}
            primaryColor="#0E8F5B"
            secondaryColor="#C62828"
            points={[
              { label: 'Jul', primary: 210, secondary: 64 },
              { label: 'Aug', primary: 295, secondary: 82 },
              { label: 'Sep', primary: 380, secondary: 109 },
              { label: 'Oct', primary: 465, secondary: 134 },
              { label: 'Nov', primary: 590, secondary: 158 },
              { label: 'Dec', primary: 720, secondary: 194 },
            ]}
          />
        </div>

        {/* BMET Government Fee Cap vs Broker Demand Reference */}
        <div className="mt-8 rounded-2xl border border-brand/20 bg-white p-6">
          <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">BMET OFFICIAL MIGRATION COST CAPS</span>
          <h2 className="mt-1 text-lg font-extrabold text-ink">
            {bi('দেশভিত্তিক সরকারি BMET সর্বোচ্চ অভিবাসন ব্যয় সীমা', 'Official Bangladesh Government (BMET) Max Fee Ceilings')}
          </h2>
          <p className="mt-0.5 text-xs text-ink/65">
            {bi('দালাল বা এজেন্সি নিচের সরকারি সীমার চেয়ে বেশি টাকা চাইলে অভিবাসন আইন ২০১৩ অনুযায়ী তা বেআইনি।', 'Any fee demanded above these BMET caps violates the Emigration Act 2013.')}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { country: 'Saudi Arabia (সৌদি আরব)', cap: '৳১,৬৫,০০০', note: 'SKILLED / GENERAL MAX CAP' },
              { country: 'Malaysia (মালয়েশিয়া)', cap: '৳৭৮,৯৯০', note: 'MEMORANDUM OFFICIAL CAP' },
              { country: 'UAE (সংযুক্ত আরব আমিরাত)', cap: '৳১,০৭,৭৮০', note: 'STANDARD CONTRACT CAP' },
              { country: 'Qatar (কাতার)', cap: '৳১,০০,৭৮০', note: 'QF / COMPANY VISA CAP' },
            ].map((row) => (
              <div key={row.country} className="rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3.5">
                <div className="text-xs font-bold text-ink">{row.country}</div>
                <div className="mt-1 text-xl font-extrabold text-brand">{row.cap}</div>
                <div className="mt-0.5 font-latin text-[10px] font-semibold text-safe">{row.note}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Agency Partner Application */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-xl font-bold text-ink">{bi('এজেন্সি পার্টনার প্রোগ্রাম', 'Agency Partner Program')}</h2>
            <p className="mt-1 text-xs text-ink/60">{bi('সৎ রিক্রুটিং এজেন্সিদের জন্য Verified Trust Badge', 'Verified Trust Badge for ethical recruiting agencies')}</p>
            <ul className="mt-4 space-y-3">
              {benefits.map((b) => (
                <li key={b.en} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-safe" aria-hidden="true" />
                  <span className="text-ink/80">{bi(b.bn, b.en)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl border border-line bg-[var(--color-surface-2)] p-4 text-sm text-ink/75">
              <span className="font-bold text-ink">{bi('মাসিক প্ল্যান:', 'Monthly Tier:')}</span> {bi('৳১৫,০০০ – ৳৪০,০০০ (ভলিউম অনুযায়ী)', '৳15,000 – ৳40,000 (by volume)')}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-xl font-bold text-ink">{bi('ভেরিফায়েড ব্যাজের জন্য আবেদন করুন', 'Apply for Verified Badge')}</h2>
            <p className="mt-1 text-xs text-ink/60">{bi('নিচের ফর্ম পূরণ করুন - আমাদের টিম যাচাই করে যোগাযোগ করবে।', 'Complete the form below - our team will verify and reach out.')}</p>
            <AgencyForm />
          </div>
        </div>

        {/* AI Agency & Offer Executive Due Diligence Brief */}
        <div className="mt-8 rounded-2xl border border-brand/25 bg-white p-6">
          <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
            AI AGENCY &amp; OFFER DUE DILIGENCE ANALYST
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold text-ink">
            {bi('এজেন্সি ও ভিসা অফার AI ডু-ডিলিজেন্স মূল্যায়ন (Go / Caution / Walk-Away)', 'AI Agency & Offer Executive Due Diligence Verdict')}
          </h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
            <input value={ddAgency} onChange={(e) => setDdAgency(e.target.value)} placeholder={bi('এজেন্সি বা দালালের নাম', 'Agency or Broker Name')} className="min-h-[42px] rounded-xl border border-line px-3 text-xs outline-none focus:border-brand" />
            <select value={ddCountry} onChange={(e) => setDdCountry(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold">
              <option value="Saudi Arabia">Saudi Arabia</option>
              <option value="UAE">UAE</option>
              <option value="Qatar">Qatar</option>
              <option value="Malaysia">Malaysia</option>
            </select>
            <input type="number" value={ddFee} onChange={(e) => setDdFee(e.target.value)} placeholder="Fee BDT (e.g. 350000)" className="min-h-[42px] rounded-xl border border-line px-3 font-latin text-xs" />
            <input value={ddSalary} onChange={(e) => setDdSalary(e.target.value)} placeholder="Salary (e.g. 1800 SAR)" className="min-h-[42px] rounded-xl border border-line px-3 font-latin text-xs" />
          </div>
          <button
            type="button"
            disabled={ddBusy || !ddAgency.trim()}
            onClick={async () => {
              setDdBusy(true)
              try {
                setDdResult(await analyzeAgencyBrief({
                  agencyName: ddAgency.trim(),
                  country: ddCountry,
                  feeBdt: Number(ddFee) || 0,
                  salaryText: ddSalary.trim(),
                }))
              } finally {
                setDdBusy(false)
              }
            }}
            className="mt-3 min-h-[42px] rounded-xl bg-brand px-5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {ddBusy ? bi('বিশ্লেষণ হচ্ছে…', 'Analyzing…') : bi('AI অফার যাচাই করুন', 'Run AI Due Diligence')}
          </button>
          {ddResult && (
            <div className={`mt-4 rounded-xl border p-4 text-xs ${
              ddResult.decision === 'GO' ? 'border-safe/35 bg-safe/5 text-safe' : ddResult.decision === 'WALK_AWAY' ? 'border-danger/35 bg-danger/5 text-danger' : 'border-warn/35 bg-warn/5 text-warn'
            }`}>
              <div className="font-latin font-extrabold">
                VERDICT: {ddResult.decision} · Govt Cap ৳{ddResult.govtCapBdt.toLocaleString('en-US')} · Overcharge ৳{ddResult.overchargeBdt.toLocaleString('en-US')} ({ddResult.engine})
              </div>
              <p className="mt-1 font-semibold text-ink">{ddResult.summaryBn}</p>
              {ddResult.leveragePointsBn.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-ink/80">
                  {ddResult.leveragePointsBn.map((pt, idx) => <li key={idx}>{pt}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
        </details>

        {/* Community Scam Reports */}
        <section className="mt-10 grid gap-6 md:grid-cols-12">
          <div className="rounded-2xl border border-danger/25 bg-white p-6 md:col-span-5">
            <span className="font-latin rounded-full bg-danger/10 px-3 py-1 text-xs font-bold text-danger">COMMUNITY SCAM REPORT</span>
            <h2 className="mt-2.5 text-lg font-bold text-ink">{bi('দালাল বা প্রতারক এজেন্সি রিপোর্ট করুন', 'Report a Fraudulent Broker or Agency')}</h2>
            <p className="mt-1 text-xs text-ink/65">{bi('ভুয়া ভিসা বা অতিরিক্ত টাকা নিলে অন্য প্রবাসীদের বাঁচাতে রিপোর্ট জমা দিন।', 'Help protect fellow migrants by reporting fake visas or illegal surcharges.')}</p>
            {reportMsg && <div className="mt-3 rounded-xl bg-safe/10 p-3 text-xs font-bold text-safe">{reportMsg}</div>}
            {!user ? (
              <p className="mt-4 text-xs text-ink/65">{bi('রিপোর্ট জমা দিতে', 'Please')} <a href="/login" className="font-bold text-brand hover:underline">{bi('লগইন', 'login')}</a> {bi('করুন।', 'to report.')}</p>
            ) : (
              <form onSubmit={submitScamReport} className="mt-4 space-y-3">
                <input required minLength={2} value={targetName} onChange={(e) => setTargetName(e.target.value)} placeholder={bi('দালাল বা এজেন্সির নাম', 'Broker or Agency Name')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={rlOrPhone} onChange={(e) => setRlOrPhone(e.target.value)} placeholder={bi('RL নং বা ফোন (ঐচ্ছিক)', 'RL No. or Phone')} className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                  <select value={reportCountry} onChange={(e) => setReportCountry(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand">
                    {['সৌদি আরব', 'সংযুক্ত আরব আমিরাত', 'কাতার', 'ওমান', 'মালয়েশিয়া', 'সিঙ্গাপুর'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <select value={reportCat} onChange={(e) => setReportCat(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand">
                  {['বেতন কম / পেশা পরিবর্তন', 'অতিরিক্ত ফি দাবি', 'ভুয়া ভিসা / এয়ারপোর্ট রিজেক্ট', 'পাসপোর্ট আটক'].map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
                <textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={bi('ঘটনার সংক্ষিপ্ত বিবরণ…', 'Brief description of the scam…')} className="w-full rounded-xl border border-line px-3.5 py-2 text-sm outline-none focus:border-brand" />
                <button disabled={reportBusy} className="w-full rounded-xl bg-danger py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
                  {reportBusy ? bi('জমা হচ্ছে…', 'Posting…') : bi('সতর্কতা রিপোর্ট পোস্ট করুন', 'Post Scam Alert')}
                </button>
              </form>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-white p-6 md:col-span-7">
            <h2 className="text-lg font-bold text-ink">{bi('সাম্প্রতিক কমিউনিটি প্রতারণা সতর্কতা', 'Recent Community Scam Alerts')}</h2>
            {reports.length === 0 ? (
              <p className="mt-4 text-xs text-ink/55">{bi('এখনো কোনো কমিউনিটি রিপোর্ট নেই - প্রতারণার তথ্য দিলে এখানে দেখা যাবে।', 'No community scam reports yet - submitted alerts appear here.')}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reports.map((r) => (
                  <div key={r.id} className="rounded-xl border border-danger/20 bg-danger/5 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-danger">{r.targetName} {r.rlOrPhone ? `(${r.rlOrPhone})` : ''}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 font-latin text-[10px] font-bold ${r.status === 'verified' ? 'bg-safe/15 text-safe' : 'bg-warn/15 text-warn'}`}>
                          {r.status === 'verified' ? bi('যাচাইকৃত', 'Verified') : bi('রিভিউ চলছে', 'Pending Review')}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink/70">{r.country} · {r.category}</span>
                        <button
                          onClick={() => shareWhatsApp(`ProbashiShield Scam Alert:\nTarget: ${r.targetName} (${r.rlOrPhone || 'Unregistered'})\nCountry: ${r.country} | Issue: ${r.category}\nDetails: ${r.reason}\nVerify before paying: https://probashi-shield.pages.dev/agency`)}
                          className="rounded-lg bg-safe/15 px-2 py-0.5 font-bold text-safe hover:bg-safe/25"
                        >
                          WA
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-ink/80">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* QR Trust Certificate Modal */}
        {qrAgency && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-white p-6 text-center shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="font-latin text-xs font-bold text-brand">PROBASHISHIELD QR TRUST CERTIFICATE</span>
                <button onClick={() => setQrAgency(null)} className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold">{bi('বন্ধ', 'Close')}</button>
              </div>
              <h3 className="mt-4 text-lg font-bold text-ink">{qrAgency.name}</h3>
              <p className="font-latin text-xs text-ink/60">{qrAgency.rlNumber || 'UNREGISTERED'} · Trust Score: {qrAgency.trustScore}/100</p>
              {qrDataUrl && <img src={qrDataUrl} alt="Agency QR" className="mx-auto my-4 h-48 w-48 rounded-2xl border border-line p-2" />}
              <p className="text-xs text-ink/65">
                {bi('ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করলে সরাসরি ProbashiShield-এ এজেন্সির বর্তমান ট্রাস্ট স্কোর দেখা যাবে।', 'Scan with any phone camera to view live verification status on ProbashiShield.')}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    const url = `https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(qrAgency.rlNumber || qrAgency.name)}`
                    const snippet = `<a href="${url}" target="_blank" rel="noopener">Verified on ProbashiShield AI (${qrAgency.trustScore}/100)</a>`
                    navigator.clipboard?.writeText(snippet)
                    setCopiedEmbed(true)
                  }}
                  className="flex-1 rounded-xl bg-brand py-2.5 text-xs font-bold text-white hover:bg-brand-dark"
                >
                  {copiedEmbed ? bi('ব্যাজ HTML কপি হয়েছে', 'Embed HTML Copied') : bi('HTML ব্যাজ কপি করুন', 'Copy Embed Badge')}
                </button>
                <button onClick={() => window.print()} className="rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-ink">
                  {bi('প্রিন্ট', 'Print')}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Agency Ownership Claim Modal */}
        {claimAgency && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="font-latin text-xs font-bold text-brand">AGENCY PROFILE CLAIM & RIGHT OF REPLY</span>
                <button onClick={() => setClaimAgency(null)} className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold">{bi('বন্ধ', 'Close')}</button>
              </div>
              <h3 className="mt-4 text-base font-bold text-ink">{claimAgency.name}</h3>
              <p className="font-latin text-xs text-ink/60">{claimAgency.rlNumber}</p>
              {claimMsg && <div className="mt-3 rounded-xl bg-safe/10 p-3 text-xs font-bold text-safe">{claimMsg}</div>}
              {!user ? (
                <p className="mt-4 text-xs text-ink/65">{bi('প্রোফাইল ক্লেইম করতে', 'Please')} <a href="/login" className="font-bold text-brand underline">{bi('লগইন করুন', 'sign in')}</a>.</p>
              ) : (
                <form onSubmit={submitClaim} className="mt-4 space-y-3">
                  <input required value={claimPhone} onChange={(e) => setClaimPhone(e.target.value)} placeholder={bi('অফিসিয়াল ফোন / ইমেইল', 'Official Phone / Email')} className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
                  <textarea required rows={2} value={claimNote} onChange={(e) => setClaimNote(e.target.value)} placeholder={bi('BMET লাইসেন্স রেফারেন্স বা আপিলের বিবরণ…', 'BMET RL license details or response to complaints…')} className="w-full rounded-xl border border-line px-3.5 py-2 text-sm outline-none focus:border-brand" />
                  <button disabled={claimBusy} className="w-full rounded-xl bg-brand py-2.5 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50">
                    {claimBusy ? bi('জমা হচ্ছে…', 'Submitting…') : bi('যাচাই অনুরোধ পাঠান', 'Submit Verification Claim')}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
