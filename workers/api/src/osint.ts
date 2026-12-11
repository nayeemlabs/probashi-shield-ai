// Live Open-Source OSINT, Domain Forensics, FX & Macroeconomic Connectors
// Zero-API-key public sources with timeouts, strict SSRF input validation & Cloudflare KV caching.

const OSINT_UA = 'ProbashiShieldOS/2.0 (https://probashi-shield.pages.dev)'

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

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/

const BLOCKED_DOMAIN_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.arpa',
  '.corp',
  '.lan',
  '.intranet',
  '.invalid',
  '.onion',
  '.test',
  '.example',
  '.nip.io',
  '.sslip.io',
  '.xip.io',
  '.localtest.me',
  '.lvh.me',
  '.vcap.me',
  '.traefik.me',
]

const BLOCKED_EXACT_DOMAINS = new Set([
  'localhost',
  'nip.io',
  'sslip.io',
  'xip.io',
  'localtest.me',
  'lvh.me',
  'vcap.me',
  'traefik.me',
])

const EMBEDDED_PRIVATE_IP_RE = /(^|\.)(127[.-]0[.-]0[.-]1|169[.-]254[.-]\d+[.-]\d+|10[.-]\d+[.-]\d+[.-]\d+|192[.-]168[.-]\d+[.-]\d+|0[.-]0[.-]0[.-]0)(\.|$)/

export function extractSafeDomain(raw?: unknown): string | null {
  if (typeof raw !== 'string' || !raw) return null
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed || trimmed.length > 200) return null

  const emailMatch = trimmed.match(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,24})/i)
  let candidate = emailMatch ? emailMatch[1] : trimmed

  const urlMatch = candidate.match(/^https?:\/\/([^/?#]+)/i)
  if (urlMatch) candidate = urlMatch[1]
  candidate = candidate.split('/')[0].split(':')[0].replace(/^www\./, '')

  // If multiple words were passed (e.g. "Aramco jobs at aramco.com"), scan tokens for a valid domain
  if (candidate.includes(' ')) {
    const token = candidate.split(/\s+/).find((tok) => {
      const clean = tok.replace(/^www\./, '').replace(/[.,;:!?()[\]"']+$/g, '')
      return DOMAIN_RE.test(clean) && !IPV4_RE.test(clean)
    })
    if (!token) return null
    candidate = token.replace(/^www\./, '').replace(/[.,;:!?()[\]"']+$/g, '')
  }

  if (!DOMAIN_RE.test(candidate) || IPV4_RE.test(candidate)) return null
  if (BLOCKED_EXACT_DOMAINS.has(candidate)) return null
  if (BLOCKED_DOMAIN_SUFFIXES.some((sfx) => candidate.endsWith(sfx))) return null
  if (EMBEDDED_PRIVATE_IP_RE.test(candidate)) return null
  return candidate
}

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string> = {}, timeoutMs = 4500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': OSINT_UA, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function queryDnsRecords(name: string, type: 'MX' | 'TXT'): Promise<string[]> {
  const data = await fetchJsonWithTimeout<{ Answer?: Array<{ data?: string }> }>(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
    { accept: 'application/dns-json' },
    3500,
  )
  return (data?.Answer ?? [])
    .map((a) => String(a.data ?? '').replace(/^"|"$/g, '').trim())
    .filter(Boolean)
}

export async function inspectDomain(domain: string): Promise<DomainAuditReport> {
  const rdapPromise = fetchJsonWithTimeout<{
    events?: Array<{ eventAction?: string; eventDate?: string }>
    status?: string[]
    entities?: Array<{ vcardArray?: [string, Array<[string, Record<string, unknown>, string, unknown]>] }>
  }>(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { accept: 'application/rdap+json' }, 4500)

  const [rdap, mxRecords, txtRecords, dmarcRecords] = await Promise.all([
    rdapPromise,
    queryDnsRecords(domain, 'MX'),
    queryDnsRecords(domain, 'TXT'),
    queryDnsRecords(`_dmarc.${domain}`, 'TXT'),
  ])

  const regEvent = rdap?.events?.find((e) => e.eventAction === 'registration')?.eventDate ?? null
  const expEvent = rdap?.events?.find((e) => e.eventAction === 'expiration')?.eventDate ?? null
  let domainAgeDays: number | null = null
  if (regEvent) {
    const ms = Date.parse(regEvent)
    if (!Number.isNaN(ms)) domainAgeDays = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000))
  }

  let registrar: string | null = null
  for (const ent of rdap?.entities ?? []) {
    const fnEntry = ent.vcardArray?.[1]?.find((row) => row[0] === 'fn')
    if (fnEntry && typeof fnEntry[3] === 'string' && fnEntry[3].trim()) {
      registrar = fnEntry[3].trim()
      break
    }
  }

  const hasMx = mxRecords.length > 0
  const hasSpf = txtRecords.some((t) => t.toLowerCase().includes('v=spf1'))
  const hasDmarc = dmarcRecords.some((t) => t.toLowerCase().includes('v=dmarc1'))

  const flagsBn: string[] = []
  const flagsEn: string[] = []
  let riskScore = 0

  if (domainAgeDays !== null && domainAgeDays < 90) {
    riskScore += 55
    flagsBn.push(`ডোমেইনটি মাত্র ${domainAgeDays} দিন আগে নিবন্ধিত (নতুন ডোমেইন দিয়ে ভুয়া অফার ঝুঁকি)`)
    flagsEn.push(`Domain registered only ${domainAgeDays} days ago (fresh-domain phishing risk)`)
  } else if (domainAgeDays !== null && domainAgeDays < 365) {
    riskScore += 20
    flagsBn.push(`ডোমেইনটির বয়স ১ বছরের কম (${domainAgeDays} দিন)`)
    flagsEn.push(`Domain age under 1 year (${domainAgeDays} days)`)
  }

  if (!hasMx) {
    riskScore += 30
    flagsBn.push('কোনো বৈধ কর্পোরেট ইমেইল সার্ভার (MX) পাওয়া যায়নি')
    flagsEn.push('No valid corporate mail exchange (MX) record found')
  }
  if (!hasSpf && !hasDmarc) {
    riskScore += 20
    flagsBn.push('ইমেইল স্পুফিং সুরক্ষা (SPF/DMARC) অনুপস্থিত')
    flagsEn.push('Email anti-spoofing policies (SPF & DMARC) missing')
  }

  const riskLevel: DomainAuditReport['riskLevel'] = riskScore >= 50 ? 'HIGH' : riskScore >= 20 ? 'WARN' : 'LOW'
  return {
    domain,
    registeredAt: regEvent,
    expiresAt: expEvent,
    domainAgeDays,
    registrar,
    statuses: (rdap?.status ?? []).slice(0, 4),
    hasMx,
    mxHosts: mxRecords.slice(0, 3),
    hasSpf,
    hasDmarc,
    riskLevel,
    flagsBn,
    flagsEn,
  }
}

async function searchGleif(query: string): Promise<GleifRecord[]> {
  const isLei = /^[A-Z0-9]{20}$/i.test(query.trim())
  const url = isLei
    ? `https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(query.trim().toUpperCase())}`
    : `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(query)}&page[size]=5`

  const payload = await fetchJsonWithTimeout<{
    data?: unknown
  }>(url, { accept: 'application/vnd.api+json' }, 4500)

  const rows = Array.isArray(payload?.data)
    ? payload.data
    : payload?.data && typeof payload.data === 'object'
      ? [payload.data]
      : []

  return rows
    .slice(0, 5)
    .map((item: {
      id?: string
      attributes?: {
        entity?: {
          legalName?: { name?: string }
          status?: string
          legalAddress?: { city?: string; country?: string }
          jurisdiction?: string
        }
        registration?: { initialRegistrationDate?: string }
      }
    }) => ({
      lei: String(item.id ?? ''),
      legalName: item.attributes?.entity?.legalName?.name ?? 'Unknown Entity',
      status: item.attributes?.entity?.status ?? 'UNKNOWN',
      country: item.attributes?.entity?.legalAddress?.country ?? item.attributes?.entity?.jurisdiction ?? '',
      city: item.attributes?.entity?.legalAddress?.city ?? '',
      registeredAt: item.attributes?.registration?.initialRegistrationDate ?? null,
      verifyUrl: `https://search.gleif.org/#/record/${encodeURIComponent(String(item.id ?? ''))}`,
    }))
    .filter((r) => r.lei && r.legalName)
}

async function searchWikidataAndWiki(query: string): Promise<WikiEntityHit[]> {
  const [wd, wp] = await Promise.all([
    fetchJsonWithTimeout<{ search?: Array<{ id?: string; label?: string; description?: string; concepturi?: string }> }>(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=3`,
    ),
    fetchJsonWithTimeout<{ query?: { search?: Array<{ pageid?: number; title?: string; snippet?: string }> } }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=3`,
    ),
  ])

  const hits: WikiEntityHit[] = []
  for (const item of wd?.search ?? []) {
    if (!item.id || !item.label) continue
    hits.push({
      source: 'wikidata',
      id: item.id,
      title: item.label,
      snippet: item.description ?? 'Wikidata entity record',
      url: `https://www.wikidata.org/wiki/${encodeURIComponent(item.id)}`,
    })
  }
  for (const item of wp?.query?.search ?? []) {
    if (!item.title) continue
    const cleanSnippet = String(item.snippet ?? '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    hits.push({
      source: 'wikipedia',
      id: String(item.pageid ?? item.title),
      title: item.title,
      snippet: cleanSnippet,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
    })
  }
  return hits
}

async function searchOsmPlace(query: string): Promise<OsmPlaceHit[]> {
  const rows = await fetchJsonWithTimeout<
    Array<{ display_name?: string; type?: string; class?: string; lat?: string; lon?: string }>
  >(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=3`)

  return (rows ?? [])
    .filter((r) => r.display_name && r.lat && r.lon)
    .slice(0, 3)
    .map((r) => ({
      displayName: String(r.display_name),
      category: String(r.type || r.class || 'place'),
      lat: String(r.lat),
      lon: String(r.lon),
      mapUrl: `https://www.openstreetmap.org/?mlat=${encodeURIComponent(String(r.lat))}&mlon=${encodeURIComponent(String(r.lon))}#map=15/${encodeURIComponent(String(r.lat))}/${encodeURIComponent(String(r.lon))}`,
    }))
}

export async function runGlobalOsintSearch(rawQuery: string, explicitDomain?: string): Promise<OsintSearchResponse> {
  const started = Date.now()
  const query = rawQuery.trim().slice(0, 120)
  const checkedDomain = extractSafeDomain(explicitDomain) ?? extractSafeDomain(query)
  const entityQuery = checkedDomain && query === checkedDomain ? checkedDomain.split('.')[0] : query

  const isBmetRlCode = /^rl[- ]?\d{2,6}$/i.test(entityQuery) || /^\d{2,6}$/.test(entityQuery)

  const [domainRes, gleifRes, wikiRes, osmRes] = await Promise.allSettled([
    checkedDomain ? inspectDomain(checkedDomain) : Promise.resolve(null),
    !isBmetRlCode && entityQuery.length >= 2 ? searchGleif(entityQuery) : Promise.resolve([]),
    !isBmetRlCode && entityQuery.length >= 2 ? searchWikidataAndWiki(entityQuery) : Promise.resolve([]),
    !isBmetRlCode && entityQuery.length >= 3 ? searchOsmPlace(entityQuery) : Promise.resolve([]),
  ])

  return {
    query,
    checkedDomain,
    cached: false,
    elapsedMs: Date.now() - started,
    domainReport: domainRes.status === 'fulfilled' ? domainRes.value : null,
    gleif: gleifRes.status === 'fulfilled' ? gleifRes.value : [],
    knowledge: wikiRes.status === 'fulfilled' ? wikiRes.value : [],
    places: osmRes.status === 'fulfilled' ? osmRes.value : [],
    sourcesQueried: [
      ...(checkedDomain ? ['RDAP WHOIS', 'Cloudflare DoH DNS'] : []),
      ...(!isBmetRlCode ? ['GLEIF Global LEI', 'Wikidata', 'Wikipedia', 'OpenStreetMap Nominatim'] : []),
    ],
  }
}

export async function fetchLiveFxRates(): Promise<{
  base: 'BDT'
  source: string
  updatedAt: string
  ratesToBdt: Record<string, number>
}> {
  const fallback: Record<string, number> = {
    SAR: 32.0,
    AED: 32.7,
    QAR: 33.0,
    OMR: 311.0,
    MYR: 27.2,
    SGD: 90.0,
    EUR: 129.0,
    GBP: 152.0,
    USD: 120.0,
  }
  const data = await fetchJsonWithTimeout<{
    result?: string
    time_last_update_utc?: string
    rates?: Record<string, number>
  }>('https://open.er-api.com/v6/latest/USD', {}, 4500)

  const usdBdt = data?.rates?.BDT
  if (data?.result === 'success' && typeof usdBdt === 'number' && usdBdt > 0) {
    const ratesToBdt: Record<string, number> = { USD: Number(usdBdt.toFixed(2)) }
    for (const code of ['SAR', 'AED', 'QAR', 'OMR', 'MYR', 'SGD', 'EUR', 'GBP']) {
      const perUsd = data.rates?.[code]
      ratesToBdt[code] =
        typeof perUsd === 'number' && perUsd > 0 ? Number((usdBdt / perUsd).toFixed(2)) : fallback[code]
    }
    return {
      base: 'BDT',
      source: 'open.er-api.com (live)',
      updatedAt: data.time_last_update_utc ?? new Date().toISOString(),
      ratesToBdt,
    }
  }

  return {
    base: 'BDT',
    source: 'fallback',
    updatedAt: new Date().toISOString(),
    ratesToBdt: fallback,
  }
}

export async function fetchWorldBankMacro(countryCode: string): Promise<{
  countryCode: string
  countryName: string
  gdpPerCapitaUsd: number | null
  remittancePctGdp: number | null
  year: string | null
  source: string
}> {
  const clean = countryCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'BGD'
  const [gdpData, remData] = await Promise.all([
    fetchJsonWithTimeout<[unknown, Array<{ country?: { value?: string }; date?: string; value?: number | null }>]>(
      `https://api.worldbank.org/v2/country/${clean}/indicator/NY.GDP.PCAP.CD?format=json&mrv=1`,
    ),
    fetchJsonWithTimeout<[unknown, Array<{ country?: { value?: string }; date?: string; value?: number | null }>]>(
      `https://api.worldbank.org/v2/country/${clean}/indicator/BX.TRF.PWKR.DT.GD.ZS?format=json&mrv=1`,
    ),
  ])

  const gdpRow = Array.isArray(gdpData?.[1]) ? gdpData[1][0] : undefined
  const remRow = Array.isArray(remData?.[1]) ? remData[1][0] : undefined
  return {
    countryCode: clean,
    countryName: gdpRow?.country?.value ?? remRow?.country?.value ?? clean,
    gdpPerCapitaUsd: typeof gdpRow?.value === 'number' ? Number(gdpRow.value.toFixed(0)) : null,
    remittancePctGdp: typeof remRow?.value === 'number' ? Number(remRow.value.toFixed(2)) : null,
    year: gdpRow?.date ?? remRow?.date ?? null,
    source: 'World Bank Open Data',
  }
}

export interface UrlCheckReport {
  inputUrl: string
  hostname: string
  protocol: 'http:' | 'https:'
  verdict: 'OFFICIAL' | 'CAUTION' | 'HIGH_RISK'
  isOfficialPortal: boolean
  isShortener: boolean
  isLookalike: boolean
  hasUserinfoSpoof: boolean
  hasPunycode: boolean
  domainReport: DomainAuditReport | null
  reasonsBn: string[]
  reasonsEn: string[]
}

const OFFICIAL_PORTALS = [
  'bmet.gov.bd',
  'probashi.gov.bd',
  'mofa.gov.sa',
  'visa.mofa.gov.sa',
  'qiwa.sa',
  'musaned.com.sa',
  'absher.sa',
  'icp.gov.ae',
  'mohre.gov.ae',
  'gdrfad.gov.ae',
  'moi.gov.qa',
  'adlsa.gov.qa',
  'imi.gov.my',
  'mom.gov.sg',
]

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'cutt.ly',
  'shorturl.at',
  'is.gd',
  'ow.ly',
  'goo.gl',
  'tiny.cc',
])

const LOOKALIKE_KEYWORDS = ['mofa', 'qiwa', 'bmet', 'musaned', 'absher', 'mohre', 'mom-sg', 'imi-my', 'enjaz', 'evisa', 'visa-check']

export async function checkSuspiciousUrl(rawUrl: string): Promise<UrlCheckReport | { error: string }> {
  const trimmed = rawUrl.trim()
  if (!trimmed || trimmed.length > 512) return { error: 'Invalid or oversized URL' }

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let parsed: URL
  try {
    parsed = new URL(normalized)
  } catch {
    return { error: 'Malformed URL' }
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { error: 'Only http and https URLs are supported' }
  }

  const hasUserinfoSpoof = Boolean(parsed.username || parsed.password)
  const hostname = extractSafeDomain(parsed.hostname)
  if (!hostname) {
    return { error: 'Private, local, or invalid IP/hostname blocked by SSRF policy' }
  }

  const isOfficialPortal = OFFICIAL_PORTALS.some((p) => hostname === p || hostname.endsWith(`.${p}`))
  const isShortener = URL_SHORTENERS.has(hostname)
  const hasPunycode = hostname.includes('xn--')
  const isLookalike =
    !isOfficialPortal &&
    LOOKALIKE_KEYWORDS.some((kw) => hostname.includes(kw))

  const domainReport = await inspectDomain(hostname)
  const reasonsBn: string[] = []
  const reasonsEn: string[] = []

  if (isOfficialPortal) {
    reasonsBn.push(`অফিশিয়াল সরকারি/ভিসা পোর্টাল (${hostname}) নিশ্চিত হয়েছে।`)
    reasonsEn.push(`Verified official government/visa portal (${hostname}).`)
  }
  if (parsed.protocol === 'http:') {
    reasonsBn.push('HTTPS এনক্রিপশন নেই (HTTP অরক্ষিত লিংক)।')
    reasonsEn.push('Unencrypted HTTP link without TLS.')
  }
  if (hasUserinfoSpoof) {
    reasonsBn.push('URL-এ `@` ব্যবহার করে আসল ডোমেইন লুকানোর চেষ্টা (Phishing কৌশল)!')
    reasonsEn.push('Credential `@` prefix detected - classic URL spoofing phishing trick!')
  }
  if (hasPunycode) {
    reasonsBn.push('Punycode (xn--) ডোমেইন - ভুয়া বর্ণ ব্যবহার করে নকল সাইট হতে পারে।')
    reasonsEn.push('Punycode (xn--) IDN domain - potential homograph spoofing.')
  }
  if (isShortener) {
    reasonsBn.push('শর্টনার লিংক (bit.ly/tinyurl) - আসল গন্তব্য গোপন করা হয়েছে।')
    reasonsEn.push('URL shortener hides final destination - never enter passport data.')
  }
  if (isLookalike) {
    reasonsBn.push(`সরকারি পোর্টালের নামের মতো নকল ডোমেইন (${hostname}) - ফিশিং ঝুঁকি অত্যন্ত বেশি!`)
    reasonsEn.push(`Lookalike domain mimicking official visa/labor portal (${hostname}) - high phishing risk!`)
  }
  if (domainReport && !isOfficialPortal) {
    reasonsBn.push(...domainReport.flagsBn)
    reasonsEn.push(...domainReport.flagsEn)
  }

  let verdict: UrlCheckReport['verdict'] = 'CAUTION'
  if (
    hasUserinfoSpoof ||
    hasPunycode ||
    isLookalike ||
    (!isOfficialPortal && domainReport?.riskLevel === 'HIGH')
  ) {
    verdict = 'HIGH_RISK'
  } else if (isOfficialPortal && parsed.protocol === 'https:') {
    verdict = 'OFFICIAL'
  } else if (isShortener || parsed.protocol === 'http:' || domainReport?.riskLevel === 'WARN') {
    verdict = 'CAUTION'
  }

  return {
    inputUrl: parsed.toString(),
    hostname,
    protocol: parsed.protocol,
    verdict,
    isOfficialPortal,
    isShortener,
    isLookalike,
    hasUserinfoSpoof,
    hasPunycode,
    domainReport,
    reasonsBn,
    reasonsEn,
  }
}
