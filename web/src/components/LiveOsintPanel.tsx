import { usePrefs } from '../lib/prefs'
import type { OsintSearchResponse } from '../lib/api'

export function LiveOsintPanel({
  result,
  loading = false,
  compact = false,
}: {
  result: OsintSearchResponse | null
  loading?: boolean
  compact?: boolean
}) {
  const { bi, digits, fmtNum } = usePrefs()

  if (loading) {
    return (
      <div role="status" className="mt-5 border border-rule bg-paper-2 p-4 text-sm text-ink-2">
        {bi('পাবলিক রেজিস্ট্রি ও ডোমেইন তথ্য যাচাই চলছে (GLEIF, RDAP, DNS, Wikidata, OSM)…', 'Checking public registries and domain records (GLEIF, RDAP, DNS, Wikidata, OSM)…')}
      </div>
    )
  }

  if (!result) return null

  const hasAny = Boolean(
    result.domainReport || result.gleif.length > 0 || result.knowledge.length > 0 || result.places.length > 0,
  )

  return (
    <section className="mt-6 border border-ink bg-paper p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule pb-3">
        <div>
          <h3 className="text-xl text-ink">
            {bi(`“${result.query}” যাচাই ফলাফল`, `Registry results for “${result.query}”`)}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono-fig text-xs text-muted">
          <span>{digits(result.elapsedMs)} {bi('মিলি-সেকেন্ড', 'ms')}</span>
          <span>{result.cached ? bi('KV ক্যাশ', 'KV cache') : bi('লাইভ যাচাই', 'Live fetch')}</span>
          <span>{digits(result.sourcesQueried.length)} {bi('উৎস', 'sources')}</span>
        </div>
      </div>

      {!hasAny && (
        <p className="mt-4 text-sm text-ink-2">
          {bi(
            'সরাসরি কোনো পাবলিক কোম্পানি বা ডোমেইন রেকর্ড পাওয়া যায়নি। আসল কোম্পানির নাম (যেমন Qatar Airways) বা ডোমেইন (যেমন aramco.com) দিয়ে খুঁজুন।',
            'No matching public registry record found. Try an international company name (such as Qatar Airways) or official domain (such as aramco.com).',
          )}
        </p>
      )}

      {result.domainReport && (
        <div className="mt-5 border border-rule bg-paper-2 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
            <div>
              <div className="text-xs text-muted">
                {bi('ডোমেইন ও ইমেইল নিরাপত্তা যাচাই', 'RDAP WHOIS and DNS verification')}
              </div>
              <div className="font-mono-fig mt-0.5 text-base font-medium text-ink">
                {result.domainReport.domain}
              </div>
            </div>
            <span
              className={`border px-2.5 py-1 font-mono-fig text-xs font-medium ${
                result.domainReport.riskLevel === 'HIGH'
                  ? 'border-danger text-danger'
                  : result.domainReport.riskLevel === 'WARN'
                    ? 'border-warn text-warn'
                    : 'border-safe text-safe'
              }`}
            >
              {bi('ঝুঁকি:', 'Risk:')} {result.domainReport.riskLevel}
            </span>
          </div>

          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-4">
            <div className="border-t border-rule pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 first:border-0 first:pl-0">
              <dt className="text-xs text-muted">{bi('ডোমেইনের বয়স', 'Domain age')}</dt>
              <dd className="font-mono-fig mt-1 text-sm font-medium text-ink">
                {result.domainReport.domainAgeDays !== null
                  ? `${fmtNum(result.domainReport.domainAgeDays)} ${bi('দিন', 'days')}`
                  : bi('অজানা', 'Unknown')}
              </dd>
            </div>
            <div className="border-t border-rule pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
              <dt className="text-xs text-muted">{bi('রেজিস্ট্রার', 'Registrar')}</dt>
              <dd className="mt-1 truncate text-sm font-medium text-ink">
                {result.domainReport.registrar || 'Protected / N/A'}
              </dd>
            </div>
            <div className="border-t border-rule pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
              <dt className="text-xs text-muted">{bi('মেইল সার্ভার (MX)', 'Mail servers (MX)')}</dt>
              <dd className={`mt-1 text-sm font-medium ${result.domainReport.hasMx ? 'text-safe' : 'text-danger'}`}>
                {result.domainReport.hasMx
                  ? bi(`সক্রিয় (${digits(result.domainReport.mxHosts.length)})`, `Active (${result.domainReport.mxHosts.length})`)
                  : bi('অনুপস্থিত', 'Missing')}
              </dd>
            </div>
            <div className="border-t border-rule pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
              <dt className="text-xs text-muted">{bi('ইমেইল সুরক্ষা', 'SPF / DMARC')}</dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                SPF {result.domainReport.hasSpf ? 'Pass' : 'Missing'}, DMARC {result.domainReport.hasDmarc ? 'Pass' : 'Missing'}
              </dd>
            </div>
          </dl>

          {result.domainReport.flagsBn.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-rule pt-3 text-xs text-danger">
              {(bi('bn', 'en') === 'bn' ? result.domainReport.flagsBn : result.domainReport.flagsEn).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {result.gleif.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-xs font-medium text-muted">
            {bi(`গ্লোবাল কোম্পানি রেজিস্ট্রি (GLEIF, ${result.gleif.length})`, `Global Legal Entity Identifier (${result.gleif.length})`)}
          </div>
          <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2' : 'md:grid-cols-2'}`}>
            {result.gleif.slice(0, compact ? 2 : 5).map((g) => (
              <a
                key={g.lei}
                href={g.verifyUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-start justify-between gap-3 border border-rule bg-paper-2 p-3.5 no-underline transition-colors hover:border-ink"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-ink">{g.legalName}</div>
                  <div className="font-mono-fig mt-1 text-xs text-muted">
                    LEI {g.lei}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-2">
                    {[g.city, g.country].filter(Boolean).join(', ')}
                  </div>
                </div>
                <span
                  className={`shrink-0 border px-2 py-0.5 font-mono-fig text-xs ${
                    g.status === 'ACTIVE' ? 'border-safe text-safe' : 'border-warn text-warn'
                  }`}
                >
                  {g.status}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {!compact && (result.knowledge.length > 0 || result.places.length > 0) && (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {result.knowledge.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-medium text-muted">
                {bi('পাবলিক তথ্যকোষ (Wikidata ও Wikipedia)', 'Wikidata and Wikipedia entries')}
              </div>
              <div className="divide-y divide-rule border border-rule">
                {result.knowledge.slice(0, 4).map((k) => (
                  <a
                    key={`${k.source}-${k.id}`}
                    href={k.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block p-3.5 no-underline transition-colors hover:bg-paper-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-ink">{k.title}</span>
                      <span className="font-mono-fig text-xs text-accent">{k.source}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-2">{k.snippet}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {result.places.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-medium text-muted">
                {bi('ভৌগোলিক ঠিকানা (OpenStreetMap)', 'OpenStreetMap locations')}
              </div>
              <div className="divide-y divide-rule border border-rule">
                {result.places.map((p) => (
                  <a
                    key={`${p.lat}-${p.lon}`}
                    href={p.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block p-3.5 no-underline transition-colors hover:bg-paper-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="line-clamp-2 text-sm font-medium text-ink">{p.displayName}</span>
                      <span className="shrink-0 text-xs font-medium text-accent">
                        {bi('মানচিত্র', 'Map')}
                      </span>
                    </div>
                    <div className="font-mono-fig mt-1 text-xs text-muted">
                      {p.category}, {Number(p.lat).toFixed(4)}, {Number(p.lon).toFixed(4)}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
