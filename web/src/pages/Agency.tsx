import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { InteractiveBarChart, InteractiveDonutChart, InteractiveDualAreaChart } from '../components/InteractiveCharts'
import { useAuth } from '../lib/auth'
import { parseLocaleNumber, toEnDigits, usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore'
import { GRAPH_AGENCIES, GRAPH_KAFILS, type AgencyNode, type KafilNode } from '../lib/rag'
import { usePageSeo } from '../lib/seo'
import { analyzeAgencyBrief, checkVisaUrl, getAgencyBadgeUrl, getCollectiveDefaultRadar, searchGlobalOsint, type AgencyBriefResult, type DefaultRadarAlert, type OsintSearchResponse, type UrlCheckResult } from '../lib/api'
import { LiveOsintPanel } from '../components/LiveOsintPanel'

type AgencyRow = AgencyNode & { source?: string; verification?: { level?: string } }

const benefits = [
  { bn: 'বাল্ক চুক্তি অডিট, প্রতিটি কন্ট্রাক্টে স্বয়ংক্রিয় AI যাচাই', en: 'Bulk contract audits with automated AI verification per placement' },
  { bn: 'Verified Trust Badge, সৎ এজেন্সিদের জন্য স্ক্যানযোগ্য QR ডিজিটাল সিল', en: 'Verified Trust Badge with scannable QR verification seal' },
  { bn: 'কফিলের অভিযোগ-ইতিহাস ও WPS কমপ্লায়েন্স ট্র্যাকিং রিপোর্ট', en: 'Kafil complaint history and WPS compliance tracking reports' },
  { bn: 'BMET কমপ্লায়েন্স ড্যাশবোর্ড ও মাসিক স্বচ্ছতা স্কোর', en: 'BMET compliance dashboard and monthly transparency score' },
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
      setDone(bi('অনুরোধ পাঠানো হয়েছে। আমাদের টিম শীঘ্রই যোগাযোগ করবে।', 'Request sent. Our team will contact you shortly.'))
      setOrg(''); setPhone(''); setMsg('')
    } catch { setDone(bi('পাঠাতে ব্যর্থ, আবার চেষ্টা করুন।', 'Failed to send, please try again.')) }
    setBusy(false)
  }

  if (done) return <div role="status" className="mt-4 border border-safe bg-paper-2 p-4 text-sm font-medium text-safe">{done}</div>
  if (!user) return <p className="mt-4 text-sm text-ink-2">{bi('ফর্ম পূরণ করতে', 'Please')} <Link to="/login" className="link-signal font-medium">{bi('লগইন', 'sign in')}</Link> {bi('করুন।', 'to submit.')}</p>
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <input
        required
        aria-label={bi('এজেন্সির নাম', 'Agency name')}
        value={org}
        onChange={(e) => setOrg(e.target.value)}
        placeholder={bi('এজেন্সির নাম (Green Bengal Overseas, RL-1428)', 'Agency name (Green Bengal Overseas, RL-1428)')}
        className="field text-sm"
      />
      <input
        aria-label={bi('যোগাযোগ নম্বর', 'Contact phone')}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder={bi('যোগাযোগ নম্বর (ঐচ্ছিক)', 'Contact phone (optional)')}
        className="field text-sm"
      />
      <textarea
        aria-label={bi('বার্তা', 'Message')}
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        rows={2}
        placeholder={bi('বার্তা (ঐচ্ছিক)', 'Message (optional)')}
        className="field py-3 text-sm"
      />
      <button type="submit" disabled={busy} className="btn btn--secondary w-full">
        {busy ? bi('পাঠানো হচ্ছে…', 'Sending…') : bi('পার্টনারশিপ অনুরোধ পাঠান', 'Send partnership request')}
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
  const { bi, digits, fmtNum } = usePrefs()
  usePageSeo(
    bi('BMET এজেন্সি, কফিল যাচাই ও প্রতারণা রিপোর্ট', 'BMET Agency, Kafil Lookup and Scam Reports'),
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
      setCamMsg(bi('এই ব্রাউজারে ক্যামেরা সাপোর্ট নেই, QR ছবি আপলোড করুন।', 'Camera API unavailable, upload a QR image below.'))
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
            setCamMsg(bi('ক্যামেরা চালু হয়েছে, QR ডিকোডের জন্য ছবি আপলোড বা Chrome/Edge ব্যবহার করুন।', 'Camera active. Upload a QR photo or use Chrome/Android BarcodeDetector.'))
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
      setCamMsg(bi('এই ব্রাউজারে QR ইমেজ ডিকোডার নেই, লিংকটি সরাসরি বক্সে পেস্ট করুন।', 'BarcodeDetector not supported here, paste the URL directly.'))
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

  const tierBadge: Record<string, { label: string; cls: string }> = {
    VERIFIED_ACTIVE: { label: bi('Green Tier, BMET অনুমোদিত', 'Green Tier, BMET verified'), cls: 'border-safe text-safe' },
    UNDER_SURVEILLANCE: { label: bi('Amber Tier, নজরদারিতে', 'Amber Tier, surveillance'), cls: 'border-warn text-warn' },
    UNREGISTERED_FRAUD: { label: bi('Red Tier, অননুমোদিত দালাল', 'Red Tier, unregistered broker'), cls: 'border-danger text-danger' },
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
    QRCode.toDataURL(verifyUrl, { width: 240, margin: 1 })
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
      setReportMsg(bi('রিপোর্ট জমা হয়েছে। অ্যাডমিন যাচাইয়ের পর ভেরিফায়েড সতর্কতা হিসেবে দেখাবে।', 'Scam report submitted. Visible with moderation badge after review.'))
    } catch {
      setReportMsg(bi('রিপোর্ট পাঠানো যায়নি, আবার চেষ্টা করুন।', 'Failed to submit report, please retry.'))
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
      setClaimMsg(bi('মালিকানা দাবি জমা হয়েছে। অ্যাডমিন যাচাই করে ব্যাজ সক্রিয় করবেন।', 'Ownership claim submitted. An admin will verify your RL documents.'))
    } catch {
      setClaimMsg(bi('অনুরোধ পাঠানো যায়নি, আবার চেষ্টা করুন।', 'Could not submit claim, please retry.'))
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

  const graphNodeDetail = {
    rl1428: {
      title: 'Green Bengal Overseas (RL-1428)',
      body: bi('BMET ভেরিফায়েড (৯৬/১০০)। সরাসরি Al-Madinah Logistics-এ বৈধ WPS চুক্তিতে কর্মী পাঠায়; কোনো পাসপোর্ট আটকের রেকর্ড নেই।', 'BMET verified (96/100). Supplies Al-Madinah Logistics with 100% WPS salary compliance and zero passport retention.'),
    },
    rl0892: {
      title: 'Watchlist Agency (RL-0892)',
      body: bi('সতর্কতা তালিকায় (৫৪/১০০)। সাব-এজেন্টের মাধ্যমে ঝুঁকিপূর্ণ কফিলের কাছে চুক্তি পাঠানোর ইতিহাস রয়েছে।', 'Surveillance tier (54/100). Linked via sub-agents to sponsors with delayed wage complaints.'),
    },
    dalal: {
      title: 'Hasan Dalal (Unregistered Broker)',
      body: bi('লাইসেন্সবিহীন দালাল (১২/১০০)। ৩.৫ লক্ষ টাকা অগ্রিম নিয়ে ড্রাইভার বলে ক্লিনার ভিসায় Al-Bashaer-এ পাঠায়।', 'Unregistered broker (12/100). Demands BDT 350,000 upfront and routes victims to Al-Bashaer on downgraded visas.'),
    },
    madinah: {
      title: 'Al-Madinah Logistics (CR 1010349821)',
      body: bi('ট্রাস্ট স্কোর ৯৫/১০০। নিয়মিত Qiwa ও WPS ব্যাংকের মাধ্যমে বেতন পরিশোধ করে।', 'Trust score 95/100. Full Qiwa digital contract and timely WPS bank transfers.'),
    },
    bashaer: {
      title: 'Al-Bashaer General Trading',
      body: bi('উচ্চ ঝুঁকিপূর্ণ কফিল (১৮/১০০)। শ্রম আদালতে ৩টি সক্রিয় অভিযোগ: বেতন বকেয়া, পদবি পরিবর্তন ও পাসপোর্ট জব্দ।', 'Critical risk sponsor (18/100). Three active labor court cases for salary suppression and passport seizure.'),
    },
    huroob: {
      title: '3 Active Labor Court and Huroob Dossiers',
      body: bi('KSA Art. 90 (WPS), Art. 38 এবং Decision 166 লঙ্ঘনের প্রমাণসহ EOC রেসকিউ ও ট্রান্সফার কেস।', 'Active statutory violations under KSA Art. 90, Art. 38 and Decision 166 escalated to labor court.'),
    },
  }[selectedGraphNode]

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 py-12 sm:py-16">
        <div className="border-b border-rule pb-8">
          <h1 className="font-display text-ink">
            {bi('এজেন্সি, বিদেশি কোম্পানি বা ওয়েবসাইট যাচাই করুন', 'Verify a recruiting agency, employer, or domain')}
          </h1>
          <p className="lead mt-4 text-ink-2">
            {bi('লাইসেন্স নম্বর (RL-1428), কোম্পানির নাম অথবা ওয়েবসাইটের ঠিকানা লিখে আসল কি না এবং অতীত অভিযোগ আছে কি না দেখুন।', 'Enter a BMET RL license number, foreign company name, or website address to inspect authenticity and past complaints.')}
          </p>
        </div>

        {/* Live Graph + Open-Source OSINT Search */}
        <div className="mt-8 border border-ink bg-paper-2 p-6">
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
                setOsintErr(bi('লাইভ রেজিস্ট্রি অনুসন্ধান ব্যর্থ হয়েছে, আবার চেষ্টা করুন।', 'Live OSINT lookup failed, please retry.'))
              } finally {
                setOsintBusy(false)
              }
            }}
            className="flex flex-col gap-3 lg:flex-row lg:items-center"
          >
            <input
              aria-label={bi('কোম্পানি বা RL নম্বর', 'Company or RL number')}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={bi('কোম্পানি, RL-1428, Al-Bashaer বা Qatar Airways লিখুন…', 'Company, RL-1428, Al-Bashaer, or Qatar Airways…')}
              className="field flex-1 text-sm"
            />
            <input
              aria-label={bi('ডোমেইন বা ইমেইল', 'Domain or email')}
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder={bi('ডোমেইন বা ইমেইল (ঐচ্ছিক: aramco.com)', 'Offer domain or email (optional)')}
              className="field text-sm lg:w-64"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={osintBusy || (!queryText.trim() && !domainInput.trim())}
                className="btn flex-1 sm:flex-none"
              >
                {osintBusy ? bi('খোঁজা হচ্ছে…', 'Checking…') : bi('যাচাই করুন', 'Check now')}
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
                  className="btn btn--quiet"
                >
                  {bi('মুছুন', 'Clear')}
                </button>
              )}
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">{bi('দ্রুত স্যাম্পল:', 'Samples:')}</span>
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
                className="border border-rule bg-paper px-2.5 py-1 text-xs text-ink-2 hover:border-ink hover:text-ink"
              >
                {item.q}{item.d ? ` (${item.d})` : ''}
              </button>
            ))}
            <Link to="/tools?tab=countries" className="link-signal ms-auto font-medium">
              {bi('১৯৫ দেশের দূতাবাস ডিরেক্টরি', '195-country embassy directory')}
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted">
            <span>
              {bi(
                `পাইলট রেজিস্ট্রি নমুনা: এজেন্সি ${digits(agencies.length)}, কফিল ${digits(kafils.length)} (BMET MoU-এর আগে কিউরেটেড পাইলট ডেটাসেট)`,
                `Pilot registry sample: ${agencies.length} agencies, ${kafils.length} sponsors (curated pilot dataset pending official BMET MoU sync)`,
              )}
            </span>
            <div className="flex items-center gap-3 font-mono-fig">
              {queryText && <span>Filter: “{queryText}”</span>}
              <span className="text-accent">
                {dataSourceLabel === 'live'
                  ? bi('পাইলট রেজিস্ট্রি (Firestore) + লাইভ ৬-সোর্স OSINT', 'Pilot dataset (Firestore) + Live 6-source OSINT')
                  : bi('পাইলট ডেটাসেট + লাইভ ৬-সোর্স OSINT', 'Pilot dataset + Live 6-source OSINT')}
              </span>
            </div>
          </div>
          {osintErr && <p role="alert" className="mt-2 text-xs text-danger">{osintErr}</p>}
        </div>

        <LiveOsintPanel result={osintResult} loading={osintBusy} />

        {/* Collective Employer Default Radar */}
        {radarAlerts.length > 0 && (
          <section className="mt-10 border border-rule bg-paper p-6">
            <h2 className="text-2xl text-ink">
              {bi('বিদেশি কোম্পানির বেতন-বকেয়া আগাম সতর্কতা রাডার', 'Collective employer wage-delay radar')}
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {radarAlerts.map((al) => {
                const tone =
                  al.alertLevel === 'RED_FREEZE'
                    ? 'border-l-danger text-danger'
                    : al.alertLevel === 'AMBER_WATCH'
                      ? 'border-l-warn text-warn'
                      : 'border-l-safe text-safe'
                return (
                  <div key={al.id} className={`border-y border-r border-l-4 border-rule bg-paper-2 p-4 text-xs ${tone}`}>
                    <div className="flex items-center justify-between font-mono-fig">
                      <span>{al.alertLevel.replace('_', ' ')}</span>
                      <span>{al.signalCount} {bi('রিপোর্ট', 'signals')}</span>
                    </div>
                    <div className="mt-2 text-base font-medium text-ink">{al.employer}</div>
                    <div className="text-xs text-muted">{al.city}</div>
                    <p className="mt-2 leading-relaxed text-ink-2">{bi(al.reasonBn, al.reasonEn)}</p>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* Fake Visa Link & QR Inspector + Live SVG Badge */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="border border-rule bg-paper p-6 lg:col-span-2">
            <h2 className="text-2xl text-ink">
              {bi('ভুয়া ভিসা লিংক ও QR URL চেকার', 'Fake visa link and QR URL inspector')}
            </h2>
            <p className="mt-2 text-sm text-ink-2">
              {bi(
                'ভিসার QR কোড বা হোয়াটসঅ্যাপে পাওয়া লিংকটি আসল সরকারি পোর্টাল (mofa.gov.sa, qiwa.sa, mom.gov.sg) নাকি নকল ফিশিং সাইট তা যাচাই করুন।',
                'Check whether a visa QR link points to an official government portal or a lookalike phishing domain.',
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
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                aria-label={bi('ভিসা লিংক', 'Visa link URL')}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://visa.mofa.gov.sa"
                className="field font-mono-fig flex-1 text-sm"
              />
              <button
                type="submit"
                disabled={urlBusy || !urlInput.trim()}
                className="btn btn--secondary"
              >
                {urlBusy ? bi('যাচাই হচ্ছে…', 'Scanning…') : bi('লিংক যাচাই', 'Inspect URL')}
              </button>
              <button
                type="button"
                onClick={() => (camOpen ? stopQrCamera() : void startQrCamera())}
                className="btn btn--quiet"
              >
                {camOpen ? bi('ক্যামেরা বন্ধ', 'Stop cam') : bi('QR ক্যামেরা', 'QR cam')}
              </button>
              <label className="btn btn--quiet cursor-pointer">
                {bi('QR ছবি', 'QR photo')}
                <input type="file" accept="image/*" onChange={(ev) => void scanQrFromImage(ev)} className="hidden" />
              </label>
            </form>
            {camOpen && (
              <div className="mt-4 border border-ink bg-paper-3 p-2">
                <video ref={videoRef} playsInline muted poster="/brand/logo-1024.png" className="mx-auto max-h-52" />
              </div>
            )}
            {camMsg && <p className="mt-2 text-xs text-warn">{camMsg}</p>}
            {urlErr && <p role="alert" className="mt-2 text-xs text-danger">{urlErr}</p>}
            {urlResult && (
              <div
                role="status"
                className={`mt-4 border-y border-r border-l-4 border-rule bg-paper-2 p-4 text-xs ${
                  urlResult.verdict === 'OFFICIAL'
                    ? 'border-l-safe'
                    : urlResult.verdict === 'HIGH_RISK'
                      ? 'border-l-danger'
                      : 'border-l-warn'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-fig font-medium text-ink">
                  <span>
                    {urlResult.verdict}, {urlResult.hostname} ({urlResult.protocol.replace(':', '').toUpperCase()})
                  </span>
                  {urlResult.domainReport?.domainAgeDays != null && (
                    <span className="text-muted">
                      Age {urlResult.domainReport.domainAgeDays}d, MX {urlResult.domainReport.hasMx ? 'yes' : 'no'}
                    </span>
                  )}
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-ink-2">
                  {urlResult.reasonsBn.map((r, idx) => <li key={idx}>{r}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="border border-rule bg-paper p-6">
            <h2 className="text-2xl text-ink">
              {bi('এজেন্সি ভেরিফায়েড ব্যাজ', 'Embeddable trust badge')}
            </h2>
            <p className="mt-2 text-sm text-ink-2">
              {bi('যেকোনো লাইসেন্সড এজেন্সি তাদের ওয়েবসাইটে সরাসরি লাইভ ট্রাস্ট ব্যাজ এম্বেড করতে পারবে।', 'Licensed agencies can embed this live edge-verified SVG badge directly on their websites.')}
            </p>
            <div className="mt-4 flex justify-center border border-rule bg-paper-2 p-4">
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
              className="btn btn--secondary mt-4 w-full"
            >
              {badgeCopied ? bi('কোড কপি হয়েছে', 'Embed HTML copied') : bi('Embed HTML কপি করুন', 'Copy embed HTML')}
            </button>
          </div>
        </div>

        {/* Interactive Trust Comparison Bar Chart */}
        {agencyRows.length > 0 && (
          <div className="mt-10">
            <InteractiveBarChart
              title={bi('এজেন্সি ট্রাস্ট স্কোর বনাম WPS কমপ্লায়েন্স তুলনা', 'Agency trust score vs WPS compliance')}
              subtitle={bi('যেকোনো এজেন্সির বারে ক্লিক করলে নিচে ফিল্টার হবে', 'Click any bar to filter agency profiles below')}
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
                color: a.trustScore >= 80 ? 'var(--color-success)' : a.trustScore >= 50 ? 'var(--color-warn)' : 'var(--color-error)',
                secondaryColor: 'var(--color-accent)',
                detail: `${a.complaintCount} complaints`,
              }))}
            />
          </div>
        )}

        {/* Agency Profiles */}
        {(agencies.length > 0 || !queryText) && (
          <section className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl text-ink">{bi('এজেন্সি প্রোফাইল (পাইলট ডেটাসেট, BMET ৩-স্তর)', 'Agency profiles (pilot dataset, BMET 3-tier)')}</h2>
              <span className="text-xs text-muted">
                {bi('অফিশিয়াল BMET লাইভ API সংযুক্তির আগ পর্যন্ত নমুনা পাইলট রেকর্ড', 'Curated pilot profiles until official BMET MoU registry sync')}
              </span>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-3">
              {agencies.map((a) => {
                const badge = tierBadge[a.status]
                const cleanSafety = Math.max(0, 100 - a.complaintCount * 5)
                return (
                  <article key={a.id} className="flex flex-col justify-between border border-rule bg-paper p-6">
                    <div>
                      <span className={`inline-block border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <h3 className="mt-3 text-xl text-ink">{a.name}</h3>
                      <p className="font-mono-fig mt-1 text-xs text-muted">
                        {a.rlNumber ? `License ${a.rlNumber}` : 'Unregistered broker'}, {a.proprietor}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-ink-2">{a.notesBn}</p>
                    </div>
                    <div className="mt-5 space-y-3 border-t border-rule pt-4">
                      {[
                        { label: bi('ট্রাস্ট স্কোর', 'Trust score'), val: a.trustScore, text: digits(`${a.trustScore}/100`), bar: a.trustScore >= 80 ? 'bg-safe' : a.trustScore >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: bi('WPS বেতন নিয়মানুবর্তিতা', 'WPS compliance'), val: a.wpsComplianceRate, text: digits(`${a.wpsComplianceRate}%`), bar: a.wpsComplianceRate >= 80 ? 'bg-safe' : a.wpsComplianceRate >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: bi('অভিযোগ সুরক্ষা', 'Complaint safety'), val: cleanSafety, text: bi(`${digits(a.complaintCount)}টি অভিযোগ`, `${a.complaintCount} complaints`), bar: cleanSafety >= 80 ? 'bg-safe' : cleanSafety >= 50 ? 'bg-warn' : 'bg-danger' },
                      ].map((m) => (
                        <div key={m.label}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted">{m.label}</span>
                            <span className="font-mono-fig text-ink">{m.text}</span>
                          </div>
                          <div className="mt-1 h-1.5 bg-paper-2" role="progressbar" aria-label={m.label} aria-valuenow={Math.round(m.val)} aria-valuemin={0} aria-valuemax={100}>
                            <div className={`h-full ${m.bar}`} style={{ width: `${Math.min(100, Math.max(4, m.val))}%` }} />
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => { setCopiedEmbed(false); setQrAgency(a) }}
                          className="btn btn--secondary btn--compact flex-1"
                        >
                          {bi('QR সার্টিফিকেট', 'QR certificate')}
                        </button>
                        <Link
                          to={`/verify?verify=${encodeURIComponent(a.rlNumber || a.name)}`}
                          className="btn btn--quiet btn--compact"
                        >
                          {bi('যাচাই', 'Verify')}
                        </Link>
                        {a.rlNumber && (
                          <button
                            type="button"
                            onClick={() => { setClaimMsg(''); setClaimAgency(a) }}
                            className="btn btn--quiet btn--compact"
                          >
                            {bi('ক্লেইম', 'Claim')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => shareWhatsApp(`ProbashiShield AI Agency Check:\n${a.name} (${a.rlNumber || 'Unregistered'})\nTrust Score: ${a.trustScore}/100 | Status: ${a.status}\nCheck live: https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(a.rlNumber || a.name)}`)}
                          className="btn btn--quiet btn--compact"
                          title="Share on WhatsApp"
                        >
                          WA
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {queryText && agencies.length === 0 && (
          <div className="mt-6 border border-rule bg-paper-2 p-4 text-sm text-ink-2">
            {bi(`“${queryText}”-এর জন্য কোনো রিক্রুটিং এজেন্সি রেকর্ড নেই।`, `No recruiting agency profile for “${queryText}”.`)}{' '}
            {kafils.length > 0 ? bi('নিচে কফিল বা নিয়োগকর্তা রেকর্ড দেখুন।', 'See Kafil records below.') : bi('অন্য নাম বা RL নম্বর দিয়ে খুঁজুন।', 'Try another name or RL number.')}
          </div>
        )}

        {/* Kafil Knowledge Graph Lookup */}
        {kafils.length > 0 && (
          <section className="mt-12">
            <h2 className="text-2xl text-ink">{bi('নিয়োগকর্তা ও কফিল রেজিস্ট্রি (CR Lookup)', 'Employer and Kafil records (CR lookup)')}</h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {kafils.map((k) => (
                <article key={k.id} className="border border-rule bg-paper p-6">
                  <div className="flex items-start justify-between gap-3 border-b border-rule pb-3">
                    <div>
                      <h3 className="text-lg text-ink">{k.nameEn}</h3>
                      <div dir="rtl" className="text-xs text-muted">{k.nameAr}</div>
                      <div className="font-mono-fig mt-1 text-xs text-muted">CR {k.crNumber}, {k.city}</div>
                    </div>
                    <span className={`font-mono-fig shrink-0 border px-2.5 py-1 text-xs ${k.trustScore < 50 ? 'border-danger text-danger' : 'border-safe text-safe'}`}>
                      {digits(`${k.trustScore}/100`)}
                    </span>
                  </div>
                  {k.complaintHistory.length > 0 ? (
                    <ul className="mt-4 list-disc space-y-1 pl-4 text-xs text-danger">
                      {k.complaintHistory.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-4 text-xs font-medium text-safe">
                      {bi('কোনো বকেয়া বেতন বা পাসপোর্ট আটকের অভিযোগ নেই।', 'Zero unpaid wage or passport retention complaints.')}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {queryText && kafils.length === 0 && agencies.length > 0 && (
          <p className="mt-6 text-sm text-muted">
            {bi(`“${queryText}”-এর সাথে মিলে এমন কোনো আলাদা কফিল রেকর্ড নেই।`, `No separate Kafil record matching “${queryText}”.`)}
          </p>
        )}

        {/* Progressive Disclosure: Network Graph, Charts, Fee Caps, Partner Application & AI Due Diligence */}
        <details className="mt-12 border border-ink bg-paper-2 p-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-medium text-ink">
            <span>{bi('বিস্তারিত বিশ্লেষণ (নেটওয়ার্ক গ্রাফ, প্রতারণার চার্ট, সরকারি ফি সীমা ও AI মূল্যায়ন)', 'Advanced analytics (network graph, scam charts, BMET caps and AI due diligence)')}</span>
            <span className="border border-rule bg-paper px-3 py-1 text-xs text-accent">{bi('দেখুন', 'Expand')}</span>
          </summary>

          <div className="mt-6 border border-rule bg-paper p-6">
            <h2 className="text-2xl text-ink">
              {bi('এজেন্সি, কফিল ও শ্রম আদালত অভিযোগ নেটওয়ার্ক গ্রাফ', 'Agency, Kafil and complaint knowledge graph')}
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              {bi('যেকোনো নোডে ক্লিক করে দেখুন কোন এজেন্সি বা দালাল কোন বিদেশি কফিলের সাথে যুক্ত।', 'Click any node to trace agency-to-sponsor supply lines and labor court cases.')}
            </p>
            <div className="mt-5 grid gap-5 lg:grid-cols-12">
              <div className="overflow-x-auto border border-rule bg-paper-2 p-4 lg:col-span-8">
                <svg viewBox="0 0 620 230" className="h-56 w-full min-w-[500px]" role="img" aria-label="Agency to Kafil Knowledge Graph">
                  <line x1="120" y1="50" x2="310" y2="65" stroke="var(--color-success)" strokeWidth="2" />
                  <line x1="120" y1="115" x2="310" y2="165" stroke="var(--color-warn)" strokeWidth="2" strokeDasharray="5 4" />
                  <line x1="120" y1="180" x2="310" y2="165" stroke="var(--color-error)" strokeWidth="2.5" />
                  <line x1="310" y1="165" x2="505" y2="165" stroke="var(--color-error)" strokeWidth="2.5" />
                  <line x1="310" y1="65" x2="505" y2="65" stroke="var(--color-success)" strokeWidth="2" />

                  {[
                    { id: 'rl1428', x: 20, y: 28, w: 155, label: 'Green Bengal RL-1428', sub: 'Trust 96/100', stroke: 'var(--color-success)' },
                    { id: 'rl0892', x: 20, y: 93, w: 155, label: 'Surveillance RL-0892', sub: 'Trust 54/100', stroke: 'var(--color-warn)' },
                    { id: 'dalal', x: 20, y: 158, w: 155, label: 'Hasan Dalal (Unreg)', sub: 'Trust 12/100', stroke: 'var(--color-error)' },
                    { id: 'madinah', x: 235, y: 42, w: 160, label: 'Al-Madinah Logistics', sub: 'CR 1010349821', stroke: 'var(--color-success)' },
                    { id: 'bashaer', x: 235, y: 142, w: 160, label: 'Al-Bashaer Trading', sub: 'Kafil 18/100', stroke: 'var(--color-error)' },
                    { id: 'huroob', x: 435, y: 142, w: 165, label: '3 Labor Court Cases', sub: 'WPS + Passport', stroke: 'var(--color-error)' },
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
                        fill="var(--color-paper)"
                        stroke={selectedGraphNode === n.id ? 'var(--color-accent)' : n.stroke}
                        strokeWidth={selectedGraphNode === n.id ? 2.5 : 1.5}
                      />
                      <text x={n.x + 10} y={n.y + 19} fontSize="11" fontWeight="600" fill="var(--color-ink)">{n.label}</text>
                      <text x={n.x + 10} y={n.y + 35} fontSize="10" fill={n.stroke}>{n.sub}</text>
                    </g>
                  ))}
                  <rect x="435" y="42" width="165" height="46" fill="var(--color-paper)" stroke="var(--color-accent)" strokeWidth="1.5" />
                  <text x="445" y="61" fontSize="11" fontWeight="600" fill="var(--color-ink)">100% WPS Compliant</text>
                  <text x="445" y="77" fontSize="10" fill="var(--color-success)">0 disputes, Qiwa active</text>
                </svg>
              </div>
              <div className="border border-rule bg-paper-2 p-5 text-sm lg:col-span-4">
                <div className="text-xs text-muted">{bi('নির্বাচিত নোড', 'Selected node')}</div>
                {graphNodeDetail && (
                  <>
                    <h3 className="mt-1 text-lg text-ink">{graphNodeDetail.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-2">{graphNodeDetail.body}</p>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <InteractiveDonutChart
              title={bi('প্রবাসী প্রতারণার প্রধান ধরন (কমিউনিটি রিপোর্ট)', 'Top migrant scam vectors')}
              centerLabel={bi('মোট সতর্কতা', 'Alerts tracked')}
              segments={[
                { id: 'overcharge', label: bi('অতিরিক্ত ফি দাবি', 'Illegal fee overcharge'), value: 38, color: 'var(--color-error)' },
                { id: 'salary', label: bi('বেতন ও পদবি প্রতারণা', 'Salary and trade swap'), value: 27, color: 'var(--color-warn)' },
                { id: 'passport', label: bi('পাসপোর্ট জব্দ', 'Passport confiscation'), value: 18, color: 'var(--color-accent)' },
                { id: 'fakeurl', label: bi('ভুয়া ভিসা লিংক / QR', 'Fake visa link or QR'), value: 17, color: 'var(--color-success)' },
              ]}
            />
            <InteractiveDualAreaChart
              title={bi('মাসিক যাচাইকৃত নিরাপদ নিয়োগ বনাম প্রতিহত প্রতারণা', 'Monthly verified hires vs fraud blocked')}
              subtitle={bi('প্রতি মাসে ক্লিক করে তুলনা দেখুন', 'Click months to compare safe placements and blocked scams')}
              primaryLabel={bi('নিরাপদ যাচাই', 'Safe verified')}
              secondaryLabel={bi('প্রতারণা শনাক্ত', 'Fraud caught')}
              primaryColor="var(--color-success)"
              secondaryColor="var(--color-error)"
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

          <div className="mt-6 border border-rule bg-paper p-6">
            <h2 className="text-2xl text-ink">
              {bi('দেশভিত্তিক সরকারি BMET সর্বোচ্চ অভিবাসন ব্যয় সীমা', 'Official Bangladesh (BMET) maximum fee ceilings')}
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              {bi('দালাল বা এজেন্সি নিচের সরকারি সীমার চেয়ে বেশি টাকা চাইলে অভিবাসন আইন ২০১৩ অনুযায়ী তা বেআইনি।', 'Any recruitment fee demanded above these statutory ceilings violates the Emigration Act 2013.')}
            </p>
            <dl className="mt-5 grid border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
              {[
                { country: 'Saudi Arabia (সৌদি আরব)', cap: '৳১,৬৫,০০০', note: 'Skilled and general cap' },
                { country: 'Malaysia (মালয়েশিয়া)', cap: '৳৭৮,৯৯০', note: 'Memorandum official cap' },
                { country: 'UAE (সংযুক্ত আরব আমিরাত)', cap: '৳১,০৭,৭৮০', note: 'Standard contract cap' },
                { country: 'Qatar (কাতার)', cap: '৳১,০০,৭৮০', note: 'Company visa cap' },
              ].map((row, idx) => (
                <div key={row.country} className={`border-b border-rule p-4 ${idx > 0 ? 'lg:border-l' : ''}`}>
                  <dt className="text-xs font-medium text-ink">{row.country}</dt>
                  <dd className="font-mono-fig mt-2 text-2xl text-accent">{row.cap}</dd>
                  <dd className="mt-1 text-xs text-muted">{row.note}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="border border-rule bg-paper p-6">
              <h2 className="text-2xl text-ink">{bi('এজেন্সি পার্টনার প্রোগ্রাম', 'Agency partner program')}</h2>
              <p className="mt-1 text-sm text-ink-2">{bi('সৎ রিক্রুটিং এজেন্সিদের জন্য Verified Trust Badge।', 'Verified Trust Badge for ethical recruiting agencies.')}</p>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-ink-2">
                {benefits.map((b) => (
                  <li key={b.en}>{bi(b.bn, b.en)}</li>
                ))}
              </ul>
              <div className="mt-5 border-t border-rule pt-4 text-sm text-ink">
                <span className="font-medium">{bi('মাসিক প্ল্যান: ', 'Monthly tier: ')}</span>
                {bi('৳১৫,০০০ থেকে ৳৪০,০০০ (ভলিউম অনুযায়ী)', 'BDT 15,000 to 40,000 (by volume)')}
              </div>
            </div>

            <div className="border border-rule bg-paper p-6">
              <h2 className="text-2xl text-ink">{bi('ভেরিফায়েড ব্যাজের জন্য আবেদন করুন', 'Apply for verified badge')}</h2>
              <p className="mt-1 text-sm text-ink-2">{bi('নিচের ফর্ম পূরণ করুন, আমাদের টিম যাচাই করে যোগাযোগ করবে।', 'Complete the form below and our team will verify and reach out.')}</p>
              <AgencyForm />
            </div>
          </div>

          <div className="mt-6 border border-rule bg-paper p-6">
            <h2 className="text-2xl text-ink">
              {bi('এজেন্সি ও ভিসা অফার AI মূল্যায়ন (Go / Caution / Walk-Away)', 'AI agency and offer due diligence')}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <input aria-label={bi('এজেন্সির নাম', 'Agency or broker name')} value={ddAgency} onChange={(e) => setDdAgency(e.target.value)} placeholder={bi('এজেন্সি বা দালালের নাম', 'Agency or broker name')} className="field text-xs" />
              <select aria-label={bi('দেশ', 'Country')} value={ddCountry} onChange={(e) => setDdCountry(e.target.value)} className="field text-xs">
                <option value="Saudi Arabia">Saudi Arabia</option>
                <option value="UAE">UAE</option>
                <option value="Qatar">Qatar</option>
                <option value="Malaysia">Malaysia</option>
              </select>
              <input aria-label={bi('ফি (টাকা)', 'Fee BDT')} type="text" inputMode="numeric" value={digits(ddFee)} onChange={(e) => setDdFee(toEnDigits(e.target.value).replace(/[^\d]/g, ''))} placeholder={digits('350000')} className="field font-mono-fig text-xs" />
              <input aria-label={bi('বেতন', 'Salary')} value={ddSalary} onChange={(e) => setDdSalary(e.target.value)} placeholder="1800 SAR" className="field font-mono-fig text-xs" />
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
                    feeBdt: parseLocaleNumber(ddFee),
                    salaryText: ddSalary.trim(),
                  }))
                } finally {
                  setDdBusy(false)
                }
              }}
              className="btn btn--secondary mt-4"
            >
              {ddBusy ? bi('বিশ্লেষণ হচ্ছে…', 'Analyzing…') : bi('AI অফার যাচাই করুন', 'Run AI due diligence')}
            </button>
            {ddResult && (
              <div role="status" className="rule-double mt-5 border-b border-rule bg-paper-2 p-5 text-xs">
                <div className={`font-mono-fig font-medium ${ddResult.decision === 'GO' ? 'text-safe' : ddResult.decision === 'WALK_AWAY' ? 'text-danger' : 'text-warn'}`}>
                  {bi(
                    `রায়: ${ddResult.decision}, সরকারি সীমা ৳${fmtNum(ddResult.govtCapBdt)}, অতিরিক্ত ৳${fmtNum(ddResult.overchargeBdt)} (${ddResult.engine})`,
                    `Verdict: ${ddResult.decision}, Cap BDT ${fmtNum(ddResult.govtCapBdt)}, Overcharge BDT ${fmtNum(ddResult.overchargeBdt)} (${ddResult.engine})`,
                  )}
                </div>
                <p className="mt-2 text-sm text-ink">{ddResult.summaryBn}</p>
                {ddResult.leveragePointsBn.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-ink-2">
                    {ddResult.leveragePointsBn.map((pt, idx) => <li key={idx}>{pt}</li>)}
                  </ul>
                )}
              </div>
            )}
          </div>
        </details>

        {/* Community Scam Reports */}
        <section className="mt-12 grid gap-6 md:grid-cols-12">
          <div className="border border-danger bg-paper-2 p-6 md:col-span-5">
            <h2 className="text-2xl text-ink">{bi('দালাল বা প্রতারক এজেন্সি রিপোর্ট করুন', 'Report a fraudulent broker or agency')}</h2>
            <p className="mt-2 text-sm text-ink-2">{bi('ভুয়া ভিসা বা অতিরিক্ত টাকা নিলে অন্য প্রবাসীদের বাঁচাতে রিপোর্ট জমা দিন।', 'Help protect fellow migrants by reporting fake visas or illegal surcharges.')}</p>
            {reportMsg && <div role="status" className="mt-4 border border-safe bg-paper p-3 text-xs text-safe">{reportMsg}</div>}
            {!user ? (
              <p className="mt-4 text-sm text-ink-2">
                {bi('রিপোর্ট জমা দিতে', 'Please')} <Link to="/login" className="link-signal font-medium">{bi('লগইন', 'sign in')}</Link> {bi('করুন।', 'to submit a report.')}
              </p>
            ) : (
              <form onSubmit={submitScamReport} className="mt-4 space-y-3">
                <input required minLength={2} aria-label={bi('দালাল বা এজেন্সির নাম', 'Broker or agency name')} value={targetName} onChange={(e) => setTargetName(e.target.value)} placeholder={bi('দালাল বা এজেন্সির নাম', 'Broker or agency name')} className="field text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label={bi('RL নং বা ফোন', 'RL number or phone')} value={rlOrPhone} onChange={(e) => setRlOrPhone(e.target.value)} placeholder={bi('RL নং বা ফোন', 'RL no. or phone')} className="field text-xs" />
                  <select aria-label={bi('দেশ', 'Country')} value={reportCountry} onChange={(e) => setReportCountry(e.target.value)} className="field text-xs">
                    {['সৌদি আরব', 'সংযুক্ত আরব আমিরাত', 'কাতার', 'ওমান', 'মালয়েশিয়া', 'সিঙ্গাপুর'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <select aria-label={bi('অভিযোগের ধরন', 'Issue category')} value={reportCat} onChange={(e) => setReportCat(e.target.value)} className="field text-xs">
                  {['বেতন কম / পেশা পরিবর্তন', 'অতিরিক্ত ফি দাবি', 'ভুয়া ভিসা / এয়ারপোর্ট রিজেক্ট', 'পাসপোর্ট আটক'].map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
                <textarea required rows={2} aria-label={bi('ঘটনার বিবরণ', 'Description')} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={bi('ঘটনার সংক্ষিপ্ত বিবরণ…', 'Brief description of the issue…')} className="field py-3 text-sm" />
                <button type="submit" disabled={reportBusy} className="btn btn--danger w-full">
                  {reportBusy ? bi('জমা হচ্ছে…', 'Posting…') : bi('সতর্কতা রিপোর্ট পোস্ট করুন', 'Post scam alert')}
                </button>
              </form>
            )}
          </div>

          <div className="border border-rule bg-paper p-6 md:col-span-7">
            <h2 className="text-2xl text-ink">{bi('সাম্প্রতিক কমিউনিটি প্রতারণা সতর্কতা', 'Recent community scam alerts')}</h2>
            {reports.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{bi('এখনো কোনো কমিউনিটি রিপোর্ট নেই। প্রতারণার তথ্য দিলে এখানে দেখা যাবে।', 'No community scam reports yet. Submitted alerts appear here.')}</p>
            ) : (
              <div className="mt-5 divide-y divide-rule border-t border-rule">
                {reports.map((r) => (
                  <div key={r.id} className="py-4 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-danger">{r.targetName} {r.rlOrPhone ? `(${r.rlOrPhone})` : ''}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`border px-2 py-0.5 ${r.status === 'verified' ? 'border-safe text-safe' : 'border-warn text-warn'}`}>
                          {r.status === 'verified' ? bi('যাচাইকৃত', 'Verified') : bi('রিভিউ চলছে', 'Pending review')}
                        </span>
                        <span className="text-muted">{r.country}, {r.category}</span>
                        <button
                          type="button"
                          onClick={() => shareWhatsApp(`ProbashiShield Scam Alert:\nTarget: ${r.targetName} (${r.rlOrPhone || 'Unregistered'})\nCountry: ${r.country} | Issue: ${r.category}\nDetails: ${r.reason}\nVerify before paying: https://probashi-shield.pages.dev/agency`)}
                          className="border border-rule bg-paper-2 px-2 py-0.5 text-ink hover:border-ink"
                        >
                          WA
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-ink-2">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* QR Trust Certificate Modal */}
        {qrAgency && (
          <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-[var(--color-scrim)] p-4">
            <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-ink bg-paper p-6 text-center">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <span className="text-sm font-medium text-ink">{bi('QR ট্রাস্ট সার্টিফিকেট', 'QR trust certificate')}</span>
                <button type="button" onClick={() => setQrAgency(null)} className="btn btn--quiet btn--compact">{bi('বন্ধ', 'Close')}</button>
              </div>
              <h3 className="mt-4 text-xl text-ink">{qrAgency.name}</h3>
              <p className="font-mono-fig mt-1 text-xs text-muted">{qrAgency.rlNumber || 'Unregistered'}, Trust score {qrAgency.trustScore}/100</p>
              {qrDataUrl && <img src={qrDataUrl} alt="Agency QR" width={192} height={192} className="mx-auto my-5 h-48 w-48 border border-rule p-2" />}
              <p className="text-xs text-ink-2">
                {bi('ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করলে সরাসরি ProbashiShield-এ এজেন্সির বর্তমান ট্রাস্ট স্কোর দেখা যাবে।', 'Scan with any phone camera to view live verification status on ProbashiShield.')}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = `https://probashi-shield.pages.dev/agency?q=${encodeURIComponent(qrAgency.rlNumber || qrAgency.name)}`
                    const snippet = `<a href="${url}" target="_blank" rel="noopener">Verified on ProbashiShield AI (${qrAgency.trustScore}/100)</a>`
                    navigator.clipboard?.writeText(snippet)
                    setCopiedEmbed(true)
                  }}
                  className="btn btn--secondary flex-1"
                >
                  {copiedEmbed ? bi('HTML ব্যাজ কপি হয়েছে', 'Embed HTML copied') : bi('HTML ব্যাজ কপি করুন', 'Copy embed badge')}
                </button>
                <button type="button" onClick={() => window.print()} className="btn btn--quiet">
                  {bi('প্রিন্ট', 'Print')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Agency Ownership Claim Modal */}
        {claimAgency && (
          <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-[var(--color-scrim)] p-4">
            <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-ink bg-paper p-6">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <span className="text-sm font-medium text-ink">{bi('এজেন্সি মালিকানা দাবি ও আপিল', 'Agency claim and right of reply')}</span>
                <button type="button" onClick={() => setClaimAgency(null)} className="btn btn--quiet btn--compact">{bi('বন্ধ', 'Close')}</button>
              </div>
              <h3 className="mt-4 text-xl text-ink">{claimAgency.name}</h3>
              <p className="font-mono-fig mt-1 text-xs text-muted">{claimAgency.rlNumber}</p>
              {claimMsg && <div role="status" className="mt-4 border border-safe bg-paper-2 p-3 text-xs text-safe">{claimMsg}</div>}
              {!user ? (
                <p className="mt-4 text-sm text-ink-2">
                  {bi('প্রোফাইল ক্লেইম করতে', 'Please')} <Link to="/login" className="link-signal font-medium">{bi('লগইন করুন', 'sign in')}</Link>.
                </p>
              ) : (
                <form onSubmit={submitClaim} className="mt-4 space-y-3">
                  <input required aria-label={bi('অফিসিয়াল ফোন বা ইমেইল', 'Official phone or email')} value={claimPhone} onChange={(e) => setClaimPhone(e.target.value)} placeholder={bi('অফিসিয়াল ফোন বা ইমেইল', 'Official phone or email')} className="field text-sm" />
                  <textarea required rows={2} aria-label={bi('BMET লাইসেন্স বিবরণ', 'BMET license details')} value={claimNote} onChange={(e) => setClaimNote(e.target.value)} placeholder={bi('BMET লাইসেন্স রেফারেন্স বা আপিলের বিবরণ…', 'BMET RL license details or response…')} className="field py-3 text-sm" />
                  <button type="submit" disabled={claimBusy} className="btn btn--secondary w-full">
                    {claimBusy ? bi('জমা হচ্ছে…', 'Submitting…') : bi('যাচাই অনুরোধ পাঠান', 'Submit verification claim')}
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
