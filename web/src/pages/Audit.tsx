import { useEffect, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, addDoc, deleteDoc, updateDoc, doc, serverTimestamp, query, where, getDocs, limit } from 'firebase/firestore'
import {
  uploadContract,
  fileUrl,
  analyzeContract,
  rewriteContractClause,
  runLegalCopilot,
  scanBrokerMessage,
  transcribeAudioEdge,
  type ClauseRewriteResult,
  type DomainAuditReport,
  type EngineAttempt,
  type GroundingMeta,
  type MessageScanResult,
  type StructuredAnalysis,
  type CopilotActionResult,
} from '../lib/api'
import { evaluateAuditWithRAG, extractDomainsFromText, type FullAuditReport } from '../lib/rag'
import { recordAudioClip, startBanglaVoiceInput, supportsEdgeAudioRecording, supportsVoiceInput } from '../lib/voice'
import { speakText, stopReading } from '../lib/tts'
import { parsePassportMrz, type PassportMrzResult } from '../lib/mrz'
import { usePageSeo } from '../lib/seo'
import { usePrefs } from '../lib/prefs'
import { Stepper, VerdictBanner } from '../ui/Primitives'
import { BackendTraceHud } from '../components/BackendTraceHud'
import { redactSensitivePii } from '../lib/prompts'

const ENGINE_LABEL: Record<string, string> = {
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash Lite',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
  'groq-llama4-scout': 'Groq Llama 4 Scout',
  '@cf/meta/llama-4-scout-17b-16e-instruct': 'Llama 4 Scout Vision',
  'local-rag': 'Triple-RAG Engine',
}

interface PastAudit {
  id: string
  brokerPromise?: string
  ragScore?: number
  ragRisk?: string
  engine?: string
  status?: string
  aiReport?: string
  sha256?: string | null
}

async function renderSampleContractFile(kind: 'fraud' | 'clean' | 'passport'): Promise<File> {
  const c = document.createElement('canvas')
  c.width = 960
  c.height = 640
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.strokeStyle = '#1E293B'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, c.width - 48, c.height - 48)

  ctx.fillStyle = '#0F172A'
  ctx.font = 'bold 26px sans-serif'
  ctx.fillText(
    kind === 'passport'
      ? 'BANGLADESH PASSPORT BIO PAGE (ECR STAMPED)'
      : kind === 'fraud'
      ? 'EMPLOYMENT CONTRACT - KSA (SAMPLE FRAUD)'
      : 'EMPLOYMENT CONTRACT - KSA (VERIFIED)',
    52,
    76,
  )
  ctx.font = '18px monospace'
  const lines = kind === 'passport'
    ? [
        'Surname / Given Name: ISLAM / SHAFIQUL',
        'Passport No: EG0849216   |   Nationality: BANGLADESHI',
        'Date of Birth: 14 MAR 1993   |   Sex: M',
        'Date of Expiry: 09 JAN 2032',
        'BMET Clearance Status: ECR Stamp Verified',
        '--------------------------------------------------------------',
        'P<BGDISLAM<<SHAFIQUL<<<<<<<<<<<<<<<<<<<<<<<<',
        'EG08492166BGD9303140M32010931993269458200<42',
      ]
    : kind === 'fraud'
    ? [
        'Employer / Kafil: Al-Bashaer General Trading & Contracting Est.',
        'Agency: Al-Hasan Overseas & Travels (Hasan Dalal)',
        'CR Number: 1010729381  |  City: Riyadh, KSA',
        '--------------------------------------------------------------',
        'Profession (مهنة): Cleaner (عامل نظافة)',
        'Monthly Basic Salary (راتب): 800 SAR (at employer discretion)',
        'Leave Policy: No annual leave allowed before 24 months',
        'Passport Clause: Worker passport retained by Kafil custody',
        'Duties: Employer may reassign to farm or domestic work',
        'Recruitment Fee: 3,50,000 BDT collected by agent',
      ]
    : [
        'Employer / Kafil: Al-Madinah Logistics & Transport Co.',
        'Agency: Green Bengal Overseas (BMET License RL-1428)',
        'CR Number: 1010349821  |  City: Jeddah, KSA',
        '--------------------------------------------------------------',
        'Profession (مهنة): Private Driver (سائق خاص)',
        'Monthly Salary (WPS): 2500 SAR deposited 1st of every month',
        'Annual Leave: 30 days paid annual leave + return airfare',
        'Passport Custody: Retained strictly by employee',
        'Contract Duration: 24 months compliant with KSA Labor Law',
      ]

  lines.forEach((l, idx) => ctx.fillText(l, 52, 130 + idx * 42))

  if (kind === 'fraud') {
    // Simulated whiteout patch so ELA forensics lights up realistically
    ctx.fillStyle = '#F1F5F9'
    ctx.fillRect(360, 318, 120, 32)
    ctx.fillStyle = '#DC2626'
    ctx.font = 'bold 20px monospace'
    ctx.fillText('800 SAR', 370, 340)
  }

  const blob = await new Promise<Blob>((resolve) => c.toBlob((b) => resolve(b!), 'image/jpeg', 0.92))
  const fname = kind === 'passport' ? 'sample-passport-mrz.jpg' : kind === 'fraud' ? 'sample-fraudulent-contract.jpg' : 'sample-clean-contract.jpg'
  return new File([blob], fname, { type: 'image/jpeg' })
}

export default function Audit() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('চুক্তি ও ভিসা ফরেনসিক অডিট', 'Contract & Visa Forensic Audit'),
    bi('আরবি/ইংরেজি চুক্তি ও পাসপোর্ট MRZ যাচাই (ELA + OCR + Triple-RAG + Gemini Vision)।', 'Audit Arabic/English Gulf contracts and Passport MRZ with ELA Forensics, OCR, and Triple-RAG.'),
    '/audit',
    { noindex: true },
  )
  const { user } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [secFile, setSecFile] = useState<File | null>(null)
  const [secPreview, setSecPreview] = useState<string | null>(null)
  const [showCompanion, setShowCompanion] = useState(false)
  const [promise, setPromise] = useState('')
  const [state, setState] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const [report, setReport] = useState('')
  const [ragReport, setRagReport] = useState<FullAuditReport | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [forensics, setForensics] = useState<{ score: number; heat: string | null } | null>(null)
  const [ocrText, setOcrText] = useState('')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [engine, setEngine] = useState('')
  const [evidenceHash, setEvidenceHash] = useState('')
  const [engineAttempts, setEngineAttempts] = useState<EngineAttempt[]>([])
  const [agentStep, setAgentStep] = useState<0 | 1 | 2 | 3 | 4>(0)
  const [aiStructured, setAiStructured] = useState<StructuredAnalysis | null>(null)
  const [senderDomain, setSenderDomain] = useState('')
  const [domainAudit, setDomainAudit] = useState<DomainAuditReport | null>(null)
  const [grounding, setGrounding] = useState<GroundingMeta | null>(null)
  const [whisperBusy, setWhisperBusy] = useState(false)
  const [mrzResult, setMrzResult] = useState<PassportMrzResult | null>(null)
  const [listening, setListening] = useState(false)
  const [history, setHistory] = useState<PastAudit[]>([])
  const [copilotBusy, setCopilotBusy] = useState(false)
  const [copilotResult, setCopilotResult] = useState<CopilotActionResult | null>(null)
  const [copilotTab, setCopilotTab] = useState<'wa' | 'bmet' | 'ksa'>('wa')
  const [copiedField, setCopiedField] = useState('')
  const [brokerMsgText, setBrokerMsgText] = useState('')
  const [brokerMsgBusy, setBrokerMsgBusy] = useState(false)
  const [brokerMsgResult, setBrokerMsgResult] = useState<MessageScanResult | null>(null)
  const [diffPromised, setDiffPromised] = useState('2500')
  const [diffWritten, setDiffWritten] = useState('1200')
  const [diffHours, setDiffHours] = useState('12')
  const [certQr, setCertQr] = useState('')
  const [showCertModal, setShowCertModal] = useState(false)
  const [clauseInput, setClauseInput] = useState('')
  const [clauseCountry, setClauseCountry] = useState('Saudi Arabia')
  const [clauseBusy, setClauseBusy] = useState(false)
  const [clauseOut, setClauseOut] = useState<ClauseRewriteResult | null>(null)
  const [maskPii, setMaskPii] = useState(true)
  const [piiMaskedCount, setPiiMaskedCount] = useState(0)
  const [elaMode, setElaMode] = useState<'split' | 'orig' | 'heat'>('split')

  async function openQrAuditCertificate() {
    const hashRef = (evidenceHash || 'SHA256-PREFLIGHT-AUDIT').slice(0, 16).toUpperCase()
    const verifyPayload = `https://probashi-shield.pages.dev/agency?verify=${encodeURIComponent(hashRef)}&risk=${encodeURIComponent(ragReport?.overallRisk ?? 'AUDITED')}`
    const url = await QRCode.toDataURL(verifyPayload, { margin: 1, width: 160 }).catch(() => '')
    setCertQr(url)
    setShowCertModal(true)
  }

  useEffect(() => {
    if (!user) return
    getDocs(query(collection(db, 'audits'), where('ownerId', '==', user.uid), limit(5)))
      .then((snap) => setHistory(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PastAudit))))
      .catch(() => {})
  }, [user, state])

  function playVoiceSummary(text: string) {
    if (speaking) {
      stopReading()
      setSpeaking(false)
      return
    }
    speakText(text, {
      lang: 'bn-BD',
      rate: 0.95,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    })
  }

  async function runOCR(f: File) {
    setOcrBusy(true)
    let worker: { recognize: (x: File) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | null = null
    try {
      const { createWorker } = await import('tesseract.js')
      worker = await Promise.race([
        createWorker(['ara', 'eng']),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('ocr_timeout')), 18_000)),
      ])
      const { data } = await Promise.race([
        worker.recognize(f),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('ocr_timeout')), 18_000)),
      ])
      const txt = data.text.trim()
      setOcrText(txt)
      setMrzResult(parsePassportMrz(txt))
      const foundDomains = extractDomainsFromText(txt)
      if (foundDomains[0]) setSenderDomain((prev) => prev || foundDomains[0])
    } catch {
      setOcrText('')
      setMrzResult(null)
    } finally {
      await worker?.terminate().catch(() => {})
      setOcrBusy(false)
    }
  }

  async function runELA(f: File) {
    try {
      const bmp = await createImageBitmap(f)
      const w = bmp.width, h = bmp.height
      const c1 = document.createElement('canvas'); c1.width = w; c1.height = h
      c1.getContext('2d')!.drawImage(bmp, 0, 0)
      const orig = c1.getContext('2d')!.getImageData(0, 0, w, h).data
      const blob = await new Promise<Blob>((r) => c1.toBlob((b) => r(b!), 'image/jpeg', 0.9))
      const bmp2 = await createImageBitmap(blob)
      const c2 = document.createElement('canvas'); c2.width = w; c2.height = h
      c2.getContext('2d')!.drawImage(bmp2, 0, 0)
      const resaved = c2.getContext('2d')!.getImageData(0, 0, w, h).data
      const heat = document.createElement('canvas'); heat.width = w; heat.height = h
      const hctx = heat.getContext('2d')!
      const out = hctx.createImageData(w, h)
      let hot = 0, total = w * h
      for (let i = 0; i < orig.length; i += 4) {
        const d = Math.abs(orig[i] - resaved[i]) + Math.abs(orig[i + 1] - resaved[i + 1]) + Math.abs(orig[i + 2] - resaved[i + 2])
        const v = Math.min(255, d * 6)
        if (d > 60) hot++
        out.data[i] = v; out.data[i + 1] = 0; out.data[i + 2] = 255 - v; out.data[i + 3] = 255
      }
      hctx.putImageData(out, 0, 0)
      setForensics({ score: +(hot / total * 100).toFixed(1), heat: heat.toDataURL('image/jpeg', 0.7) })
    } catch { setForensics(null) }
  }

  function processFile(f: File) {
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setState('idle')
    setMsg('')
    setForensics(null)
    setOcrText('')
    setRagReport(null)
    setReport('')
    setEngine('')
    setAiStructured(null)
    setDomainAudit(null)
    setGrounding(null)
    setMrzResult(null)
    if (f.type === 'image/jpeg' || f.type === 'image/png') runELA(f)
    if (f.type.startsWith('image/')) runOCR(f)
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) {
      setSecFile(null)
      setSecPreview(null)
      processFile(f)
    }
  }

  function onPickSecondary(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setSecFile(f)
    setSecPreview(URL.createObjectURL(f))
  }

  async function loadSample(kind: 'fraud' | 'clean' | 'passport' | 'dual') {
    if (kind === 'dual') {
      const [contractF, passportF] = await Promise.all([
        renderSampleContractFile('fraud'),
        renderSampleContractFile('passport'),
      ])
      setPromise('ড্রাইভারের কাজ, ২৫০০ রিয়াল (নাম: SHAFIQUL ISLAM, পাসপোর্ট EG0849216)')
      setSecFile(passportF)
      setSecPreview(URL.createObjectURL(passportF))
      processFile(contractF)
      return
    }
    setSecFile(null)
    setSecPreview(null)
    const sampleFile = await renderSampleContractFile(kind)
    setPromise(
      kind === 'passport'
        ? 'পাসপোর্ট MRZ যাচাই: SHAFIQUL ISLAM (EG0849216)'
        : kind === 'fraud'
        ? 'ড্রাইভারের কাজ, বেতন ২৫০০ রিয়াল, ৩ লাখ ৫০ হাজার টাকা ফি (Hasan Dalal)'
        : 'ড্রাইভারের কাজ, বেতন ২৫০০ রিয়াল (Green Bengal Overseas RL-1428)',
    )
    processFile(sampleFile)
  }

  async function submit() {
    if (!user || !file) return
    setState('uploading')
    setAgentStep(1)
    setEvidenceHash('')
    setEngineAttempts([])
    setCopilotResult(null)
    setMsg('')
    try {
      const [{ key, sha256 }, secUpload] = await Promise.all([
        uploadContract(file),
        secFile ? uploadContract(secFile) : Promise.resolve(null),
      ])
      if (sha256) setEvidenceHash(sha256)
      setAgentStep(2)
      const ref = await addDoc(collection(db, 'audits'), {
        ownerId: user.uid,
        imageKey: key,
        secondaryKey: secUpload?.key ?? null,
        imageUrl: fileUrl(key),
        sha256: sha256 ?? null,
        brokerPromise: promise,
        forensicsScore: forensics?.score ?? null,
        status: 'analyzing',
        createdAt: serverTimestamp(),
      })

      const localRag = evaluateAuditWithRAG({
        documentText: `${ocrText} ${file.name}`,
        brokerPromise: promise,
      })
      setRagReport(localRag)
      setAgentStep(3)

      try {
        const masked = maskPii && ocrText ? redactSensitivePii(ocrText) : { sanitized: ocrText, redactedCount: 0 }
        setPiiMaskedCount(masked.redactedCount)
        const { analysis, structured, grounding: grd, domainAudit: domAudit, engine: usedEngine, engineAttempts: attempts } = await analyzeContract(
          key,
          masked.sanitized || undefined,
          promise || undefined,
          secUpload?.key,
          senderDomain.trim() || undefined,
        )
        setReport(analysis)
        setEngine(usedEngine)
        setEngineAttempts(attempts ?? [])
        setAiStructured(structured ?? null)
        setGrounding(grd ?? null)
        setDomainAudit(domAudit ?? null)
        const structuredHint = structured
          ? `${structured.profession ?? ''} ${structured.salary ?? ''} ${structured.currency ?? ''} ${structured.employer ?? ''}`
          : ''
        const combinedRag = evaluateAuditWithRAG({
          documentText: `${ocrText} ${analysis} ${structuredHint}`,
          brokerPromise: promise,
        })
        if (structured?.riskScore && combinedRag.riskScore === 0) {
          combinedRag.riskScore = Math.min(100, Math.max(0, Number(structured.riskScore)))
        }
        setRagReport(combinedRag)
        setAgentStep(4)
        await updateDoc(doc(db, 'audits', ref.id), {
          aiReport: analysis,
          engine: usedEngine,
          ragScore: combinedRag.riskScore,
          ragRisk: combinedRag.overallRisk,
          status: 'done',
          analyzedAt: serverTimestamp(),
        })
        setState('done')
        setMsg('অডিট সম্পন্ন! নিচে AI, ক্লজ রেডলাইনার ও অ্যাকশন কোপাইলট দেখুন।')
        try {
          const w = await getDocs(query(collection(db, 'workers'), where('ownerId', '==', user.uid), limit(1)))
          if (!w.empty) await updateDoc(doc(db, 'workers', w.docs[0].id), { lastCheckIn: serverTimestamp(), status: 'safe', updatedAt: serverTimestamp() })
        } catch { /* non-blocking */ }
      } catch {
        setReport(localRag.factBasedReportMarkdown)
        setEngine('local-rag')
        setAgentStep(4)
        await updateDoc(doc(db, 'audits', ref.id), {
          aiReport: localRag.factBasedReportMarkdown,
          ragScore: localRag.riskScore,
          ragRisk: localRag.overallRisk,
          status: 'done',
          note: 'Evaluated via ProbashiShield Contextual RAG',
        })
        setState('done')
        setMsg('অডিট সম্পন্ন (ট্রিপল-RAG ইঞ্জিন দ্বারা বিশ্লেষণকৃত)। নিচে রিপোর্ট ও অ্যাকশন কোপাইলট দেখুন।')
      }
    } catch (err) {
      console.error('[Audit] upload/analyze error:', err)
      setState('error')
      setAgentStep(0)
      const m = String((err as Error)?.message ?? err)
      setMsg(`আপলোড ব্যর্থ: ${m.slice(0, 150)}`)
    }
  }

  async function triggerCopilot(action: 'negotiate' | 'complaint_bmet' | 'complaint_ksa' | 'contract_redline') {
    if (!ragReport || copilotBusy) return
    setCopilotBusy(true)
    try {
      const agencyOrKafil = [ragReport.agencyVerification?.name, ragReport.kafilVerification?.nameEn].filter(Boolean).join(' / ')
      const contractTerms = `Profession: ${ragReport.extractedProfession}, Salary: SAR ${ragReport.extractedSalarySAR}, Risk Score: ${ragReport.riskScore}/100`
      const context = [
        report || ragReport.factBasedReportMarkdown,
        ...ragReport.findings.map((f) => `${f.titleBn} (${f.citation})`),
      ].join('\n').slice(0, 2200)
      const res = await runLegalCopilot({
        action,
        context,
        agencyOrKafil: agencyOrKafil || aiStructured?.employer || undefined,
        promisedTerms: promise || undefined,
        contractTerms,
      })
      setCopilotResult(res)
      setCopilotTab(action === 'complaint_bmet' ? 'bmet' : action === 'complaint_ksa' ? 'ksa' : 'wa')
    } finally {
      setCopilotBusy(false)
    }
  }

  function copySnippet(key: string, text: string) {
    navigator.clipboard?.writeText(text)
    setCopiedField(key)
    setTimeout(() => setCopiedField(''), 1800)
  }

  function shareAuditWhatsApp() {
    if (!ragReport) return
    const text = [
      `ProbashiShield AI Audit Report`,
      `Risk Score: ${ragReport.riskScore}/100 (${ragReport.overallRisk})`,
      `Profession: ${ragReport.extractedProfession}`,
      `Salary: SAR ${ragReport.extractedSalarySAR}${ragReport.discrepancies.salaryMismatch ? ` (-${ragReport.discrepancies.salaryDeficitPct}% deficit)` : ''}`,
      aiStructured?.crossDocMismatch ? `Cross-Doc Alert: ${aiStructured.mismatchReason}` : '',
      ragReport.banglaVoiceSummary,
      `Verify yours free: https://probashi-shield.pages.dev/audit`,
    ].filter(Boolean).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  const currentStep = state === 'done' ? 3 : file ? 2 : 1
  const riskScore = ragReport?.riskScore ?? 0
  const gaugeColor = riskScore >= 70 ? '#DC2626' : riskScore >= 35 ? '#D97706' : '#059669'
  const hasOutput = Boolean(ocrBusy || ocrText || mrzResult || forensics || ragReport || report)

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
              AI FORENSIC LAB · ELA + OCR + TRIPLE-RAG
            </span>
            <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
              {bi('চুক্তি ও ভিসা অডিট', 'Contract & Visa Audit')}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink/70">
              {bi(
                'আরবি বা ইংরেজি চুক্তির ছবি দিন - AI ও গালফ শ্রম আইন দিয়ে ৩ সেকেন্ডে আসল সত্য যাচাই করুন।',
                'Upload an Arabic/English contract or visa - verify real profession, salary, and legal traps in seconds.',
              )}
            </p>
          </div>
          {ragReport && (
            <div className="no-print flex flex-wrap gap-2">
              <button
                onClick={shareAuditWhatsApp}
                className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-90"
              >
                {bi('WhatsApp-এ পাঠান', 'Share on WhatsApp')}
              </button>
              <button
                onClick={() => window.print()}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink shadow-xs transition hover:border-brand/40 hover:text-brand"
              >
                {bi('প্রিন্ট / PDF', 'Print / PDF')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([
                    JSON.stringify(
                      {
                        platform: 'ProbashiShield AI v2.0 (Open-Source MIT)',
                        exportedAt: new Date().toISOString(),
                        evidenceSha256: evidenceHash || null,
                        engine,
                        domainAudit,
                        structured: aiStructured,
                        ragReport,
                        notice: 'Automated audit dossier for informational & evidence preservation support.',
                      },
                      null,
                      2,
                    ),
                  ], { type: 'application/json' })
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(blob)
                  a.download = `probashishield-audit-${Date.now()}.json`
                  a.click()
                }}
                className="rounded-xl border border-brand/25 bg-brand/5 px-4 py-2 font-latin text-xs font-bold text-brand transition hover:bg-brand/10"
              >
                JSON Dossier
              </button>
            </div>
          )}
        </div>

        {/* 3-Step Accessible Progress Stepper */}
        <div className="no-print mt-6">
          <Stepper
            activeStep={currentStep}
            steps={[
              { n: 1, title: bi('১. ছবি দিন', '1. Add Photo') },
              { n: 2, title: bi('২. লেখা যাচাই', '2. Read Paper') },
              { n: 3, title: bi('৩. সহজ বাংলা রিপোর্ট', '3. Simple Report') },
            ]}
          />
        </div>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-line bg-white p-8 text-center shadow-xs">
            <p className="text-base font-bold text-ink">
              {bi('কন্ট্রাক্ট ও ভিসা অডিট চালাতে লগইন করুন', 'Sign in to run contract & visa audits')}
            </p>
            <p className="mt-1.5 text-xs text-ink/60">
              {bi('বিনামূল্যে ইমেইল বা গুগল দিয়ে প্রবেশ করে সঙ্গে সঙ্গে ডেমো বা আসল ডকুমেন্ট স্ক্যান করুন।', 'Sign in for free with Email or Google to scan real or sample documents.')}
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-brand-dark"
            >
              {bi('লগইন / অ্যাকাউন্ট খুলুন →', 'Sign In / Create Account →')}
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* LEFT COLUMN: Inputs & Controls */}
            <div className="no-print space-y-4 lg:col-span-5">
              {/* Neutral Sample Preset Pills */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink/75">
                    {bi('দ্রুত পরীক্ষা - নমুনা ডকুমেন্ট:', 'Quick test - sample documents:')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { kind: 'fraud' as const, dot: 'bg-danger', label: bi('ভুয়া চুক্তি', 'Fraud Contract') },
                    { kind: 'clean' as const, dot: 'bg-safe', label: bi('বৈধ চুক্তি', 'Clean Contract') },
                    { kind: 'passport' as const, dot: 'bg-brand', label: bi('পাসপোর্ট MRZ', 'Passport MRZ') },
                    { kind: 'dual' as const, dot: 'bg-warn', label: bi('ডুয়াল-ডক অমিল', 'Dual-Doc Mismatch') },
                  ].map((preset) => (
                    <button
                      key={preset.kind}
                      type="button"
                      onClick={() => loadSample(preset.kind)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand"
                    >
                      <span className={`h-2 w-2 rounded-full ${preset.dot}`} />
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Upload Dropzone */}
              <div className="rounded-2xl border-2 border-dashed border-line bg-white p-6 text-center transition hover:border-brand/40">
                {preview ? (
                  <div className="space-y-2">
                    <img src={preview} alt="contract" className="mx-auto max-h-56 rounded-xl border border-line object-contain shadow-xs" />
                    <p className="font-latin text-xs text-ink/55">{file?.name}</p>
                  </div>
                ) : (
                  <div className="py-3">
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                    </div>
                    <p className="text-sm font-bold text-ink">{bi('কন্ট্রাক্ট বা ভিসার ছবি আপলোড করুন', 'Upload contract or visa photo')}</p>
                    <p className="mt-1 text-xs text-ink/55">{bi('JPG, PNG বা PDF (সর্বোচ্চ ১০ MB)', 'JPG, PNG, or PDF (max 10 MB)')}</p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={onPick}
                  className="mt-4 block w-full text-xs text-ink/60 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3.5 file:py-2 file:font-bold file:text-brand hover:file:bg-brand/15"
                />
              </div>

              {/* Collapsible Companion Document */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCompanion((v) => !v)}
                    className="flex flex-1 items-center justify-between gap-2 text-left"
                  >
                    <div>
                      <span className="font-latin text-[10px] font-bold tracking-wider text-brand">DUAL-DOCUMENT CHECK (OPTIONAL)</span>
                      <div className="text-xs font-bold text-ink">
                        {bi('দ্বিতীয় ডকুমেন্ট মিলিয়ে দেখুন (পাসপোর্ট / ভিসা / চ্যাট)', 'Cross-check companion document (Passport / Visa)')}
                      </div>
                    </div>
                    <span className="rounded-md bg-[var(--color-surface-2)] px-2 py-1 font-latin text-[11px] font-bold text-ink/70">
                      {showCompanion || secFile ? '−' : '+'}
                    </span>
                  </button>
                  {secFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setSecFile(null)
                        setSecPreview(null)
                      }}
                      className="text-xs font-bold text-danger hover:underline"
                    >
                      {bi('সরান', 'Clear')}
                    </button>
                  )}
                </div>
                {(showCompanion || secFile) && (
                  <div className="mt-3 border-t border-line pt-3">
                    {secPreview && <img src={secPreview} alt="secondary doc" className="mb-2.5 max-h-36 rounded-lg border border-line object-contain" />}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={onPickSecondary}
                      className="block w-full text-xs text-ink/60 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--color-surface-2)] file:px-3.5 file:py-2 file:font-bold file:text-ink hover:file:bg-brand/10"
                    />
                  </div>
                )}
              </div>

              {/* Broker Promise + Voice Input */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-ink">{bi('দালাল যা বলেছিল (ঐচ্ছিক)', 'What the broker promised (Optional)')}</label>
                  <div className="flex items-center gap-1.5">
                    {supportsVoiceInput() && (
                      <button
                        type="button"
                        onClick={() => {
                          if (listening) return
                          setListening(true)
                          startBanglaVoiceInput(
                            (txt) => setPromise((p) => (p ? `${p} ${txt}` : txt)),
                            () => setListening(false),
                          )
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          listening ? 'bg-danger text-white animate-pulse' : 'bg-[var(--color-surface-2)] text-brand hover:bg-brand/10'
                        }`}
                      >
                        {listening ? bi('শুনছি…', 'Listening…') : bi('মুখে বলুন', 'Voice Input')}
                      </button>
                    )}
                    {supportsEdgeAudioRecording() && (
                      <button
                        type="button"
                        disabled={whisperBusy}
                        onClick={async () => {
                          setWhisperBusy(true)
                          try {
                            const clip = await recordAudioClip(6000)
                            const { text } = await transcribeAudioEdge(clip)
                            if (text) setPromise((p) => (p ? `${p} ${text}` : text))
                          } catch {
                            setMsg(bi('Whisper ভয়েস রেকর্ড ব্যর্থ', 'Whisper voice capture failed'))
                          } finally {
                            setWhisperBusy(false)
                          }
                        }}
                        className={`rounded-lg px-2.5 py-1 font-latin text-[11px] font-bold transition ${
                          whisperBusy ? 'bg-danger text-white animate-pulse' : 'bg-safe/10 text-safe hover:bg-safe/20'
                        }`}
                      >
                        {whisperBusy ? bi('শুনছি (৬ সেকেন্ড)...', 'Listening 6s...') : bi('ভয়েস রেকর্ড', 'Record Voice')}
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  value={promise}
                  onChange={(e) => setPromise(e.target.value)}
                  rows={2}
                  placeholder={bi('যেমন: ড্রাইভারের কাজ, বেতন ২৫০০ রিয়াল, ৩.৫ লাখ টাকা', 'e.g., Driver job, 2500 SAR salary, 3.5 lakh BDT fee')}
                  className="w-full rounded-xl border border-line bg-[var(--color-surface-2)]/50 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:bg-white"
                />
                <p className="mt-1.5 text-[11px] text-ink/55">
                  {bi('টাইপ না করতে পারলে মুখে বলুন - AI প্রতিশ্রুতি ও আসল চুক্তির অমিল ধরবে।', 'Or speak in Bangla - AI compares spoken promises against written contract terms.')}
                </p>
              </div>

              {/* Collapsible Optional Domain & Privacy Settings */}
              <details className="rounded-2xl border border-line bg-white p-4">
                <summary className="cursor-pointer text-xs font-bold text-ink/80">
                  {bi('অতিরিক্ত অপশন ও গোপনীয়তা (ঐচ্ছিক)', 'Extra Options & Privacy (Optional)')}
                </summary>
                <div className="mt-3 space-y-3 border-t border-line pt-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-ink">
                      {bi('কোম্পানি বা এজেন্সির ওয়েবসাইট / ইমেইল (যদি থাকে)', 'Company Website or Email (If Any)')}
                    </label>
                    <input
                      value={senderDomain}
                      onChange={(e) => setSenderDomain(e.target.value)}
                      placeholder="e.g. aramco.com or hr@visa-agency.xyz"
                      className="w-full rounded-xl border border-line bg-[var(--color-surface-2)]/50 px-3.5 py-2 font-latin text-xs outline-none transition focus:border-brand focus:bg-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 rounded-xl border border-safe/25 bg-safe/5 px-3 py-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={maskPii}
                      onChange={(e) => setMaskPii(e.target.checked)}
                      className="h-4 w-4 accent-[#0E8F5B]"
                    />
                    <span>
                      {bi('যাচাইয়ের সময় পাসপোর্ট ও ফোন নম্বর গোপন রাখুন', 'Hide passport & phone numbers automatically')}
                    </span>
                  </label>
                  {piiMaskedCount > 0 && (
                    <div className="text-[11px] font-bold text-safe">
                      {bi(`${piiMaskedCount}টি ব্যক্তিগত নম্বর গোপন রাখা হয়েছে`, `${piiMaskedCount} personal number(s) hidden safely`)}
                    </div>
                  )}
                </div>
              </details>

              <button
                onClick={submit}
                disabled={!file || state === 'uploading'}
                className="w-full rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-dark disabled:opacity-50"
              >
                {state === 'uploading' ? bi('কাগজটি যাচাই করা হচ্ছে...', 'Checking your document...') : bi('ফ্রি যাচাই করুন', 'Check document free')}
              </button>

              {msg && (
                <div className={`rounded-xl p-3.5 text-center text-xs font-bold ${state === 'done' ? 'bg-safe/10 text-safe' : 'bg-danger/10 text-danger'}`}>
                  {msg}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Live Forensics, MRZ, Legal Verdict & History */}
            <div className="space-y-5 lg:col-span-7">
              {!hasOutput && (
                <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
                  <span className="text-xs font-bold text-brand">{bi('সহজ রিপোর্ট প্যানেল', 'Simple Report Panel')}</span>
                  <h2 className="mt-1 text-lg font-bold text-ink">
                    {bi('ছবি দিলে এখানে সহজ বাংলায় রিপোর্ট দেখাবে', 'Upload a photo to see your report in plain language')}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink/65">
                    {bi(
                      'বাম পাশ থেকে যেকোনো একটি নমুনা ডকুমেন্ট চাপুন অথবা নিজের কন্ট্রাক্ট, ভিসা বা পাসপোর্ট ছবি আপলোড করুন।',
                      'Pick a quick sample preset on the left or upload your own contract, visa, or passport image to start.',
                    )}
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    {[
                      { t: bi('ELA ফরেনসিক', 'ELA Forensics'), d: bi('ডিজিটাল টেম্পারিং ও হোয়াইটনার এডিট ধরে', 'Detects tampered text & altered salary fields') },
                      { t: bi('AR + EN OCR + MRZ', 'AR + EN OCR + MRZ'), d: bi('আরবি কোড ও পাসপোর্ট চেক-ডিজিট যাচাই', 'Reads Arabic profession codes & passport MRZ') },
                      { t: bi('গালফ শ্রম আইন', 'Gulf Labor Law'), d: bi('সৌদি, UAE ও কাতার ধারা অনুযায়ী ঝুঁকি স্কোর', 'Cites KSA, UAE & Qatar legal protections') },
                    ].map((item) => (
                      <div key={item.t} className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5">
                        <div className="text-xs font-bold text-ink">{item.t}</div>
                        <p className="mt-1 text-[11px] leading-relaxed text-ink/65">{item.d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {ocrBusy && (
                <div className="rounded-2xl border border-brand/20 bg-brand/5 p-4 text-center text-sm font-semibold text-brand">
                  {bi('ব্রাউজারে OCR স্ক্যান চলছে (عربي + English)…', 'Running browser OCR scan (عربي + English)…')}
                </div>
              )}

              {/* Live 4-Agent Forensic Execution Trace */}
              {(state === 'uploading' || agentStep > 0) && (
                <div className="no-print rounded-2xl border border-brand/20 bg-white p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-latin text-[11px] font-bold tracking-wider text-brand">
                      MULTI-AGENT FORENSIC PIPELINE
                    </span>
                    {engineAttempts.filter((a) => a.ok).map((a) => (
                      <span key={a.engine} className="rounded-full bg-safe/10 px-2.5 py-0.5 font-latin text-[10px] font-bold text-safe">
                        {ENGINE_LABEL[a.engine] ?? a.engine} · {a.ms ?? 0}ms
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { s: 1, t: bi('R2 + ELA ভিশন', 'R2 + ELA Vision') },
                      { s: 2, t: bi('গ্রাফ RAG যাচাই', 'Graph RAG Check') },
                      { s: 3, t: bi('শ্রম আইন অডিট', 'AI Legal Auditor') },
                      { s: 4, t: bi('রেডলাইন ও অ্যাকশন', 'Redline & Action') },
                    ].map((ag) => {
                      const active = state === 'uploading' && agentStep === ag.s
                      const done = agentStep > ag.s || state === 'done'
                      return (
                        <div
                          key={ag.s}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                            done
                              ? 'border-safe/30 bg-safe/8 text-safe'
                              : active
                                ? 'border-brand/40 bg-brand/8 text-brand animate-pulse'
                                : 'border-line bg-[var(--color-surface-2)] text-ink/50'
                          }`}
                        >
                          <span>{done ? 'OK' : active ? '...' : `${ag.s}.`}</span>
                          <span className="truncate">{ag.t}</span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-3">
                    <BackendTraceHud
                      activeEngine={engine}
                      attempts={engineAttempts}
                      ocrChars={ocrText.length}
                      maskedPiiCount={piiMaskedCount}
                      citedLaws={grounding?.citedStatutes?.length ?? ragReport?.findings?.length ?? 0}
                      sha256={evidenceHash}
                      running={state === 'uploading'}
                    />
                  </div>
                </div>
              )}

              {mrzResult && (
                <div className="rounded-2xl border border-brand/25 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-latin text-[11px] font-bold text-brand">ICAO DOC 9303 PASSPORT MRZ VERIFIED</span>
                      <h3 className="text-base font-bold text-ink">{bi('পাসপোর্ট MRZ ডিকোডার', 'Passport MRZ Decoder')}</h3>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${mrzResult.checkDigitsValid && mrzResult.sixMonthRuleOk ? 'bg-safe/10 text-safe' : 'bg-danger/10 text-danger'}`}>
                      {mrzResult.checkDigitsValid ? bi('চেক ডিজিট বৈধ', 'Check Digits Valid') : bi('চেক ডিজিট অমিল', 'Check Digit Mismatch')} · {mrzResult.sixMonthRuleOk ? bi('৬+ মাস মেয়াদ আছে', '6+ Mo Valid') : bi('মেয়াদ ৬ মাসের কম!', '< 6 Mo Validity!')}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">{bi('নাম', 'Name')}</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.fullName}</div></div>
                    <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">{bi('পাসপোর্ট নং', 'Passport No.')}</div><div className="mt-0.5 font-latin font-bold text-brand">{mrzResult.passportNumber}</div></div>
                    <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">{bi('জন্মতারিখ', 'Birth Date')}</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.birthDate}</div></div>
                    <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">{bi('মেয়াদ শেষ', 'Expiry Date')}</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.expiryDate}</div></div>
                  </div>
                </div>
              )}

              {forensics && (
                <div className="rounded-2xl border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-ink">{bi('ছবি ফরেনসিকস (Error Level Analysis)', 'Image Forensics (Error Level Analysis)')}</h3>
                      <p className="text-xs text-ink/55">{bi('হোয়াইটনার, এডিট বা নম্বর বসানো অংশ হিটম্যাপে উজ্জ্বল দেখায়।', 'Edited regions and overlaid text appear brighter on the heatmap.')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {forensics.heat && (
                        <div className="inline-flex rounded-lg border border-line bg-[var(--color-surface-2)] p-0.5 text-[11px] font-bold">
                          {(['split', 'orig', 'heat'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setElaMode(m)}
                              className={`rounded-md px-2 py-1 transition ${elaMode === m ? 'bg-white text-brand shadow-xs' : 'text-ink/60 hover:text-ink'}`}
                            >
                              {m === 'split' ? bi('স্প্লিট', 'Split') : m === 'orig' ? bi('আসল', 'Original') : bi('হিটম্যাপ', 'Heatmap')}
                            </button>
                          ))}
                        </div>
                      )}
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${forensics.score > 15 ? 'bg-danger/10 text-danger' : forensics.score > 5 ? 'bg-warn/10 text-warn' : 'bg-safe/10 text-safe'}`}>
                        {forensics.score > 15 ? bi('সন্দেহজনক', 'Suspicious') : forensics.score > 5 ? bi('মাঝারি', 'Moderate') : bi('পরিষ্কার', 'Clean')} · {forensics.score}%
                      </span>
                    </div>
                  </div>
                  {forensics.heat && (
                    <div className={`mt-4 grid gap-3 ${elaMode === 'split' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                      {preview && elaMode !== 'heat' && (
                        <img src={preview} alt="Original" className={`${elaMode === 'orig' ? 'max-h-80' : 'max-h-48'} w-full rounded-xl border border-line bg-[var(--color-surface-2)] object-contain`} />
                      )}
                      {elaMode !== 'orig' && (
                        <img src={forensics.heat} alt="ELA heatmap" className={`${elaMode === 'heat' ? 'max-h-80' : 'max-h-48'} w-full rounded-xl border border-line bg-black object-contain`} />
                      )}
                    </div>
                  )}
                </div>
              )}

              {ocrText && (
                <details className="no-print rounded-2xl border border-line bg-white p-4">
                  <summary className="cursor-pointer text-sm font-bold text-ink">{bi('OCR এক্সট্র্যাক্টেড টেক্সট (কাঁচা)', 'OCR Extracted Raw Text')}</summary>
                  <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--color-surface-2)] p-3 font-latin text-xs text-ink/80" dir="auto">{ocrText}</pre>
                </details>
              )}

              {ragReport && (
                <div className="space-y-5">
                  <VerdictBanner
                    score={riskScore}
                    headline={
                      riskScore >= 65
                        ? bi('সতর্ক হোন! এই চুক্তিতে গুরুতর ঝুঁকি বা অমিল রয়েছে', 'High Risk! Serious Violations or Traps Detected')
                        : riskScore >= 30
                          ? bi('সাবধান! কিছু শর্ত যাচাই করা প্রয়োজন', 'Caution! Some Terms Need Verification')
                          : bi('চুক্তিটি প্রাথমিক যাচাইয়ে নিরাপদ মনে হচ্ছে', 'Contract Appears Compliant & Low Risk')
                    }
                    reason={ragReport.banglaVoiceSummary}
                  />
                  <div className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-xs">
                  {/* Risk Header with Gauge */}
                  <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
                    ragReport.overallRisk === 'CRITICAL' || ragReport.overallRisk === 'HIGH'
                      ? 'border-danger/30 bg-danger/5'
                      : 'border-safe/30 bg-safe/5'
                  }`}>
                    <div className="flex items-center gap-4">
                      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                        <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="6" className="text-ink/10" />
                        <circle
                          cx="32" cy="32" r="26" fill="none" stroke={gaugeColor} strokeWidth="6"
                          strokeDasharray={`${(riskScore / 100) * 163.36} 163.36`} strokeLinecap="round"
                        />
                      </svg>
                      <div>
                        <span className="font-latin text-xs font-bold uppercase tracking-wider text-ink/60">TRIPLE-RAG RISK SCORE</span>
                        <div className="flex items-baseline gap-2">
                          <span className="font-latin text-3xl font-extrabold" style={{ color: gaugeColor }}>{riskScore}</span>
                          <span className="font-latin text-sm font-bold text-ink/70">/ 100 ({ragReport.overallRisk} RISK)</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => playVoiceSummary(ragReport.banglaVoiceSummary)}
                        className="no-print flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark"
                      >
                        <span>{speaking ? bi('ভয়েস বন্ধ করুন', 'Stop Voice') : bi('বাংলায় শুনুন', 'Listen in Bangla')}</span>
                      </button>
                      <button
                        onClick={shareAuditWhatsApp}
                        className="no-print flex items-center gap-2 rounded-xl bg-safe px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
                      >
                        <span>{bi('WhatsApp', 'WhatsApp')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Discrepancy Grid */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className={`rounded-xl border p-4 ${ragReport.discrepancies.professionMismatch ? 'border-danger/30 bg-danger/5' : 'border-line bg-[var(--color-surface-2)]'}`}>
                      <span className="text-xs font-bold uppercase text-ink/60">{bi('আসল পেশা vs প্রতিশ্রুতি', 'Real Profession vs Promise')}</span>
                      <div className="mt-1 font-bold text-ink">{ragReport.extractedProfession}</div>
                      {ragReport.discrepancies.professionMismatch && (
                        <span className="mt-1 inline-block text-xs font-semibold text-danger">
                          {bi('প্রতিশ্রুতি ছিল:', 'Promised:')} {ragReport.discrepancies.promisedProfession ?? 'Driver'}
                        </span>
                      )}
                    </div>

                    <div className={`rounded-xl border p-4 ${ragReport.discrepancies.salaryMismatch ? 'border-danger/30 bg-danger/5' : 'border-line bg-[var(--color-surface-2)]'}`}>
                      <span className="text-xs font-bold uppercase text-ink/60">{bi('মাসিক বেতন (WPS)', 'Monthly Salary (WPS)')}</span>
                      <div className="mt-1 font-latin font-bold text-ink">
                        SAR {ragReport.extractedSalarySAR}
                        {ragReport.discrepancies.salaryMismatch && (
                          <span className="ml-2 text-xs font-semibold text-danger">
                            (-{ragReport.discrepancies.salaryDeficitPct}% {bi('কম', 'less')})
                          </span>
                        )}
                      </div>
                      {ragReport.discrepancies.salaryMismatch && (
                        <span className="mt-1 inline-block text-xs font-semibold text-danger">
                          {bi('প্রতিশ্রুত বেতন:', 'Promised:')} SAR {ragReport.discrepancies.promisedSalary}
                        </span>
                      )}
                    </div>

                    {ragReport.kafilVerification && (
                      <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                        <span className="text-xs font-bold uppercase text-ink/60">{bi('কফিল / নিয়োগকর্তা (Graph RAG)', 'Employer / Kafil (Graph RAG)')}</span>
                        <div className="mt-1 text-sm font-bold text-ink">{ragReport.kafilVerification.nameEn}</div>
                        <span className={`text-xs font-semibold ${ragReport.kafilVerification.trustScore < 50 ? 'text-danger' : 'text-safe'}`}>
                          {bi('ট্রাস্ট স্কোর:', 'Trust Score:')} {ragReport.kafilVerification.trustScore}/100 ({ragReport.kafilVerification.wageWithholdingRisk} Risk)
                        </span>
                      </div>
                    )}

                    {ragReport.agencyVerification && (
                      <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                        <span className="text-xs font-bold uppercase text-ink/60">{bi('এজেন্সি স্ট্যাটাস (BMET)', 'Agency Status (BMET)')}</span>
                        <div className="mt-1 text-sm font-bold text-ink">{ragReport.agencyVerification.name}</div>
                        <span className={`text-xs font-semibold ${ragReport.agencyVerification.status === 'VERIFIED_ACTIVE' ? 'text-safe' : 'text-danger'}`}>
                          {ragReport.agencyVerification.status === 'VERIFIED_ACTIVE' ? bi('BMET লাইসেন্সধারী অনুমোদিত', 'BMET Licensed Active') : bi('অননুমোদিত দালাল', 'Unlicensed Broker')}
                        </span>
                      </div>
                    )}
                  </div>

                  {ragReport.findings.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-sm font-bold text-ink">{bi('শনাক্তকৃত আইনি ঝুঁকি ও শর্তসমূহ:', 'Detected Legal Risks & Clauses:')}</h4>
                      <div className="space-y-2">
                        {ragReport.findings.map((f, i) => (
                          <div key={i} className="rounded-xl border border-danger/20 bg-danger/5 p-3.5 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-danger">
                              <span>{f.titleBn}</span>
                              <span className="rounded-md bg-danger/10 px-2 py-0.5 font-latin text-xs">{f.citation}</span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink/80">{f.descriptionBn}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                </div>
              )}

              {report && (
                <div className="rounded-2xl border border-brand/25 bg-white p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-brand">{bi('AI অডিট পূর্ণাঙ্গ রিপোর্ট', 'Full AI Audit Verdict')}</h3>
                    <div className="flex flex-wrap gap-2">
                      {aiStructured?.crossDocMismatch && (
                        <span className="rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-bold text-danger">
                          {bi('ডুয়াল-ডকুমেন্ট অমিল:', 'Dual-Doc Mismatch:')} {aiStructured.mismatchReason || bi('নাম/পেশা/বেতন অমিল', 'Name/Role/Salary')}
                        </span>
                      )}
                      {aiStructured?.employer && (
                        <span className="rounded-full border border-brand/20 bg-brand/5 px-3 py-1 font-latin text-xs font-semibold text-brand">
                          AI: {aiStructured.profession || '-'} · {aiStructured.salary || 0} {aiStructured.currency || 'SAR'}
                        </span>
                      )}
                      {engine && (
                        <span className="rounded-full border border-line bg-[var(--color-surface-2)] px-3 py-1 font-latin text-xs font-semibold text-ink/70">
                          {ENGINE_LABEL[engine] ?? engine}
                        </span>
                      )}
                      {grounding && (
                        <span
                          title={grounding.citedStatutes.join(', ')}
                          className="rounded-full border border-brand/25 bg-brand/8 px-3 py-1 font-latin text-[11px] font-bold text-brand"
                        >
                          Grounding {grounding.groundingScore}% ({grounding.citedStatutes.length} laws)
                        </span>
                      )}
                      {evidenceHash && (
                        <span
                          title={`SHA-256 Chain of Custody: ${evidenceHash}`}
                          className="rounded-full border border-safe/30 bg-safe/10 px-3 py-1 font-latin text-[11px] font-bold text-safe"
                        >
                          SHA-256: {evidenceHash.slice(0, 12)}…
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">{report}</div>
                  {domainAudit && (
                    <div className={`mt-4 rounded-xl border p-4 text-xs ${
                      domainAudit.riskLevel === 'HIGH'
                        ? 'border-danger/30 bg-danger/5'
                        : domainAudit.riskLevel === 'WARN'
                          ? 'border-warn/30 bg-warn/5'
                          : 'border-safe/30 bg-safe/5'
                    }`}>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-latin">
                        <span className="font-extrabold text-ink">
                          Domain Spoof Check: {domainAudit.domain}
                        </span>
                        <span className="font-bold">
                          Risk: {domainAudit.riskLevel} · Age: {domainAudit.domainAgeDays ?? '?'}d · MX {domainAudit.hasMx ? 'Yes' : 'No'} · SPF {domainAudit.hasSpf ? 'Yes' : 'No'}
                        </span>
                      </div>
                      {domainAudit.flagsBn.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-danger">
                          {(bi('bn', 'en') === 'bn' ? domainAudit.flagsBn : domainAudit.flagsEn).map((fl) => (
                            <li key={fl}>• {fl}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  <div className="mt-4 rounded-xl border border-line bg-[var(--color-surface-2)]/70 p-3 text-[11px] text-ink/65">
                     <strong>{bi('এথিক্যাল AI ও স্বচ্ছতা:', 'Ethical AI & Accountability:')}</strong>{' '}
                    {bi(
                      'প্রতিটি ঝুঁকি স্কোর নির্দিষ্ট শ্রম আইন ও নথি প্রমাণের ভিত্তিতে ব্যাখ্যা করা হয়েছে। এটি তথ্যমূলক সহায়তা - চূড়ান্ত আইনি পদক্ষেপের জন্য BMET (১৬১৩৫) বা অনুমোদিত আইনজীবীর পরামর্শ নিন।',
                      'Every risk indicator cites explicit labor statutes or live OSINT/ELA evidence. This tool assists worker verification and is not formal legal counsel.',
                    )}
                  </div>
                </div>
              )}

              {/* AI Clause Redliner (Side-by-Side Clause vs Legal Remedy) */}
              {((aiStructured?.redlines && aiStructured.redlines.length > 0) || (ragReport && ragReport.findings.length > 0)) && (
                <div className="rounded-2xl border border-line bg-white p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-latin text-[11px] font-bold tracking-wider text-brand">AI CLAUSE REDLINER</span>
                      <h3 className="text-base font-bold text-ink">{bi('চুক্তির ঝুঁকিপূর্ণ ধারা vs নিরাপদ আইনি সংশোধন', 'Risky Contract Clauses vs Safe Legal Counter-Terms')}</h3>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {(aiStructured?.redlines && aiStructured.redlines.length > 0
                      ? aiStructured.redlines
                      : ragReport!.findings.slice(0, 4).map((f) => ({
                          clause: f.titleBn,
                          article: f.citation,
                          issueBn: f.descriptionBn,
                          safeCounterBn: bi('চুক্তি সই বা পেমেন্টের আগে লিখিতভাবে পেশা, নির্দিষ্ট WPS বেতন ও পাসপোর্ট নিজ হেফাজতে রাখার ধারা যুক্ত করুন।', 'Require written correction of profession, guaranteed WPS salary, and worker passport retention before signing.'),
                          severity: f.severity,
                        }))
                    ).map((r, idx) => (
                      <div key={idx} className="grid gap-3 rounded-xl border border-line bg-[var(--color-surface-2)] p-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-danger/20 bg-danger/5 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-latin text-[10px] font-bold uppercase text-danger">{r.severity || 'HIGH'} · TRAP DETECTED</span>
                            <span className="font-latin text-[10px] font-bold text-danger/80">{r.article}</span>
                          </div>
                          <div className="mt-1 text-xs font-bold text-ink">{r.clause}</div>
                          <p className="mt-1 text-[11px] leading-relaxed text-ink/75">{r.issueBn}</p>
                        </div>
                        <div className="rounded-lg border border-safe/25 bg-safe/5 p-3">
                          <span className="font-latin text-[10px] font-bold uppercase text-safe">SAFE COUNTER-TERM / REMEDY</span>
                          <p className="mt-1 text-xs font-medium leading-relaxed text-ink">{r.safeCounterBn}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Autonomous Legal Action & Negotiation Copilot */}
              {ragReport && (
                <div className="no-print rounded-2xl border border-brand/25 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-latin text-[11px] font-bold tracking-wider text-brand">AUTONOMOUS ACTION COPILOT</span>
                      <h3 className="text-base font-bold text-ink">{bi('অডিট অনুযায়ী তাৎক্ষণিক আইনি জবাব ও অভিযোগ খসড়া তৈরি করুন', 'Generate Instant Negotiation Reply & Official Petitions')}</h3>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      { action: 'negotiate' as const, label: bi('দালালকে WhatsApp জবাব', 'Broker WhatsApp Reply') },
                      { action: 'complaint_bmet' as const, label: bi('BMET অভিযোগপত্র', 'BMET Petition') },
                      { action: 'complaint_ksa' as const, label: bi('সৌদি শ্রম আদালত (AR/EN)', 'KSA Labor Notice (AR/EN)') },
                    ].map((btn) => (
                      <button
                        key={btn.action}
                        type="button"
                        disabled={copilotBusy}
                        onClick={() => void triggerCopilot(btn.action)}
                        className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 text-xs font-bold text-ink transition hover:border-brand hover:bg-brand hover:text-white disabled:opacity-50"
                      >
                        {copilotBusy ? bi('তৈরি হচ্ছে…', 'Generating…') : btn.label}
                      </button>
                    ))}
                  </div>

                  {copilotResult && (
                    <div className="mt-4 space-y-3 rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-brand">{copilotResult.titleBn}</span>
                        <span className="font-latin rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-ink/60">
                          {copilotResult.engine}
                        </span>
                      </div>

                      <div className="flex gap-1.5">
                        {[
                          { id: 'wa' as const, label: bi('WhatsApp জবাব', 'WhatsApp') },
                          { id: 'bmet' as const, label: bi('BMET অভিযোগ', 'BMET Petition') },
                          { id: 'ksa' as const, label: bi('Arabic / EN নোটিশ', 'Arabic / EN') },
                        ].map((tItem) => (
                          <button
                            key={tItem.id}
                            type="button"
                            onClick={() => setCopilotTab(tItem.id)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                              copilotTab === tItem.id ? 'bg-brand text-white' : 'bg-white text-ink/75'
                            }`}
                          >
                            {tItem.label}
                          </button>
                        ))}
                      </div>

                      {copilotTab === 'wa' && (
                        <div className="space-y-2 rounded-xl border border-line bg-white p-3.5">
                          <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{copilotResult.whatsappMsgBn}</div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => copySnippet('wa', copilotResult.whatsappMsgBn)}
                              className="rounded-lg border border-line px-3 py-1 text-[11px] font-bold text-ink hover:border-brand/40"
                            >
                              {copiedField === 'wa' ? bi('কপি হয়েছে', 'Copied') : bi('কপি করুন', 'Copy Text')}
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(copilotResult.whatsappMsgBn)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg bg-safe px-3 py-1 text-[11px] font-bold text-white"
                            >
                              {bi('WhatsApp-এ খুলুন', 'Open WhatsApp')}
                            </a>
                          </div>
                        </div>
                      )}

                      {copilotTab === 'bmet' && (
                        <div className="space-y-2 rounded-xl border border-line bg-white p-3.5">
                          <div className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{copilotResult.formalPetitionBn}</div>
                          <button
                            type="button"
                            onClick={() => copySnippet('bmet', copilotResult.formalPetitionBn)}
                            className="rounded-lg border border-line px-3 py-1 text-[11px] font-bold text-ink hover:border-brand/40"
                          >
                            {copiedField === 'bmet' ? bi('কপি হয়েছে', 'Copied') : bi('আবেদনপত্র কপি করুন', 'Copy Petition')}
                          </button>
                        </div>
                      )}

                      {copilotTab === 'ksa' && (
                        <div className="space-y-2 rounded-xl border border-line bg-white p-3.5">
                          <div dir="auto" className="whitespace-pre-wrap font-latin text-xs leading-relaxed text-ink">{copilotResult.arabicEnglishNotice}</div>
                          <button
                            type="button"
                            onClick={() => copySnippet('ksa', copilotResult.arabicEnglishNotice)}
                            className="rounded-lg border border-line px-3 py-1 text-[11px] font-bold text-ink hover:border-brand/40"
                          >
                            {copiedField === 'ksa' ? bi('কপি হয়েছে', 'Copied') : bi('আরবি/ইংরেজি নোটিশ কপি করুন', 'Copy AR/EN Notice')}
                          </button>
                        </div>
                      )}

                      {copilotResult.nextStepsBn.length > 0 && (
                        <ul className="space-y-1 text-[11px] text-ink/75">
                          {copilotResult.nextStepsBn.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Past Audits History */}
              {history.length > 0 && (
                <div className="no-print rounded-2xl border border-line bg-white p-5">
                  <h3 className="mb-3 text-sm font-bold text-ink">{bi('সাম্প্রতিক অডিট ইতিহাস (দেখতে ক্লিক করুন)', 'Recent Audit History (Click to View)')}</h3>
                  <div className="space-y-2">
                    {history.map((h) => (
                      <div key={h.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (h.aiReport) setReport(h.aiReport)
                            if (h.engine) setEngine(h.engine)
                            if (h.sha256) setEvidenceHash(h.sha256)
                            if (h.brokerPromise) setPromise(h.brokerPromise)
                            setRagReport(
                              evaluateAuditWithRAG({
                                documentText: `${h.aiReport ?? ''} ${h.brokerPromise ?? ''}`,
                                brokerPromise: h.brokerPromise ?? '',
                              }),
                            )
                            setState('done')
                          }}
                          className="min-w-0 flex-1 truncate text-left font-medium text-ink/85 hover:text-brand"
                        >
                          {h.brokerPromise || bi('কন্ট্রাক্ট স্ক্যান', 'Contract Scan')}
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          {h.engine && <span className="hidden font-latin text-ink/55 sm:inline">{h.engine}</span>}
                          {typeof h.ragScore === 'number' && (
                            <span className={`rounded-full px-2.5 py-0.5 font-latin font-bold ${h.ragScore >= 70 ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'}`}>
                              {h.ragScore}/100
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDoc(doc(db, 'audits', h.id)).catch(() => {})
                              setHistory((prev) => prev.filter((x) => x.id !== h.id))
                            }}
                            className="rounded-lg border border-danger/25 px-2 py-0.5 text-[11px] font-bold text-danger hover:bg-danger/10"
                            title={bi('মুছুন', 'Delete')}
                          >
                            {bi('মুছুন', 'Delete')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="no-print flex justify-center">
                <button
                  type="button"
                  onClick={() => void openQrAuditCertificate()}
                  className="rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-brand-dark"
                >
                  {bi('হাইলাইটেড QR ভেরিফায়েড অডিট সার্টিফিকেট (PDF / প্রিন্ট)', 'Generate QR-Verified Official Audit Certificate (PDF)')}
                </button>
              </div>

              <p className="text-center text-xs text-ink/50">
                {bi('এই রিপোর্ট ফ্যাক্ট-বেসড অডিট, আইনি পরামর্শ নয়। ভুয়া চুক্তি শনাক্তে সাহায্য করে।', 'Fact-based audit aid for contract verification, not formal legal counsel.')}
              </p>
            </div>
          </div>
        )}

        {/* Printable Highlighted QR-Verified Official Audit Certificate Modal */}
        {showCertModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-brand bg-white p-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <div className="font-latin text-[11px] font-extrabold tracking-wider text-brand">PROBASHISHIELD AI · FORENSIC AUDIT CERTIFICATE</div>
                  <h3 className="mt-1 text-lg font-extrabold text-ink">
                    {bi('অফিশিয়াল চুক্তি যাচাই ও ঝুঁকি সার্টিফিকেট', 'Official Contract Forensic Verification Certificate')}
                  </h3>
                  <div className="mt-0.5 font-latin text-[11px] text-ink/60">
                    SHA-256: {(evidenceHash || 'LOCAL-CLIENT-OCR-AUDIT').slice(0, 32)} · Engine: {engine || 'Triple-RAG'}
                  </div>
                </div>
                {certQr && <img src={certQr} alt="Audit Verification QR" className="h-20 w-20 rounded-xl border border-line p-1" />}
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="rounded-xl bg-[var(--color-surface-2)] p-3 font-bold text-ink">
                  {bi('চূড়ান্ত রায়:', 'Overall Verdict:')}{' '}
                  <span className="font-latin text-brand">{ragReport ? `${ragReport.overallRisk} (${ragReport.riskScore}/100)` : 'VERIFIED'}</span>
                  {forensics && <span className="ml-3 font-latin">ELA Tamper Score: {forensics.score}/100</span>}
                </div>
                {ragReport && ragReport.findings.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-bold text-danger">{bi('শনাক্তকৃত অবৈধ ও ঝুঁকিপূর্ণ অনুচ্ছেদসমূহ (Highlighted Red Flags):', 'Highlighted Illegal / Risky Clauses:')}</div>
                    {ragReport.findings.map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-danger/30 bg-danger/5 p-3">
                        <div className="font-bold text-danger">[{f.severity}] {f.titleBn}</div>
                        <div className="mt-0.5 text-ink/85">{f.descriptionBn}</div>
                        {f.citation && <div className="mt-1 font-latin text-[10px] font-bold text-brand">Statute: {f.citation}</div>}
                      </div>
                    ))}
                  </div>
                )}
                {report && (
                  <pre className="whitespace-pre-wrap rounded-xl border border-line bg-[var(--color-surface-2)]/50 p-3 font-bangla text-xs text-ink/85">
                    {report}
                  </pre>
                )}
              </div>

              <div className="no-print mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => window.print()} className="rounded-xl bg-brand px-5 py-2 text-xs font-bold text-white">
                  {bi('PDF সেভ / প্রিন্ট করুন', 'Print / Save PDF')}
                </button>
                <button type="button" onClick={() => setShowCertModal(false)} className="rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink">
                  {bi('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Progressive Disclosure: Extra Verification Tools (keeps main contract audit clean for everyday users) */}
        <details className="no-print mt-8 rounded-2xl border border-line bg-white p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-brand">
            <span>{bi('আরও যাচাই টুলস (দালালের মেসেজ স্ক্যানার, বেতন তুলনা ও শর্ত সংশোধন)', 'More Verification Tools (Broker Chat Scanner, Reality Diff & AI Clause Rewriter)')}</span>
            <span className="rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">{bi('খুলুন ▾', 'Open ▾')}</span>
          </summary>

        {/* AI Broker WhatsApp/Facebook Offer Message Scanner + Contract Promise vs Reality Diff */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-5">
            <span className="font-latin inline-flex rounded-full bg-danger/10 px-2.5 py-0.5 text-[10px] font-bold text-danger">
              AI BROKER CHAT SCAM SCANNER
            </span>
            <h2 className="mt-1.5 text-base font-extrabold text-ink">
              {bi('দালালের WhatsApp / Facebook মেসেজ স্ক্যানার', 'Broker WhatsApp / Facebook Offer Scam Scanner')}
            </h2>
            <p className="mt-0.5 text-xs text-ink/65">
              {bi('দালালের পাঠানো চাকরির মেসেজ পেস্ট করুন - ফ্রি-ভিসা ফাঁদ, বিকাশ অগ্রিম দাবি ও ভুয়া বেতন প্রলোভন সাথে সাথে ধরুন।', 'Paste any recruiter WhatsApp/Facebook offer text to catch tourist-visa traps and advance-payment scams.')}
            </p>
            <textarea
              rows={3}
              value={brokerMsgText}
              onChange={(e) => setBrokerMsgText(e.target.value)}
              placeholder={bi('উদাহরণ: সৌদি ফ্রি ভিসা, মাসিক বেতন ১ লক্ষ টাকা, আজই বিকাশে ৩০,০০০ টাকা পাঠান...', 'e.g. Saudi free visa, 100k BDT salary, send 30,000 BDT advance on bKash today...')}
              className="mt-3 w-full rounded-xl border border-line p-3 text-xs outline-none focus:border-brand"
            />
            <button
              type="button"
              disabled={brokerMsgBusy || brokerMsgText.trim().length < 10}
              onClick={async () => {
                setBrokerMsgBusy(true)
                try {
                  setBrokerMsgResult(await scanBrokerMessage(brokerMsgText.trim()))
                } finally {
                  setBrokerMsgBusy(false)
                }
              }}
              className="mt-2 min-h-[42px] rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {brokerMsgBusy ? bi('স্ক্যান হচ্ছে…', 'Scanning…') : bi('মেসেজ স্ক্যান করুন', 'Scan Offer Message')}
            </button>
            {brokerMsgResult && (
              <div className={`mt-3 rounded-xl border p-3 text-xs ${brokerMsgResult.riskLevel === 'HIGH' ? 'border-danger/35 bg-danger/5 text-danger' : 'border-warn/35 bg-warn/5 text-warn'}`}>
                <div className="font-latin font-bold">{brokerMsgResult.riskLevel} · Risk {brokerMsgResult.riskScore}/100 ({brokerMsgResult.engine})</div>
                <p className="mt-1 font-semibold text-ink">{brokerMsgResult.summaryBn}</p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-ink/80">
                  {brokerMsgResult.flagsBn.map((f, idx) => <li key={idx}>{f}</li>)}
                </ul>
              </div>
            )}
          </div>

          {(() => {
            const p = Math.max(1, Number(diffPromised) || 1)
            const w = Math.max(0, Number(diffWritten) || 0)
            const h = Math.max(1, Number(diffHours) || 8)
            const dropPct = Math.max(0, Math.round(((p - w) / p) * 100))
            const overHours = Math.max(0, h - 8)
            const twoYrLoss = Math.max(0, p - w) * 24
            return (
              <div className="rounded-2xl border border-line bg-white p-5">
                <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                  CONTRACT REALITY DIFF CALCULATOR
                </span>
                <h2 className="mt-1.5 text-base font-extrabold text-ink">
                  {bi('মৌখিক প্রতিশ্রুতি বনাম লিখিত চুক্তি তুলনা', 'Broker Promise vs Contract Reality Diff')}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label className="text-[11px] font-bold text-ink/70">
                    {bi('মুখের বেতন', 'Promised Pay')}
                    <input type="number" value={diffPromised} onChange={(e) => setDiffPromised(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-2.5 py-2 font-latin text-xs" />
                  </label>
                  <label className="text-[11px] font-bold text-ink/70">
                    {bi('চুক্তির বেতন', 'Contract Pay')}
                    <input type="number" value={diffWritten} onChange={(e) => setDiffWritten(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-2.5 py-2 font-latin text-xs" />
                  </label>
                  <label className="text-[11px] font-bold text-ink/70">
                    {bi('দৈনিক ঘণ্টা', 'Daily Hours')}
                    <input type="number" value={diffHours} onChange={(e) => setDiffHours(e.target.value)} className="mt-1 w-full rounded-xl border border-line px-2.5 py-2 font-latin text-xs" />
                  </label>
                </div>
                <div className={`mt-4 rounded-xl border p-3.5 text-xs ${dropPct >= 20 || overHours > 0 ? 'border-danger/30 bg-danger/5 text-danger' : 'border-safe/30 bg-safe/5 text-safe'}`}>
                  <div className="font-bold">
                    {bi('বেতন কম:', 'Salary Shortfall:')} {dropPct}% · {bi('২ বছরে ক্ষতি:', '2-Year Loss:')} {twoYrLoss.toLocaleString('en-US')} SAR/AED
                  </div>
                  <div className="mt-1 text-ink/80">
                    {overHours > 0
                      ? bi(`দৈনিক ${overHours} ঘণ্টা অতিরিক্ত ডিউটি - KSA ধারা ১০৭ অনুযায়ী ১.৫x ওভারটাইম ছাড়া এই চুক্তি সই করবেন না।`, `${overHours} extra daily hours above standard 8h - verify 1.5x overtime clause before signing.`)
                      : bi('কাজের সময় ৮ ঘণ্টার স্ট্যান্ডার্ড সীমার মধ্যে আছে।', 'Working hours align with standard 8-hour statutory shift.')}
                  </div>
                </div>
              </div>
            )
          })()}
        </div>

        {/* AI Contract Clause Rewriter & Lawful Counter-Offer */}
        <div className="mt-6 rounded-2xl border border-brand/20 bg-white p-5">
          <span className="font-latin inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
            AI CLAUSE REWRITER &amp; COUNTER-OFFER
          </span>
          <h2 className="mt-1.5 text-base font-extrabold text-ink">
            {bi('সন্দেহজনক চুক্তির শর্ত সংশোধন ও বৈধ পাল্টা শর্ত (AI Rewriter)', 'AI Contract Clause Rewriter & Lawful Counter-Offer')}
          </h2>
          <p className="mt-0.5 text-xs text-ink/65">
            {bi('চুক্তির যেকোনো অন্যায্য শর্ত পেস্ট করুন - AI সেটিকে সৌদি/গালফ শ্রম আইনসম্মত ইংরেজি ও আরবি শর্তে বদলে দেবে।', 'Paste any unfair contract clause to get a lawful English + Arabic counter-clause ready to demand before signing.')}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <select value={clauseCountry} onChange={(e) => setClauseCountry(e.target.value)} className="min-h-[42px] rounded-xl border border-line px-3 text-xs font-bold sm:w-44">
              <option value="Saudi Arabia">Saudi Arabia</option>
              <option value="UAE">UAE</option>
              <option value="Qatar">Qatar</option>
              <option value="Malaysia">Malaysia</option>
              <option value="Singapore">Singapore</option>
            </select>
            <input
              value={clauseInput}
              onChange={(e) => setClauseInput(e.target.value)}
              placeholder={bi('যেমন: Employer will hold passport for 24 months and pay salary at company discretion', 'e.g. Employer holds passport for 24 months and pays at discretion')}
              className="min-h-[42px] flex-1 rounded-xl border border-line px-3.5 text-xs outline-none focus:border-brand"
            />
            <button
              type="button"
              disabled={clauseBusy || clauseInput.trim().length < 8}
              onClick={async () => {
                setClauseBusy(true)
                try {
                  setClauseOut(await rewriteContractClause(clauseInput.trim(), clauseCountry))
                } finally {
                  setClauseBusy(false)
                }
              }}
              className="min-h-[42px] rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {clauseBusy ? bi('সংশোধন হচ্ছে…', 'Rewriting…') : bi('বৈধ শর্ত তৈরি করুন', 'Rewrite Lawful Clause')}
            </button>
          </div>
          {clauseOut && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-safe/25 bg-safe/5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span className="text-danger">{clauseOut.violationBn}</span>
                <span className="font-latin text-safe">Risk: {clauseOut.riskBefore} → {clauseOut.riskAfter}/100 ({clauseOut.engine})</span>
              </div>
              <div className="font-latin text-[11px] font-bold text-brand">Citation: {clauseOut.citation}</div>
              <div className="grid gap-2.5 md:grid-cols-2">
                <div className="rounded-lg border border-line bg-white p-3 font-latin text-ink">{clauseOut.lawfulClauseEn}</div>
                <div dir="rtl" className="rounded-lg border border-line bg-white p-3 font-arabic text-sm text-ink">{clauseOut.lawfulClauseAr}</div>
              </div>
            </div>
          )}
        </div>
        </details>
      </main>
      <Footer />
    </div>
  )
}
