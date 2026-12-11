import { auth } from './firebase'

const CONFIGURED_API = ((import.meta.env.VITE_API_URL as string) || '').replace(/\/$/, '')
const isLocalHost =
  typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
const API_URL = isLocalHost ? CONFIGURED_API : ''

/** Long edge for uploaded images: keeps the stored object inside every vision engine's request cap. */
const MAX_IMAGE_EDGE = 2000
/** Phone photos are 3-8 MB, which overflows Groq's 4 MB base64 body cap; shrink before upload. */
const DOWNSCALE_ABOVE_BYTES = 1.5 * 1024 * 1024

/** Downscale large photos so /api/analyze can feed them to Groq (4 MB base64 limit) as well as Gemini. */
async function prepareImageUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file

  const edge = Math.max(bitmap.width, bitmap.height)
  const scale = Math.min(1, MAX_IMAGE_EDGE / edge)
  if (scale === 1 && file.size <= DOWNSCALE_ABOVE_BYTES) {
    bitmap.close()
    return file
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return file
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' })
}

/** Upload a file to R2 via the probashi-api Worker. Returns the object key and SHA-256 fingerprint. */
export async function uploadContract(file: File): Promise<{ key: string; size: number; sha256?: string }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken(true) // force refresh
  const body = await prepareImageUpload(file)
  const res = await fetch(`${API_URL}/api/upload`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': body.type || 'application/octet-stream',
      'x-file-name': body.name,
    },
    body,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error ?? `upload failed (${res.status})`)
  }
  return res.json()
}

/** Get a viewable URL for a stored object (owner or admin only). */
export function fileUrl(key: string): string {
  return `${API_URL}/api/file/${encodeURIComponent(key)}`
}

/** Fetch a private R2 object with Bearer auth and return a temporary Blob URL. */
export async function openProtectedFile(key: string): Promise<void> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(fileUrl(key), {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`failed to open file (${res.status})`)
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener,noreferrer')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export interface AdminStats {
  r2: { bucket: string; objects: number; totalBytes: number; totalGB: number }
  freeTier: { storageGB: number; usedPct: number }
  timestamp: string
}

export async function getAdminStats(): Promise<AdminStats> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken(true) // force refresh
  const res = await fetch(`${API_URL}/api/admin/stats`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`forbidden (${res.status})`)
  return res.json()
}

/** One entry per engine the Worker tried, in order, so the UI can show what actually ran. */
export interface EngineAttempt {
  engine: string
  ok: boolean
  status?: number
  reason?: string
  ms?: number
}

export interface RedlineClause {
  clause: string
  article: string
  issueBn: string
  safeCounterBn: string
  severity: string
}

export interface StructuredAnalysis {
  profession?: string
  salary?: number
  currency?: string
  employer?: string
  riskScore?: number
  overallRisk?: string
  crossDocMismatch?: boolean
  mismatchReason?: string
  banglaSummary?: string
  redlines?: RedlineClause[]
}

export interface DomainAuditReport {
  domain: string
  registeredAt: string | null
  expiresAt: string | null
  domainAgeDays: number | null
  registrar: string | null
  statuses: string[]
  hasMx: boolean
  mxHosts: string[]
  hasSpf: boolean
  hasDmarc: boolean
  riskLevel: 'LOW' | 'WARN' | 'HIGH'
  flagsBn: string[]
  flagsEn: string[]
}

export interface GleifRecord {
  lei: string
  legalName: string
  status: string
  country: string
  city: string
  registeredAt: string | null
  verifyUrl: string
}

export interface WikiEntityHit {
  source: 'wikidata' | 'wikipedia'
  id: string
  title: string
  snippet: string
  url: string
}

export interface OsmPlaceHit {
  displayName: string
  category: string
  lat: string
  lon: string
  mapUrl: string
}

export interface OsintSearchResponse {
  query: string
  checkedDomain: string | null
  cached: boolean
  elapsedMs: number
  domainReport: DomainAuditReport | null
  gleif: GleifRecord[]
  knowledge: WikiEntityHit[]
  places: OsmPlaceHit[]
  sourcesQueried: string[]
}

export interface LiveFxResponse {
  base: 'BDT'
  source: string
  updatedAt: string
  ratesToBdt: Record<string, number>
}

export interface WorldBankMacroResponse {
  countryCode: string
  countryName: string
  gdpPerCapitaUsd: number | null
  remittancePctGdp: number | null
  year: string | null
  source: string
}

export async function searchGlobalOsint(q: string, domain?: string): Promise<OsintSearchResponse> {
  const qs = new URLSearchParams()
  if (q.trim()) qs.set('q', q.trim())
  if (domain?.trim()) qs.set('domain', domain.trim())
  const res = await fetch(`${API_URL}/api/osint/search?${qs.toString()}`)
  if (!res.ok) throw new Error(`osint search failed (${res.status})`)
  return res.json()
}

export async function getLiveFxRates(): Promise<LiveFxResponse> {
  const res = await fetch(`${API_URL}/api/osint/fx`)
  if (!res.ok) throw new Error(`fx fetch failed (${res.status})`)
  return res.json()
}

export async function getCountryMacroStats(countryCode: string): Promise<WorldBankMacroResponse> {
  const res = await fetch(`${API_URL}/api/osint/macro?country=${encodeURIComponent(countryCode)}`)
  if (!res.ok) throw new Error(`macro fetch failed (${res.status})`)
  return res.json()
}

export interface GroundingMeta {
  groundingScore: number
  citedStatutes: string[]
  verifiedAgainstCorpus: boolean
}

export interface AnalyzeResult {
  analysis: string
  structured?: StructuredAnalysis | null
  grounding?: GroundingMeta | null
  domainAudit?: DomainAuditReport | null
  engine: string
  engineAttempts: EngineAttempt[]
}

export async function analyzeContract(
  key: string,
  ocrText?: string,
  brokerPromise?: string,
  secondaryKey?: string,
  senderDomain?: string,
): Promise<AnalyzeResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken(true) // force refresh
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 25_000)
  try {
    const res = await fetch(`${API_URL}/api/analyze`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ key, secondaryKey, ocrText, brokerPromise, senderDomain }),
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`analysis failed (${res.status})`)
    const data = (await res.json()) as Partial<AnalyzeResult>
    return {
      analysis: data.analysis ?? '',
      structured: data.structured ?? null,
      grounding: data.grounding ?? null,
      domainAudit: data.domainAudit ?? null,
      engine: data.engine ?? 'unknown',
      engineAttempts: data.engineAttempts ?? [],
    }
  } finally {
    clearTimeout(timer)
  }
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  text: string
}

export async function askGuardian(
  question: string,
  history: ChatTurn[] = [],
  context?: string,
  model?: string,
): Promise<{ answer: string; engine: string }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/ask`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ question, history, context, model }),
  })
  if (!res.ok) throw new Error(`ask failed (${res.status})`)
  return res.json()
}

/** Real-time SSE token streaming for AI Migrant Legal Guardian, with clean JSON fallback. */
export async function askGuardianStream(
  question: string,
  history: ChatTurn[] = [],
  onToken: (partialFullText: string, engine?: string) => void,
  context?: string,
  model?: string,
): Promise<{ answer: string; engine: string }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/ask/stream`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ question, history, context, model }),
  })
  if (!res.ok) throw new Error(`ask stream failed (${res.status})`)

  const ctype = res.headers.get('content-type') ?? ''
  if (!ctype.includes('text/event-stream') || !res.body) {
    return askGuardian(question, history, context, model)
  }

  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let full = ''
  let engine = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const parts = buf.split('\n')
    buf = parts.pop() ?? ''
    for (const rawLine of parts) {
      if (!rawLine.startsWith('data: ')) continue
      const payload = rawLine.slice(6).trim()
      if (!payload) continue
      try {
        const evt = JSON.parse(payload) as { token?: string; done?: boolean; engine?: string; error?: string }
        if (evt.engine) engine = evt.engine
        if (evt.error) throw new Error(evt.error)
        if (evt.token) {
          full += evt.token
          onToken(full, engine || undefined)
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'ai_unavailable') throw err
      }
    }
  }

  if (!full.trim()) {
    return askGuardian(question, history, context)
  }
  return { answer: full.trim(), engine: engine || 'ai' }
}

export interface CopilotPayload {
  action: 'negotiate' | 'complaint_bmet' | 'complaint_ksa' | 'contract_redline'
  context: string
  agencyOrKafil?: string
  promisedTerms?: string
  contractTerms?: string
}

export interface CopilotActionResult {
  titleBn: string
  whatsappMsgBn: string
  formalPetitionBn: string
  arabicEnglishNotice: string
  nextStepsBn: string[]
  engine: string
}

export async function runLegalCopilot(payload: CopilotPayload): Promise<CopilotActionResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/copilot`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`copilot failed (${res.status})`)
  return res.json()
}

export interface UsageStatus {
  scope: string
  plan: string
  month: string
  auditsUsed: number
  limit: number
}

export async function getUsageStatus(orgId?: string, plan = 'free'): Promise<UsageStatus> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const qs = new URLSearchParams()
  if (orgId) qs.set('orgId', orgId)
  qs.set('plan', plan)
  const res = await fetch(`${API_URL}/api/usage?${qs.toString()}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`usage failed (${res.status})`)
  return res.json()
}

export interface BulkAuditItemInput {
  id: string
  filename: string
  ocrText?: string
  brokerPromise?: string
}

export interface BulkAuditItemResult {
  id: string
  filename: string
  profession: string
  salary: number
  currency: string
  riskScore: number
  overallRisk: string
  compliancePass: boolean
  violations: string[]
  summaryBn: string
  engine: string
}

export interface BulkAuditResponse {
  orgId: string | null
  complianceScore: number
  avgRisk: number
  results: BulkAuditItemResult[]
  usage: { month: string; auditsUsed: number; limit: number; plan: string }
}

export async function runBulkAudit(
  items: BulkAuditItemInput[],
  orgId?: string,
  plan = 'free',
): Promise<BulkAuditResponse> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/analyze/bulk`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, plan, items }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error ?? `bulk audit failed (${res.status})`)
  }
  return res.json()
}

export interface CaseDossierResponse {
  caseSummaryBn: string
  citedStatutes: string[]
  custodySummaryBn: string
  officialNoticeArEn: string
  recommendedActionBn: string
  engine: string
}

export async function generateCaseDossier(payload: {
  title: string
  country: string
  category: string
  agencyOrKafil: string
  workerName: string
  description: string
  evidence: Array<{ name: string; sha256: string }>
}): Promise<CaseDossierResponse> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/cases/dossier`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`dossier failed (${res.status})`)
  return res.json()
}

export interface SosTriageResult {
  severity: number
  category: string
  urgencyBn: string
  actionPlanBn: string
  engine: string
}

export async function triageSos(message: string, country?: string): Promise<SosTriageResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/sos-triage`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ message, country }),
  })
  if (!res.ok) throw new Error(`triage failed (${res.status})`)
  return res.json()
}

export async function transcribeAudioEdge(blob: Blob): Promise<{ text: string; detectedLanguage?: string; model: string }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/voice/transcribe`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': blob.type || 'audio/webm' },
    body: blob,
  })
  if (!res.ok) throw new Error(`whisper failed (${res.status})`)
  return res.json()
}

export interface ReceiptParseResult {
  payer: string
  receiver: string
  phoneOrAccount: string
  amountBDT: number
  date: string
  paymentMethod: string
  exceedsLegalCeiling: boolean
  riskNoteBn: string
  engine: string
}

export async function parseBrokerReceipt(ocrText: string, key?: string): Promise<ReceiptParseResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/receipt/parse`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ocrText, key }),
  })
  if (!res.ok) throw new Error(`receipt parse failed (${res.status})`)
  return res.json()
}

export interface SafeContractResult {
  titleBn: string
  contractTextEn: string
  contractTextBn: string
  arabicKeyClauses: string
  complianceChecklist: string[]
  engine: string
}

export async function generateSafeContract(payload: {
  workerName: string
  employerName: string
  agencyRl: string
  jobTitle: string
  country: string
  salaryAmount: number
  currency: string
  hoursPerDay?: number
  annualLeaveDays?: number
}): Promise<SafeContractResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/contract/generate`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`contract generate failed (${res.status})`)
  return res.json()
}

export interface WagePredictResult {
  earlyWarningLevel: 'LOW' | 'WARN' | 'CRITICAL'
  totalArrears: number
  projectedAnnualLoss: number
  currency: string
  unpaidMonths: number
  summaryBn: string
  immediateStepsBn: string[]
  legalNoticeArEn: string
  engine: string
}

export async function predictWageRisk(
  currency: string,
  logs: Array<{ month: string; expected: number; received: number; status: string; overtimeHrs: number }>,
): Promise<WagePredictResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/wage/predict`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ currency, logs }),
  })
  if (!res.ok) throw new Error(`wage predict failed (${res.status})`)
  return res.json()
}

export interface UrlCheckResult {
  inputUrl: string
  hostname: string
  protocol: 'http:' | 'https:'
  verdict: 'OFFICIAL' | 'CAUTION' | 'HIGH_RISK'
  isOfficialPortal: boolean
  isShortener: boolean
  isLookalike: boolean
  hasUserinfoSpoof: boolean
  hasPunycode: boolean
  domainReport: {
    domain: string
    domainAgeDays: number | null
    registrar: string | null
    hasMx: boolean
    hasSpf: boolean
    hasDmarc: boolean
    riskLevel: 'LOW' | 'WARN' | 'HIGH'
  } | null
  reasonsBn: string[]
  reasonsEn: string[]
}

export async function checkVisaUrl(url: string): Promise<UrlCheckResult> {
  const res = await fetch(`${API_URL}/api/osint/url-check`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  const data = (await res.json().catch(() => ({}))) as UrlCheckResult & { error?: string }
  if (!res.ok) throw new Error(data.error || `url-check failed (${res.status})`)
  return data
}

export interface InterviewSimResult {
  questionEn: string
  questionAr: string
  questionBn: string
  idealAnswerBn: string
  coachingTipBn: string
  readinessScore: number
  warningFlagsBn: string[]
  engine: string
}

export async function simulateInterview(payload: {
  country: string
  jobTitle: string
  promisedSalary: string
  workerAnswer?: string
  stage?: 'airport' | 'employer'
}): Promise<InterviewSimResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/interview/simulate`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`interview simulate failed (${res.status})`)
  return res.json()
}

export function getAgencyBadgeUrl(rlCode: string): string {
  const clean = rlCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'RL-1428'
  return `${API_URL}/api/badge/${encodeURIComponent(clean)}.svg`
}

export interface AiModelInfo {
  id: string
  provider: string
  name: string
  capability: string
  latencyTier: string
  freeTier: boolean
  selectableForChat: boolean
}

export interface AiModelsCatalogResponse {
  totalModels: number
  defaultFailoverOrder: string[]
  embeddingModel: string
  sttModel: string
  models: AiModelInfo[]
}

export async function getAiModelsCatalog(): Promise<AiModelsCatalogResponse> {
  const res = await fetch(`${API_URL}/api/ai/models`)
  if (!res.ok) throw new Error(`ai models failed (${res.status})`)
  return res.json()
}

export interface SemanticLawMatch {
  id: string
  citation: string
  country: string
  titleBn: string
  score: number
}

export async function semanticLawSearch(query: string): Promise<{ query: string; engine: string; matches: SemanticLawMatch[] }> {
  const res = await fetch(`${API_URL}/api/ai/semantic-law`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  if (!res.ok) throw new Error(`semantic law failed (${res.status})`)
  return res.json()
}

export interface MessageScanResult {
  riskLevel: 'LOW' | 'CAUTION' | 'HIGH'
  riskScore: number
  summaryBn: string
  flagsBn: string[]
  safeNextStepBn: string
  engine: string
}

export async function scanBrokerMessage(message: string, brokerName?: string): Promise<MessageScanResult> {
  const res = await fetch(`${API_URL}/api/ai/scan-message`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message, brokerName }),
  })
  if (!res.ok) throw new Error(`message scan failed (${res.status})`)
  return res.json()
}

export interface LegalLetterResult {
  titleBn: string
  letterEn: string
  letterAr: string
  deliveryGuideBn: string
  engine: string
}

export async function generateLegalLetter(payload: {
  letterType: 'unpaid_wages' | 'passport_return' | 'eosb_claim' | 'resignation'
  workerName: string
  passportNo?: string
  employerName: string
  country: string
  details?: string
}): Promise<LegalLetterResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/ai/letter`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`letter generate failed (${res.status})`)
  return res.json()
}

export interface VoiceTranslateResult {
  from: string
  to: string
  translated: string
  pronounceBn: string
  backMeaningBn: string
  ttsLang: string
  engine: string
}

export async function translateDialect(text: string, from: string, to: string): Promise<VoiceTranslateResult> {
  const res = await fetch(`${API_URL}/api/ai/translate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, from, to }),
  })
  if (!res.ok) throw new Error(`translate failed (${res.status})`)
  return res.json()
}

export interface BotWebhookResult {
  ok: boolean
  channel: string
  sender: string
  riskDetected: boolean
  replyBn: string
  engine: string
  timestamp: string
}

export async function simulateBotWebhook(channel: 'telegram' | 'whatsapp', text: string): Promise<BotWebhookResult> {
  const res = await fetch(`${API_URL}/api/bot/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ channel, sender: '+8801700000000', text }),
  })
  if (!res.ok) throw new Error(`bot webhook failed (${res.status})`)
  return res.json()
}

export interface WelfareCheckInResult {
  status: 'SAFE' | 'ANOMALY_ALERT' | 'CRITICAL_EOC'
  anomaliesBn: string[]
  familyNotified: boolean
  eocEscalated: boolean
  nextCheckInDue: string
  recommendationBn: string
}

export async function submitWelfareCheckIn(payload: {
  workerName: string
  country: string
  paidOnTime: boolean
  holdsPassport: boolean
  safeHousing: boolean
  missedPings?: number
}): Promise<WelfareCheckInResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/welfare/checkin`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`welfare checkin failed (${res.status})`)
  return res.json()
}

export interface SalaryBenchmarkRow {
  city: string
  country: string
  currency: string
  trade: string
  min: number
  median: number
  p75: number
  perks: string
}

export async function getSalaryBenchmarks(): Promise<{ updatedAt: string; sampleSize: number; benchmarks: SalaryBenchmarkRow[] }> {
  const res = await fetch(`${API_URL}/api/osint/salary-index`)
  if (!res.ok) throw new Error(`salary index failed (${res.status})`)
  return res.json()
}

export async function createB2bApiKey(orgId: string, label: string): Promise<{ apiKey: string; keyPrefix: string; hashId: string; createdAt: string }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/b2b/api-key`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, label }),
  })
  if (!res.ok) throw new Error(`b2b api key failed (${res.status})`)
  return res.json()
}

export async function checkoutB2bSandbox(
  orgId: string,
  plan: 'pro' | 'enterprise',
  gateway: 'bkash' | 'sslcommerz' | 'stripe',
): Promise<{ txId: string; plan: string; gateway: string; amountBdt: number; monthlyAuditQuota: number }> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/b2b/checkout`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ orgId, plan, gateway }),
  })
  if (!res.ok) throw new Error(`b2b checkout failed (${res.status})`)
  return res.json()
}

export interface ClauseRewriteResult {
  violationBn: string
  citation: string
  lawfulClauseEn: string
  lawfulClauseAr: string
  riskBefore: number
  riskAfter: number
  engine: string
}

export async function rewriteContractClause(clause: string, country: string): Promise<ClauseRewriteResult> {
  const res = await fetch(`${API_URL}/api/ai/rewrite-clause`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ clause, country }),
  })
  if (!res.ok) throw new Error(`rewrite clause failed (${res.status})`)
  return res.json()
}

export interface MedicalPrepResult {
  clearanceRisk: 'LOW' | 'MODERATE' | 'HIGH'
  summaryBn: string
  requiredTestsBn: string[]
  prepTipsBn: string[]
  engine: string
}

export async function checkMedicalPrep(country: string, trade: string, condition: string): Promise<MedicalPrepResult> {
  const res = await fetch(`${API_URL}/api/ai/medical-prep`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ country, trade, condition }),
  })
  if (!res.ok) throw new Error(`medical prep failed (${res.status})`)
  return res.json()
}

export interface AgencyBriefResult {
  decision: 'GO' | 'CAUTION' | 'WALK_AWAY'
  overchargeBdt: number
  govtCapBdt: number
  summaryBn: string
  leveragePointsBn: string[]
  engine: string
}

export async function analyzeAgencyBrief(payload: {
  agencyName: string
  country: string
  feeBdt: number
  salaryText: string
}): Promise<AgencyBriefResult> {
  const res = await fetch(`${API_URL}/api/ai/agency-brief`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`agency brief failed (${res.status})`)
  return res.json()
}

export interface WorkplaceQuizResult {
  scenarioBn: string
  optionsBn: string[]
  correctIndex: number
  explanationBn: string
  engine: string
}

export async function fetchWorkplaceQuiz(country: string, topic: string): Promise<WorkplaceQuizResult> {
  const res = await fetch(`${API_URL}/api/ai/workplace-quiz`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ country, topic }),
  })
  if (!res.ok) throw new Error(`workplace quiz failed (${res.status})`)
  return res.json()
}

export interface GlobalCorridorRow {
  region: string
  originHubs?: string
  country: string
  currency?: string
  minWage: string
  maxFee: string
  portal: string
  keyRight: string
  rulepackId?: string
}

export async function getGlobalCorridors(): Promise<{
  totalCorridors: number
  globalTam: string
  supportedVoiceLocales?: string[]
  activeSendingHubs?: number
  corridors: GlobalCorridorRow[]
}> {
  const res = await fetch(`${API_URL}/api/osint/global-corridors`)
  if (!res.ok) throw new Error(`global corridors failed (${res.status})`)
  return res.json()
}

export interface EscrowSimResult {
  escrowId: string
  workerName: string
  agencyRl: string
  country: string
  depositedBdt: number
  legalCapBdt: number
  lockedLegalBdt: number
  autoRefundExcessBdt: number
  state: string
  milestones: Array<{ step: number; labelBn: string; labelEn: string; done: boolean }>
  summaryBn: string
  summaryEn: string
}

export async function simulateSmartEscrow(payload: {
  workerName: string
  agencyRl: string
  country: string
  amountBdt: number
  hasValidVisa: boolean
  hasBmetClearance: boolean
  hasBoardingPass: boolean
}): Promise<EscrowSimResult> {
  const res = await fetch(`${API_URL}/api/escrow/simulate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`escrow simulate failed (${res.status})`)
  return res.json()
}

export interface EsgCertificateResult {
  certificateId: string
  sha256Signature: string
  orgName: string
  buyerBrand: string
  corridor: string
  workersAudited: number
  complianceScore: number
  status: string
  standards: string[]
  issuedAt: string
}

export async function issueEsgCertificate(payload: {
  orgName: string
  buyerBrand: string
  corridor: string
  workersAudited: number
  zeroWorkerFee: boolean
  passportSelfCustody: boolean
  wpsVerified: boolean
}): Promise<EsgCertificateResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/b2b/esg-certificate`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`esg certificate failed (${res.status})`)
  return res.json()
}

export interface DefaultRadarAlert {
  id: string
  employer: string
  city: string
  signalCount: number
  unpaidMonthsAvg: number
  alertLevel: 'RED_FREEZE' | 'AMBER_WATCH' | 'GREEN_CLEAR'
  reasonBn: string
  reasonEn: string
}

export async function getCollectiveDefaultRadar(): Promise<{ updatedAt: string; activeCorridors: number; alerts: DefaultRadarAlert[] }> {
  const res = await fetch(`${API_URL}/api/osint/default-radar`)
  if (!res.ok) throw new Error(`default radar failed (${res.status})`)
  return res.json()
}

export interface EwaEligibilityResult {
  ewaId: string
  currency: string
  monthlySalary: number
  daysWorked: number
  accruedForeign: number
  eligibleAdvanceForeign: number
  fxRateToBdt: number
  bankBaseBdt: number
  bdIncentive25PctBdt: number
  officialTotalBdt: number
  hundiComparisonBdt: number
  savingsVsHundiBdt: number
  interestRatePct: number
  eligibilityStatus: string
  railsSupported: string[]
  summaryBn: string
  summaryEn: string
}

export async function checkEwaEligibility(payload: {
  monthlySalary: number
  daysWorked: number
  currency: string
}): Promise<EwaEligibilityResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/fintech/ewa-eligibility`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`ewa eligibility failed (${res.status})`)
  return res.json()
}

export interface ParametricInsuranceResult {
  claimId: string
  triggerType: string
  oracleVerified: boolean
  payoutBdt: number
  settlementRail: string
  evidenceSha256: string
  reasonBn: string
  reasonEn: string
}

export async function triggerParametricInsurance(payload: {
  triggerType: 'WAGE_ARREARS_2M' | 'HUROOB_DEFENSE' | 'GAMCA_UNFIT_REFUND' | 'REPATRIATION_SOS'
  unpaidMonths?: number
  feePaidBdt?: number
  evidenceHash?: string
}): Promise<ParametricInsuranceResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/insurance/trigger`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`insurance trigger failed (${res.status})`)
  return res.json()
}

export interface DirectHireJobRow {
  id: string
  employer: string
  employerCrOrLei: string
  city: string
  country: string
  trade: string
  salaryAmount: number
  currency: string
  estimatedBdtMonthly: number
  workerFeeBdt: number
  employerPaysAllCosts: boolean
  escrowBonded: boolean
  housingAndFood: string
  minRequiredScore: number
  openSlots: number
  verifiedBadgeId: string
}

export async function fetchDirectHireJobs(country = '', q = ''): Promise<{
  standard: string
  totalOpenings: number
  jobs: DirectHireJobRow[]
}> {
  const qs = new URLSearchParams()
  if (country && country !== 'ALL') qs.set('country', country)
  if (q.trim()) qs.set('q', q.trim())
  const res = await fetch(`${API_URL}/api/jobs?${qs.toString()}`)
  if (!res.ok) throw new Error(`jobs fetch failed (${res.status})`)
  return res.json()
}

export interface DirectJobApplyResult {
  applicationId: string
  jobId: string
  employer: string
  country: string
  trade: string
  applicantName: string
  workerFeeBdt: number
  escrowBonded: boolean
  matchScore: number
  qualifiedForFastTrack: boolean
  messageBn: string
  messageEn: string
}

export async function applyDirectHireJob(payload: {
  jobId: string
  applicantName: string
  passportReady: boolean
  skillScore: number
}): Promise<DirectJobApplyResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/jobs/apply`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`job apply failed (${res.status})`)
  return res.json()
}

export interface IvrSimResult {
  actionCode: string
  dtmfSelected: string
  spokenPromptBn: string
  spokenPromptEn: string
  nextDtmfOptions: Array<{ digit: string; label: string }>
}

export async function simulateIvrHotline(payload: {
  digit?: string
  spokenBangla?: string
  rlNumber?: string
}): Promise<IvrSimResult> {
  const res = await fetch(`${API_URL}/api/ivr/simulate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`ivr simulate failed (${res.status})`)
  return res.json()
}

export interface VerifiableCredentialResult {
  '@context': string[]
  id: string
  type: string[]
  issuer: string
  issuanceDate: string
  expirationDate: string
  credentialSubject: {
    id: string
    holderName: string
    passportNoMasked: string
    corridor: string
    verificationStatus: string
    summary: string
  }
  proof: {
    type: string
    created: string
    verificationMethod: string
    proofPurpose: string
    jwsDigest: string
  }
}

export async function issueWorkerVc(payload: {
  holderName: string
  passportNo: string
  credentialType: 'VerifiedContractAudit' | 'BmetSmartcard' | 'WpsCleanPayroll' | 'ZeroFeeEscrow'
  corridor: string
  summaryText: string
}): Promise<VerifiableCredentialResult> {
  const user = auth.currentUser
  if (!user) throw new Error('not-authenticated')
  const token = await user.getIdToken()
  const res = await fetch(`${API_URL}/api/wallet/issue-vc`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`vc issue failed (${res.status})`)
  return res.json()
}

export interface AcademyAssessResult {
  trade: string
  country: string
  readinessScore: number
  certifiedTier: string
  keyTermsAr: Array<{ ar: string; translitBn: string; meaningBn: string }>
  feedbackBn: string
  feedbackEn: string
  engine: string
}

export async function assessTradeAcademy(payload: {
  trade: string
  country: string
  answerText: string
}): Promise<AcademyAssessResult> {
  const res = await fetch(`${API_URL}/api/academy/assess`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`academy assess failed (${res.status})`)
  return res.json()
}

export interface PublicChatbotResult {
  reply: string
  links: Array<{ to: string; labelBn: string; labelEn: string }>
  engine: string
  promptVersion?: string
}

export async function askPublicChatbot(payload: {
  message: string
  lang: 'bn' | 'en'
  currentPath: string
  history?: ChatTurn[]
}): Promise<PublicChatbotResult> {
  const res = await fetch(`${API_URL}/api/chat/public`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`chatbot failed (${res.status})`)
  return res.json()
}

export interface GlobalCountryRow {
  iso2: string
  iso3: string
  nameEn: string
  region: string
  currency: string
  dialCode: string
  localEmergencyDial: string
  bangladeshMission: {
    presence: string
    station: string
    officialDirectoryUrl: string
    bmetCentralHelpline: string
    osmEmbassyLookupTag: string
  }
  laborAndImmigration: {
    immigrationPortal: string
    minWageStandard: string
    bdGovtFeeCeiling: string
    statuteReference: string
    passportCustodyProtected: boolean
  }
  osintAgencyConnectors: string[]
}

export async function fetchGlobalCountries(region = 'ALL', q = ''): Promise<{
  summary: { totalCountries: number; residentBangladeshMissions: number; concurrentMissions: number; regions: Array<{ region: string; count: number }> }
  totalMatched: number
  countries: GlobalCountryRow[]
}> {
  const qs = new URLSearchParams()
  if (region && region !== 'ALL') qs.set('region', region)
  if (q.trim()) qs.set('q', q.trim())
  const res = await fetch(`${API_URL}/api/countries?${qs.toString()}`)
  if (!res.ok) throw new Error(`countries fetch failed (${res.status})`)
  return res.json()
}

export interface CapabilityDefRow {
  num: number
  id: string
  pillarId: string
  pillarBn: string
  pillarEn: string
  nameBn: string
  nameEn: string
  descBn: string
  descEn: string
  sampleInput: string
  placeholderBn: string
  placeholderEn: string
}

export interface CapabilityRunResult {
  num: number
  id: string
  nameBn: string
  nameEn: string
  verdict: 'PASS' | 'WARN' | 'ALERT' | 'INFO'
  score: number
  resultBn: string
  resultEn: string
  recommendationBn: string
  recommendationEn: string
  citation: string
  telemetry: {
    pillarId: string
    durationMs: number
    engine: string
    tokenSavedPct: number
    privacyMode: string
  }
}

export async function fetchAllCapabilities(pillar = 'ALL', q = ''): Promise<{
  totalCapabilities: number
  matchedCount: number
  capabilities: CapabilityDefRow[]
}> {
  const qs = new URLSearchParams()
  if (pillar && pillar !== 'ALL') qs.set('pillar', pillar)
  if (q.trim()) qs.set('q', q.trim())
  const res = await fetch(`${API_URL}/api/capabilities?${qs.toString()}`)
  if (!res.ok) throw new Error(`capabilities fetch failed (${res.status})`)
  return res.json()
}

export async function runCapabilityTool(id: string, input: string): Promise<CapabilityRunResult> {
  const res = await fetch(`${API_URL}/api/capability/run`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, input }),
  })
  if (!res.ok) throw new Error(`capability run failed (${res.status})`)
  return res.json()
}

export interface PublicVerifyResult {
  valid: boolean
  artifactType: string
  issuer: string
  entity: string
  trustScore: number
  status: string
  badgeSvgUrl?: string
  detailsBn: string
  detailsEn: string
}

export async function verifyPublicCredential(code: string): Promise<PublicVerifyResult> {
  const res = await fetch(`${API_URL}/api/verify/public`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  if (!res.ok) throw new Error(`verify failed (${res.status})`)
  return res.json()
}

export interface SecurityFirewallProbe {
  id: string
  label: string
  endpoint: string
  expected: string
  status: number
  passed: boolean
  detail: string
}

export async function runSecurityFirewallSelfTest(): Promise<{
  testedAt: string
  allPassed: boolean
  probes: SecurityFirewallProbe[]
  health: Record<string, unknown>
  cron: Record<string, unknown>
}> {
  const [ssrfRes, ewaRes, adminRes, sttRes, healthRes, cronRes] = await Promise.all([
    fetch(`${API_URL}/api/osint/url-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1/admin' }),
    }).catch(() => null),
    fetch(`${API_URL}/api/fintech/ewa-eligibility`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ workerId: 'probe' }),
    }).catch(() => null),
    fetch(`${API_URL}/api/admin/stats`).catch(() => null),
    fetch(`${API_URL}/api/ai/stt-public`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => null),
    fetch(`${API_URL}/api/health`).catch(() => null),
    fetch(`${API_URL}/api/welfare/cron-status`).catch(() => null),
  ])

  const health = healthRes?.ok ? ((await healthRes.json().catch(() => ({}))) as Record<string, unknown>) : {}
  const cron = cronRes?.ok ? ((await cronRes.json().catch(() => ({}))) as Record<string, unknown>) : {}

  const probes: SecurityFirewallProbe[] = [
    {
      id: 'ssrf-guard',
      label: 'SSRF Localhost / Internal IP Guard',
      endpoint: 'POST /api/osint/url-check',
      expected: '400/403 Blocked',
      status: ssrfRes?.status ?? 0,
      passed: ssrfRes?.status === 400 || ssrfRes?.status === 403,
      detail: 'Blocked loopback 127.0.0.1/admin lookup',
    },
    {
      id: 'ewa-auth',
      label: 'Fintech EWA Zero-Auth Reject',
      endpoint: 'POST /api/fintech/ewa-eligibility',
      expected: '401 Unauthorized',
      status: ewaRes?.status ?? 0,
      passed: ewaRes?.status === 401,
      detail: 'Requires verified Firebase RS256 ID token',
    },
    {
      id: 'admin-rbac',
      label: 'Admin RBAC Fail-Closed Guard',
      endpoint: 'GET /api/admin/stats',
      expected: '401 Unauthorized',
      status: adminRes?.status ?? 0,
      passed: adminRes?.status === 401,
      detail: 'Denies unauthenticated R2/platform queries',
    },
    {
      id: 'stt-validation',
      label: 'Audio Input Payload Validator',
      endpoint: 'POST /api/ai/stt-public',
      expected: '400 Bad Request',
      status: sttRes?.status ?? 0,
      passed: sttRes?.status === 400,
      detail: 'Rejects empty or oversized audio buffers',
    },
  ]

  return {
    testedAt: new Date().toISOString(),
    allPassed: probes.every((p) => p.passed),
    probes,
    health,
    cron,
  }
}
