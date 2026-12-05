import { useEffect, useState, type ChangeEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, addDoc, updateDoc, doc, serverTimestamp, query, where, getDocs, limit } from 'firebase/firestore'
import { uploadContract, fileUrl, analyzeContract, type StructuredAnalysis } from '../lib/api'
import { evaluateAuditWithRAG, type FullAuditReport } from '../lib/rag'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { parsePassportMrz, type PassportMrzResult } from '../lib/mrz'
import { usePageSeo } from '../lib/seo'
import { usePrefs } from '../lib/prefs'

const ENGINE_LABEL: Record<string, string> = {
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
  'groq-llama4-scout': 'Groq Llama 4 Scout',
  llava: 'LLaVA (Edge Fallback)',
  'local-rag': 'Triple-RAG Engine',
}

interface PastAudit {
  id: string
  brokerPromise?: string
  ragScore?: number
  ragRisk?: string
  engine?: string
  status?: string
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
  )
  const { user } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [secFile, setSecFile] = useState<File | null>(null)
  const [secPreview, setSecPreview] = useState<string | null>(null)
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
  const [aiStructured, setAiStructured] = useState<StructuredAnalysis | null>(null)
  const [mrzResult, setMrzResult] = useState<PassportMrzResult | null>(null)
  const [listening, setListening] = useState(false)
  const [history, setHistory] = useState<PastAudit[]>([])

  useEffect(() => {
    if (!user) return
    getDocs(query(collection(db, 'audits'), where('ownerId', '==', user.uid), limit(5)))
      .then((snap) => setHistory(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PastAudit))))
      .catch(() => {})
  }, [user, state])

  function playVoiceSummary(text: string) {
    if (!('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'bn-BD'
    utterance.rate = 0.95
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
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
    setMsg('')
    try {
      const [{ key }, secUpload] = await Promise.all([
        uploadContract(file),
        secFile ? uploadContract(secFile) : Promise.resolve(null),
      ])
      const ref = await addDoc(collection(db, 'audits'), {
        ownerId: user.uid,
        imageKey: key,
        secondaryKey: secUpload?.key ?? null,
        imageUrl: fileUrl(key),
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

      try {
        const { analysis, structured, engine: usedEngine } = await analyzeContract(
          key,
          ocrText || undefined,
          promise || undefined,
          secUpload?.key,
        )
        setReport(analysis)
        setEngine(usedEngine)
        setAiStructured(structured ?? null)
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
        await updateDoc(doc(db, 'audits', ref.id), {
          aiReport: analysis,
          engine: usedEngine,
          ragScore: combinedRag.riskScore,
          ragRisk: combinedRag.overallRisk,
          status: 'done',
          analyzedAt: serverTimestamp(),
        })
        setState('done')
        setMsg('অডিট সম্পন্ন! নিচে AI ও ট্রিপল-RAG পূর্ণাঙ্গ রিপোর্ট দেখুন।')
        try {
          const w = await getDocs(query(collection(db, 'workers'), where('ownerId', '==', user.uid), limit(1)))
          if (!w.empty) await updateDoc(doc(db, 'workers', w.docs[0].id), { lastCheckIn: serverTimestamp(), status: 'safe', updatedAt: serverTimestamp() })
        } catch { /* non-blocking */ }
      } catch {
        setReport(localRag.factBasedReportMarkdown)
        setEngine('local-rag')
        await updateDoc(doc(db, 'audits', ref.id), {
          aiReport: localRag.factBasedReportMarkdown,
          ragScore: localRag.riskScore,
          ragRisk: localRag.overallRisk,
          status: 'done',
          note: 'Evaluated via ProbashiShield Contextual RAG',
        })
        setState('done')
        setMsg('অডিট সম্পন্ন (ট্রিপল-RAG ইঞ্জিন দ্বারা বিশ্লেষণকৃত)। নিচে রিপোর্ট দেখুন।')
      }
    } catch (err) {
      console.error('[Audit] upload/analyze error:', err)
      setState('error')
      const m = String((err as Error)?.message ?? err)
      setMsg(`আপলোড ব্যর্থ: ${m.slice(0, 150)}`)
    }
  }

  function shareAuditWhatsApp() {
    if (!ragReport) return
    const text = [
      `🛡️ ProbashiShield AI Audit Report`,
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
  const gaugeColor = riskScore >= 70 ? '#DC2626' : riskScore >= 35 ? '#D97706' : '#0D8A53'

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-latin inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
              AI FORENSIC LAB · ELA + OCR + TRIPLE-RAG
            </span>
            <h1 className="mt-2 text-3xl font-bold text-brand">{bi('চুক্তি ও ভিসা অডিট', 'Contract & Visa Audit')}</h1>
            <p className="mt-1 text-sm text-ink/70">
              {bi('আরবি বা ইংরেজি চুক্তির ছবি দিন — AI ও গালফ শ্রম আইন দিয়ে ৩ সেকেন্ডে আসল সত্য যাচাই করুন।', 'Upload an Arabic/English contract or visa — verify real profession, salary, and legal traps in seconds.')}
            </p>
          </div>
          {ragReport && (
            <div className="no-print flex flex-wrap gap-2">
              <button
                onClick={shareAuditWhatsApp}
                className="rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-90"
              >
                📲 {bi('WhatsApp-এ সতর্কতা পাঠান', 'Share on WhatsApp')}
              </button>
              <button
                onClick={() => window.print()}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink shadow-xs transition hover:border-brand/40 hover:text-brand"
              >
                🖨️ {bi('প্রিন্ট / PDF ডসিয়ার', 'Print / PDF Dossier')}
              </button>
            </div>
          )}
        </div>

        {/* 3-Step Pipeline Indicator */}
        <div className="no-print mt-6 grid grid-cols-3 gap-2">
          {[
            { n: 1, title: bi('১. ছবি আপলোড', '1. Upload Photo') },
            { n: 2, title: bi('২. ELA ও OCR স্ক্যান', '2. ELA & OCR Scan') },
            { n: 3, title: bi('৩. AI + আইনি রায়', '3. AI + Legal Verdict') },
          ].map((s) => (
            <div
              key={s.n}
              className={`rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition ${
                currentStep >= s.n
                  ? 'border-brand/30 bg-brand/10 text-brand'
                  : 'border-line bg-white text-ink/50'
              }`}
            >
              {s.title}
            </div>
          ))}
        </div>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6 text-center">
            <p className="font-medium text-warn">চালিয়ে যেতে লগইন করুন</p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Quick Sample Demo Loader */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-5 py-3.5">
              <span className="text-xs font-bold text-ink/70">{bi('দ্রুত পরীক্ষা করতে নমুনা কন্ট্রাক্ট লোড করুন:', 'Load sample documents for quick test:')}</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => loadSample('fraud')} className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-bold text-danger transition hover:bg-danger/15">
                  ⚠️ {bi('ভুয়া চুক্তি ডেমো', 'Fraud Contract')}
                </button>
                <button type="button" onClick={() => loadSample('clean')} className="rounded-lg border border-safe/30 bg-safe/10 px-3 py-1.5 text-xs font-bold text-safe transition hover:bg-safe/15">
                  ✓ {bi('বৈধ চুক্তি ডেমো', 'Clean Contract')}
                </button>
                <button type="button" onClick={() => loadSample('passport')} className="rounded-lg border border-brand/30 bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-brand/15">
                  🪪 {bi('পাসপোর্ট MRZ ডেমো', 'Passport MRZ')}
                </button>
                <button type="button" onClick={() => loadSample('dual')} className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-1.5 text-xs font-bold text-warn transition hover:bg-warn/15">
                  🪪+📄 {bi('ডুয়াল-ডকুমেন্ট ডেমো', 'Dual-Doc Mismatch')}
                </button>
              </div>
            </div>

            {/* Upload Dropzone */}
            <div className="no-print rounded-2xl border-2 border-dashed border-line bg-white p-8 text-center transition hover:border-brand/40">
              {preview ? (
                <div className="space-y-2">
                  <img src={preview} alt="contract" className="mx-auto max-h-64 rounded-xl border border-line object-contain shadow-xs" />
                  <p className="font-latin text-xs text-ink/55">{file?.name}</p>
                </div>
              ) : (
                <div className="py-4">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <p className="font-semibold text-ink">{bi('কন্ট্রাক্ট বা ভিসার ছবি এখানে আপলোড করুন', 'Upload contract or visa photo here')}</p>
                  <p className="mt-1 text-xs text-ink/50">{bi('JPG, PNG বা PDF (সর্বোচ্চ ১০ MB)', 'JPG, PNG, or PDF (max 10 MB)')}</p>
                </div>
              )}
              <input type="file" accept="image/*,application/pdf" onChange={onPick} className="mt-4 block w-full text-xs text-ink/60 file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-4 file:py-2 file:font-bold file:text-brand hover:file:bg-brand/20" />
            </div>

            {/* Optional Companion Document for Cross-Check */}
            <div className="no-print rounded-2xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-latin text-[11px] font-bold text-brand">AI CROSS-DOCUMENT RECONCILIATION</span>
                  <h3 className="text-sm font-bold text-ink">{bi('দ্বিতীয় ডকুমেন্ট যোগ করুন (ঐচ্ছিক — পাসপোর্ট / ভিসা / দালালের চ্যাট)', 'Add Companion Document (Optional — Passport / Visa / Broker Chat)')}</h3>
                </div>
                {secFile && (
                  <button type="button" onClick={() => { setSecFile(null); setSecPreview(null) }} className="text-xs font-bold text-danger hover:underline">
                    সরিয়ে ফেলুন
                  </button>
                )}
              </div>
              {secPreview && <img src={secPreview} alt="secondary doc" className="mt-3 max-h-40 rounded-lg border border-line object-contain" />}
              <input type="file" accept="image/*,application/pdf" onChange={onPickSecondary} className="mt-3 block w-full text-xs text-ink/60 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--color-surface-2)] file:px-4 file:py-2 file:font-bold file:text-ink" />
            </div>

            {ocrBusy && (
              <div className="rounded-xl border border-brand/20 bg-brand/5 p-3 text-center text-sm font-medium text-brand">
                ব্রাউজারে OCR স্ক্যান চলছে (عربي + English)…
              </div>
            )}

            {ocrText && (
              <details className="no-print rounded-2xl border border-line bg-white p-5">
                <summary className="cursor-pointer font-bold text-ink">OCR এক্সট্র্যাক্টেড টেক্সট (কাঁচা)</summary>
                <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--color-surface-2)] p-3 font-latin text-xs text-ink/80" dir="auto">{ocrText}</pre>
              </details>
            )}

            {mrzResult && (
              <div className="rounded-2xl border border-brand/30 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-latin text-xs font-bold text-brand">ICAO DOC 9303 PASSPORT MRZ VERIFIED</span>
                    <h3 className="text-base font-bold text-ink">পাসপোর্ট MRZ ডিকোডার</h3>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${mrzResult.checkDigitsValid && mrzResult.sixMonthRuleOk ? 'bg-safe/10 text-safe' : 'bg-danger/10 text-danger'}`}>
                    {mrzResult.checkDigitsValid ? '✓ চেক ডিজিট বৈধ' : '⚠️ চেক ডিজিট অমিল'} · {mrzResult.sixMonthRuleOk ? '৬+ মাস মেয়াদ আছে' : 'মেয়াদ ৬ মাসের কম!'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">নাম</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.fullName}</div></div>
                  <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">পাসপোর্ট নং</div><div className="mt-0.5 font-latin font-bold text-brand">{mrzResult.passportNumber}</div></div>
                  <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">জন্মতারিখ</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.birthDate}</div></div>
                  <div className="rounded-xl bg-[var(--color-surface-2)] p-3"><div className="text-ink/55">মেয়াদ শেষ</div><div className="mt-0.5 font-latin font-bold text-ink">{mrzResult.expiryDate}</div></div>
                </div>
              </div>
            )}

            {forensics && (
              <div className="rounded-2xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-ink">ছবি ফরেনসিকস (Error Level Analysis)</h3>
                    <p className="text-xs text-ink/55">হোয়াইটনার, এডিট বা নম্বর বসানো অংশ হিটম্যাপে উজ্জ্বল দেখায়।</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${forensics.score > 15 ? 'bg-danger/10 text-danger' : forensics.score > 5 ? 'bg-warn/10 text-warn' : 'bg-safe/10 text-safe'}`}>
                    {forensics.score > 15 ? 'সন্দেহজনক' : forensics.score > 5 ? 'মাঝারি' : 'পরিষ্কার'} · {forensics.score}%
                  </span>
                </div>
                {forensics.heat && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {preview && <img src={preview} alt="Original" className="max-h-48 w-full rounded-xl border border-line object-contain bg-[var(--color-surface-2)]" />}
                    <img src={forensics.heat} alt="ELA heatmap" className="max-h-48 w-full rounded-xl border border-line object-contain bg-black" />
                  </div>
                )}
              </div>
            )}

            <div className="no-print rounded-2xl border border-line bg-white p-6">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="font-bold text-ink">{bi('দালাল যা বলেছিল (ঐচ্ছিক)', 'What the broker promised (Optional)')}</label>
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
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      listening ? 'bg-danger text-white animate-pulse' : 'bg-brand/10 text-brand hover:bg-brand/20'
                    }`}
                  >
                    {listening ? '🎙️ শুনছি…' : '🎙️ মুখে বলুন (বাংলা)'}
                  </button>
                )}
              </div>
              <textarea
                value={promise} onChange={(e) => setPromise(e.target.value)} rows={2}
                placeholder="যেমন: ড্রাইভারের কাজ, বেতন ২৫০০ রিয়াল, ৩.৫ লাখ টাকা"
                className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand"
              />
              <p className="mt-1.5 text-xs text-ink/55">টাইপ না করতে পারলে “মুখে বলুন” চেপে বাংলায় বলুন — AI প্রতিশ্রুতি আর চুক্তির পার্থক্য বের করবে।</p>
            </div>

            <button
              onClick={submit} disabled={!file || state === 'uploading'}
              className="no-print w-full rounded-xl bg-brand py-4 text-base font-bold text-white shadow-sm transition hover:bg-brand-dark disabled:opacity-50"
            >
              {state === 'uploading' ? bi('AI ও Triple-RAG বিশ্লেষণ চলছে…', 'Running AI & Triple-RAG Analysis…') : bi('ফ্রি অডিট চালান →', 'Run Free Audit →')}
            </button>

            {msg && (
              <div className={`no-print rounded-xl p-4 text-center text-sm font-bold ${state === 'done' ? 'bg-safe/10 text-safe' : 'bg-danger/10 text-danger'}`}>
                {msg}
              </div>
            )}

            {ragReport && (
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
                      <span>{speaking ? bi('⏹️ ভয়েস বন্ধ করুন', '⏹️ Stop Voice') : bi('🔊 বাংলায় শুনুন (Voice)', '🔊 Listen in Bangla')}</span>
                    </button>
                    <button
                      onClick={shareAuditWhatsApp}
                      className="no-print flex items-center gap-2 rounded-xl bg-safe px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
                    >
                      <span>📲 {bi('WhatsApp শেয়ার', 'Share WA')}</span>
                    </button>
                  </div>
                </div>

                {/* Discrepancy Grid */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className={`rounded-xl border p-4 ${ragReport.discrepancies.professionMismatch ? 'border-danger/30 bg-danger/5' : 'border-line bg-[var(--color-surface-2)]'}`}>
                    <span className="text-xs font-bold uppercase text-ink/60">আসল পেশা vs প্রতিশ্রুতি</span>
                    <div className="mt-1 font-bold text-ink">{ragReport.extractedProfession}</div>
                    {ragReport.discrepancies.professionMismatch && (
                      <span className="mt-1 inline-block text-xs font-semibold text-danger">
                        ⚠️ প্রতিশ্রুতি ছিল: {ragReport.discrepancies.promisedProfession ?? 'Driver'}
                      </span>
                    )}
                  </div>

                  <div className={`rounded-xl border p-4 ${ragReport.discrepancies.salaryMismatch ? 'border-danger/30 bg-danger/5' : 'border-line bg-[var(--color-surface-2)]'}`}>
                    <span className="text-xs font-bold uppercase text-ink/60">মাসিক বেতন (WPS)</span>
                    <div className="mt-1 font-latin font-bold text-ink">
                      SAR {ragReport.extractedSalarySAR}
                      {ragReport.discrepancies.salaryMismatch && (
                        <span className="ml-2 text-xs font-semibold text-danger">
                          (-{ragReport.discrepancies.salaryDeficitPct}% কম)
                        </span>
                      )}
                    </div>
                    {ragReport.discrepancies.salaryMismatch && (
                      <span className="mt-1 inline-block text-xs font-semibold text-danger">
                        ⚠️ প্রতিশ্রুত বেতন: SAR {ragReport.discrepancies.promisedSalary}
                      </span>
                    )}
                  </div>

                  {ragReport.kafilVerification && (
                    <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                      <span className="text-xs font-bold uppercase text-ink/60">কফিল / নিয়োগকর্তা (Graph RAG)</span>
                      <div className="mt-1 text-sm font-bold text-ink">{ragReport.kafilVerification.nameEn}</div>
                      <span className={`text-xs font-semibold ${ragReport.kafilVerification.trustScore < 50 ? 'text-danger' : 'text-safe'}`}>
                        ট্রাস্ট স্কোর: {ragReport.kafilVerification.trustScore}/১০০ ({ragReport.kafilVerification.wageWithholdingRisk} Risk)
                      </span>
                    </div>
                  )}

                  {ragReport.agencyVerification && (
                    <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-4">
                      <span className="text-xs font-bold uppercase text-ink/60">এজেন্সি স্ট্যাটাস (BMET Registry)</span>
                      <div className="mt-1 text-sm font-bold text-ink">{ragReport.agencyVerification.name}</div>
                      <span className={`text-xs font-semibold ${ragReport.agencyVerification.status === 'VERIFIED_ACTIVE' ? 'text-safe' : 'text-danger'}`}>
                        {ragReport.agencyVerification.status === 'VERIFIED_ACTIVE' ? '✓ BMET লাইসেন্সধারী অনুমোদিত' : '🚨 অননুমোদিত দালাল'}
                      </span>
                    </div>
                  )}
                </div>

                {ragReport.findings.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-sm font-bold text-ink">শনাক্তকৃত আইনি ঝুঁকি ও শর্তসমূহ:</h4>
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
            )}

            {report && (
              <div className="rounded-2xl border border-brand/25 bg-white p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-brand">AI অডিট পূর্ণাঙ্গ রিপোর্ট</h3>
                  <div className="flex flex-wrap gap-2">
                    {aiStructured?.crossDocMismatch && (
                      <span className="rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-bold text-danger">
                        ⚠️ ডুয়াল-ডকুমেন্ট অমিল: {aiStructured.mismatchReason || 'নাম/পেশা/বেতন অমিল'}
                      </span>
                    )}
                    {aiStructured?.employer && (
                      <span className="rounded-full border border-brand/20 bg-brand/5 px-3 py-1 font-latin text-xs font-semibold text-brand">
                        AI Extracted: {aiStructured.profession || '—'} · {aiStructured.salary || 0} {aiStructured.currency || 'SAR'}
                      </span>
                    )}
                    {engine && (
                      <span className="rounded-full border border-line bg-[var(--color-surface-2)] px-3 py-1 font-latin text-xs font-semibold text-ink/70">
                        Engine: {ENGINE_LABEL[engine] ?? engine}
                      </span>
                    )}
                  </div>
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">{report}</div>
              </div>
            )}

            {/* Past Audits History */}
            {history.length > 0 && (
              <div className="no-print rounded-2xl border border-line bg-white p-6">
                <h3 className="mb-3 text-base font-bold text-ink">সাম্প্রতিক অডিট ইতিহাস</h3>
                <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-xl border border-line bg-[var(--color-surface-2)] px-4 py-2.5 text-xs">
                      <div className="truncate font-medium text-ink/80">
                        {h.brokerPromise || 'কন্ট্রাক্ট স্ক্যান'}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {h.engine && <span className="font-latin text-ink/55">{h.engine}</span>}
                        {typeof h.ragScore === 'number' && (
                          <span className={`rounded-full px-2.5 py-0.5 font-latin font-bold ${h.ragScore >= 70 ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'}`}>
                            {h.ragScore}/100
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-center text-xs text-ink/50">
              এই রিপোর্ট ফ্যাক্ট-বেসড অডিট, আইনি পরামর্শ নয়। ভুয়া চুক্তি শনাক্তে সাহায্য করে।
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
