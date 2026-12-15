import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { parseLocaleNumber, toEnDigits, usePrefs } from '../lib/prefs'
import { applyDirectHireJob, fetchDirectHireJobs, type DirectHireJobRow, type DirectJobApplyResult } from '../lib/api'

export default function Jobs() {
  const { user } = useAuth()
  const { bi, lang, digits, fmtNum } = usePrefs()

  const [country, setCountry] = useState('ALL')
  const [search, setSearch] = useState('')
  const [jobs, setJobs] = useState<DirectHireJobRow[]>([])
  const [totalOpenings, setTotalOpenings] = useState(0)
  const [loading, setLoading] = useState(true)
  const [skillScore, setSkillScore] = useState('82')
  const [passportReady, setPassportReady] = useState(true)
  const [applyingId, setApplyingId] = useState<string | null>(null)
  const [appliedMap, setAppliedMap] = useState<Record<string, DirectJobApplyResult>>({})
  const [err, setErr] = useState('')

  useEffect(() => {
    let cancel = false
    async function load() {
      setLoading(true)
      try {
        const res = await fetchDirectHireJobs(country, search)
        if (!cancel) {
          setJobs(res.jobs)
          setTotalOpenings(res.totalOpenings)
        }
      } catch {
        if (!cancel) setErr(bi('চাকরির তালিকা লোড করা যায়নি।', 'Could not load verified direct-hire jobs.'))
      } finally {
        if (!cancel) setLoading(false)
      }
    }
    void load()
    return () => { cancel = true }
  }, [country, search, bi])

  async function applyNow(jobId: string) {
    if (!user) return
    setApplyingId(jobId)
    setErr('')
    try {
      const res = await applyDirectHireJob({
        jobId,
        applicantName: user.displayName || user.email || 'Worker',
        passportReady,
        skillScore: parseLocaleNumber(skillScore) || 75,
      })
      setAppliedMap((prev) => ({ ...prev, [jobId]: res }))
    } catch {
      setErr(bi('আবেদন পাঠানো যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।', 'Could not submit application, please retry.'))
    } finally {
      setApplyingId(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 py-12 sm:py-16">
        <div className="border-b border-rule pb-8">
          <h1 className="font-display text-ink">
            {lang === 'bn' ? 'দালাল ছাড়া সরাসরি বিদেশি চাকরি' : 'Zero-fee direct foreign jobs'}
          </h1>
          <p className="lead mt-4 text-ink-2">
            {bi(
              'এখানে থাকা প্রতিটি চাকরির ভিসা, মেডিকেল ও বিমান টিকিটের খরচ নিয়োগকারী কোম্পানি নিজে দেয়। কাউকে কোনো টাকা দেবেন না।',
              'Every employer listed below covers visa, medical, and flight ticket expenses under the Employer Pays Principle.',
            )}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <select
              aria-label={bi('দেশ বাছাই করুন', 'Filter jobs by country')}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="field text-sm"
            >
              <option value="ALL">{bi(`সব দেশ (${digits(totalOpenings)}টি খালি পদ)`, `All countries (${totalOpenings} openings)`)}</option>
              <option value="Saudi Arabia">{bi('সৌদি আরব', 'Saudi Arabia')}</option>
              <option value="UAE">{bi('দুবাই / UAE', 'UAE')}</option>
              <option value="Qatar">{bi('কাতার', 'Qatar')}</option>
              <option value="Malaysia">{bi('মালয়েশিয়া', 'Malaysia')}</option>
              <option value="Japan">{bi('জাপান', 'Japan')}</option>
              <option value="South Korea">{bi('দক্ষিণ কোরিয়া', 'South Korea')}</option>
            </select>
            <input
              type="search"
              aria-label={bi('কাজের নাম খুঁজুন', 'Search job trade')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('কাজের নাম লিখুন (Driver, AC, Cleaner)…', 'Search trade (Driver, AC, Cleaner)…')}
              className="field text-sm sm:col-span-2"
            />
          </div>

          <details className="mt-4 border border-rule bg-paper-2 px-4 py-3 text-xs text-ink-2">
            <summary className="cursor-pointer font-medium text-ink">
              {bi('পাসপোর্ট ও দক্ষতা তথ্য যুক্ত করুন (ঐচ্ছিক)', 'Add passport and skill readiness (optional)')}
            </summary>
            <div className="mt-3 flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 font-medium text-ink">
                <input
                  type="checkbox"
                  checked={passportReady}
                  onChange={(e) => setPassportReady(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                {bi('পাসপোর্ট তৈরি আছে', 'Passport ready')}
              </label>
              <label className="flex items-center gap-2">
                <span>{bi('দক্ষতা স্কোর (%)', 'Skill score (%)')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={digits(skillScore)}
                  onChange={(e) => setSkillScore(toEnDigits(e.target.value).replace(/[^\d]/g, '').slice(0, 3))}
                  className="field font-mono-fig min-h-[38px] w-24 px-2.5 text-xs"
                />
              </label>
              <Link to="/laws" className="link-signal font-medium">
                {bi('ইন্টারভিউ অনুশীলন করুন', 'Practice interview')}
              </Link>
            </div>
          </details>
        </div>

        {err && (
          <div role="alert" className="mt-6 border border-danger bg-paper-2 p-4 text-sm text-danger">
            {err}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-52 border border-rule bg-paper-2" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="mt-8 border border-rule bg-paper-2 p-10 text-center text-sm text-muted">
            {bi('এই ফিল্টারে কোনো পদ পাওয়া যায়নি।', 'No matching direct-hire roles found.')}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {jobs.map((job) => {
              const receipt = appliedMap[job.id]
              return (
                <article key={job.id} className="flex flex-col justify-between border border-rule bg-paper p-6 transition-colors hover:border-ink">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
                      <div>
                        <div className="text-xs font-medium text-safe">
                          {bi('শ্রমিকের খরচ: ০ টাকা (কোম্পানি দেবে)', 'Worker cost: BDT 0 (employer pays)')}
                        </div>
                        <h2 className="mt-1 text-2xl text-ink">{job.trade}</h2>
                        <div className="mt-1 text-sm text-ink-2">
                          {job.employer}, {job.city}, {job.country}
                        </div>
                      </div>
                      <span className="font-mono-fig border border-rule bg-paper-2 px-2.5 py-1 text-xs text-ink">
                        {digits(job.openSlots)} {bi('পদ', 'slots')}
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-4 bg-paper-2 p-4 text-xs">
                      <div>
                        <dt className="text-muted">{bi('মাসিক বেতন', 'Monthly salary')}</dt>
                        <dd className="font-mono-fig mt-1 text-base font-medium text-ink">
                          {fmtNum(job.salaryAmount)} {job.currency}
                        </dd>
                        <dd className="font-mono-fig mt-0.5 text-muted">
                          {bi(`প্রায় ৳${fmtNum(job.estimatedBdtMonthly)}/মাস`, `~BDT ${fmtNum(job.estimatedBdtMonthly)}/mo`)}
                        </dd>
                      </div>
                      <div className="border-l border-rule pl-4">
                        <dt className="text-muted">{bi('নিয়োগকারী রেজিস্ট্রি', 'Employer registry')}</dt>
                        <dd className="font-mono-fig mt-1 text-xs font-medium text-ink">{job.employerCrOrLei}</dd>
                        <dd className="mt-0.5 text-safe">Badge: {job.verifiedBadgeId}</dd>
                      </div>
                    </dl>

                    <p className="mt-4 text-sm text-ink-2">
                      <span className="font-medium text-ink">{bi('সুবিধাদি: ', 'Benefits: ')}</span>
                      {job.housingAndFood}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-rule pt-4">
                    {receipt ? (
                      <div role="status" className="border border-safe bg-paper-2 p-3.5 text-xs">
                        <div className="font-mono-fig font-medium text-safe">
                          {receipt.applicationId}, Match {receipt.matchScore}%, Fee BDT {receipt.workerFeeBdt}
                        </div>
                        <p className="mt-1 text-ink">{bi(receipt.messageBn, receipt.messageEn)}</p>
                      </div>
                    ) : user ? (
                      <button
                        type="button"
                        disabled={applyingId === job.id}
                        onClick={() => void applyNow(job.id)}
                        className="btn btn--secondary w-full"
                      >
                        {applyingId === job.id ? bi('আবেদন পাঠানো হচ্ছে…', 'Submitting…') : bi('জিরো-ফি সরাসরি আবেদন করুন', 'Apply directly (zero fee)')}
                      </button>
                    ) : (
                      <Link to="/login?next=/jobs" className="btn btn--secondary w-full">
                        {bi('আবেদন করতে লগইন করুন', 'Sign in to apply')}
                      </Link>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
