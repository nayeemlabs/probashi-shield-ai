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
  const { bi } = usePrefs()

  if (loading) {
    return (
      <div className="mt-4 rounded-2xl border border-brand/20 bg-white p-5">
        <div className="flex items-center gap-2 text-xs font-bold text-brand">
          <span className="inline-block h-2.5 w-2.5 animate-ping rounded-full bg-brand" />
          {bi('লাইভ ওপেন-সোর্স রেজিস্ট্রি অনুসন্ধান চলছে (GLEIF · RDAP · DNS · Wikidata · OSM)…', 'Querying live open-source registries (GLEIF · RDAP · DNS · Wikidata · OSM)…')}
        </div>
      </div>
    )
  }

  if (!result) return null

  const hasAny = Boolean(
    result.domainReport || result.gleif.length > 0 || result.knowledge.length > 0 || result.places.length > 0,
  )

  return (
    <section className="mt-6 rounded-2xl border border-brand/25 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <span className="font-latin rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-brand">
            LIVE OPEN-SOURCE OSINT VERIFICATION
          </span>
          <h2 className="mt-1.5 text-lg font-bold text-ink">
            {bi(`“${result.query}” - রিয়েল-টাইম পাবলিক রেজিস্ট্রি ফলাফল`, `Live Public Registry Results for “${result.query}”`)}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-latin text-[11px] text-ink/60">
          <span className="rounded-md bg-[var(--color-surface-2)] px-2 py-1 font-semibold">
            {result.elapsedMs}ms {result.cached ? '· KV Cache' : '· Live Fetch'}
          </span>
          <span>({result.sourcesQueried.length} sources)</span>
        </div>
      </div>

      {!hasAny && (
        <p className="mt-4 text-xs text-ink/65">
          {bi(
            'সরাসরি কোনো পাবলিক কোম্পানি বা ডোমেইন রেকর্ড পাওয়া যায়নি। আসল কোম্পানির নাম (যেমন Qatar Airways) বা ডোমেইন (যেমন aramco.com) দিয়ে খুঁজুন।',
            'No matching public registry record found. Try an international company name (e.g. Qatar Airways) or official domain (e.g. aramco.com).',
          )}
        </p>
      )}

      {/* Domain & Email Spoofing Forensics */}
      {result.domainReport && (
        <div className={`mt-4 rounded-xl border p-4 ${
          result.domainReport.riskLevel === 'HIGH'
            ? 'border-danger/30 bg-danger/5'
            : result.domainReport.riskLevel === 'WARN'
              ? 'border-warn/30 bg-warn/5'
              : 'border-safe/30 bg-safe/5'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-latin text-[10px] font-bold uppercase tracking-wider text-ink/60">
                RDAP WHOIS + CLOUDFLARE DNS FORENSICS
              </span>
              <h3 className="font-latin text-base font-extrabold text-ink">{result.domainReport.domain}</h3>
            </div>
            <span className={`font-latin rounded-full px-3 py-1 text-xs font-extrabold ${
              result.domainReport.riskLevel === 'HIGH'
                ? 'bg-danger text-white'
                : result.domainReport.riskLevel === 'WARN'
                  ? 'bg-warn text-white'
                  : 'bg-safe text-white'
            }`}>
              DOMAIN RISK: {result.domainReport.riskLevel}
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 font-latin text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-white/80 p-2.5 border border-line">
              <div className="text-[10px] text-ink/55">Domain Age</div>
              <div className="font-bold text-ink">
                {result.domainReport.domainAgeDays !== null
                  ? `${result.domainReport.domainAgeDays.toLocaleString('en-US')} days`
                  : 'Unknown'}
              </div>
            </div>
            <div className="rounded-lg bg-white/80 p-2.5 border border-line">
              <div className="text-[10px] text-ink/55">Registrar</div>
              <div className="truncate font-bold text-ink">{result.domainReport.registrar || 'Protected / N/A'}</div>
            </div>
            <div className="rounded-lg bg-white/80 p-2.5 border border-line">
              <div className="text-[10px] text-ink/55">Mail Servers (MX)</div>
              <div className={`font-bold ${result.domainReport.hasMx ? 'text-safe' : 'text-danger'}`}>
                {result.domainReport.hasMx ? `Active (${result.domainReport.mxHosts.length})` : 'Missing'}
              </div>
            </div>
            <div className="rounded-lg bg-white/80 p-2.5 border border-line">
              <div className="text-[10px] text-ink/55">Anti-Spoof (SPF/DMARC)</div>
              <div className="font-bold text-ink">
                SPF {result.domainReport.hasSpf ? 'Pass' : 'Missing'} · DMARC {result.domainReport.hasDmarc ? 'Pass' : 'Missing'}
              </div>
            </div>
          </div>

          {result.domainReport.flagsBn.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs font-medium text-danger">
              {(bi('bn', 'en') === 'bn' ? result.domainReport.flagsBn : result.domainReport.flagsEn).map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* GLEIF Global Legal Entities */}
      {result.gleif.length > 0 && (
        <div className="mt-4">
          <h3 className="font-latin text-xs font-extrabold uppercase tracking-wider text-brand">
            GLEIF Global Legal Entity Identifier ({result.gleif.length})
          </h3>
          <div className={`mt-2 grid gap-3 ${compact ? 'sm:grid-cols-2' : 'md:grid-cols-2'}`}>
            {result.gleif.slice(0, compact ? 2 : 5).map((g) => (
              <a
                key={g.lei}
                href={g.verifyUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-start justify-between gap-3 rounded-xl border border-line bg-[var(--color-surface-2)]/60 p-3.5 transition hover:border-brand/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-ink">{g.legalName}</div>
                  <div className="mt-0.5 font-latin text-[11px] text-ink/60">
                    LEI: {g.lei} · {[g.city, g.country].filter(Boolean).join(', ')}
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-latin text-[10px] font-bold ${
                  g.status === 'ACTIVE' ? 'bg-safe/15 text-safe' : 'bg-warn/15 text-warn'
                }`}>
                  {g.status}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Wikidata & Wikipedia Knowledge + OSM Places */}
      {!compact && (result.knowledge.length > 0 || result.places.length > 0) && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {result.knowledge.length > 0 && (
            <div>
              <h3 className="font-latin text-xs font-extrabold uppercase tracking-wider text-ink/70">
                Wikidata &amp; Wikipedia Entities
              </h3>
              <div className="mt-2 space-y-2">
                {result.knowledge.slice(0, 4).map((k) => (
                  <a
                    key={`${k.source}-${k.id}`}
                    href={k.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-line p-3 transition hover:border-brand/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">{k.title}</span>
                      <span className="font-latin rounded bg-[var(--color-surface-2)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand">
                        {k.source}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-ink/65">{k.snippet}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {result.places.length > 0 && (
            <div>
              <h3 className="font-latin text-xs font-extrabold uppercase tracking-wider text-ink/70">
                OpenStreetMap Physical Locations
              </h3>
              <div className="mt-2 space-y-2">
                {result.places.map((p) => (
                  <a
                    key={`${p.lat}-${p.lon}`}
                    href={p.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-line p-3 transition hover:border-safe/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="line-clamp-2 text-xs font-bold text-ink">{p.displayName}</span>
                      <span className="font-latin shrink-0 rounded bg-safe/10 px-2 py-0.5 text-[10px] font-bold text-safe">
                        MAP
                      </span>
                    </div>
                    <div className="mt-1 font-latin text-[10px] text-ink/50">
                      Type: {p.category} · {Number(p.lat).toFixed(4)}, {Number(p.lon).toFixed(4)}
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
