import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { applyDirectHireJob, fetchDirectHireJobs, type DirectHireJobRow, type DirectJobApplyResult } from '../lib/api'

export default function Jobs() {
  const { user } = useAuth()
  const { bi, lang } = usePrefs()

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
        skillScore: Number(skillScore) || 75,
      })
      setAppliedMap((prev) => ({ ...prev, [jobId]: res }))
    } catch {
      setErr(bi('আবেদন পাঠানো যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।', 'Could not submit application, please retry.'))
    } finally {
      setApplyingId(null)
    }
  }

  return (
    <div className="min-h-screen bg-mist">
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-xs sm:p-8">
          <span className="font-latin inline-flex rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
            ILO C181 ZERO-FEE DIRECT-HIRE MARKETPLACE
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold text-ink sm:text-3xl">
            {lang === 'bn' ? 'জিরো-ফি সরাসরি বিদেশি চাকরি (দালালমুক্ত পোর্টাল)' : 'Zero-Fee Employer-Pays Direct-Hire Marketplace'}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-ink/70">
            {bi(
              'আন্তর্জাতিক শ্রম আইন (ILO C181) অনুযায়ী প্রতিটি পদের সকল অভিবাসন খরচ ও বিমান ভাড়া নিয়োগকর্তা বহন করবে। কোনো দালাল বা মধ্যস্থতাকারীকে ৳১-ও দেবেন না।',
              'Every employer listed here locks a recruitment escrow bond and pays 100% of visa, medical, and flight costs under ILO Convention No. 181.',
            )}
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="min-h-[44px] rounded-xl border border-line px-3 text-xs font-bold"
            >
              <option value="ALL">{bi(`সব দেশ (${totalOpenings} শূন্যপদ)`, `All Countries (${totalOpenings} openings)`)}</option>
              <option value="Saudi Arabia">Saudi Arabia</option>
              <option value="UAE">UAE</option>
              <option value="Qatar">Qatar</option>
              <option value="Malaysia">Malaysia</option>
              <option value="Japan">Japan</option>
              <option value="South Korea">South Korea</option>
            </select>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bi('পেশা বা শহর খুঁজুন (যেমন: Driver, AC)...', 'Search trade or city (e.g. Driver, AC)...')}
              className="min-h-[44px] rounded-xl border border-line px-3.5 text-xs outline-none focus:border-brand sm:col-span-2"
            />
            <label className="flex items-center gap-2 rounded-xl border border-line bg-[var(--color-surface-2)]/60 px-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={passportReady}
                onChange={(e) => setPassportReady(e.target.checked)}
                className="h-4 w-4 accent-[#0E8F5B]"
              />
              {bi('MRZ পাসপোর্ট প্রস্তুত', 'MRZ Passport Ready')}
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink/70">
            <span>{bi('আপনার দক্ষতা / ইন্টারভিউ স্কোর (%):', 'Your Skill / Academy Score (%):')}</span>
            <input
              type="number"
              min={40}
              max={100}
              value={skillScore}
              onChange={(e) => setSkillScore(e.target.value)}
              className="w-20 rounded-lg border border-line px-2.5 py-1 font-latin font-bold text-ink"
            />
            <Link to="/laws" className="font-bold text-brand hover:underline">
              {bi('দক্ষতা যাচাই করুন (ইন্টারভিউ ও একাডেমি)', 'Verify Skill in Interview & Academy')}
            </Link>
          </div>
        </div>

        {err && <div className="mt-4 rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger">{err}</div>}

        {loading ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-48 animate-pulse rounded-2xl border border-line bg-white" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-line bg-white p-10 text-center text-sm text-ink/60">
            {bi('এই ফিল্টারে কোনো পদ পাওয়া যায়নি।', 'No matching direct-hire roles found.')}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {jobs.map((job) => {
              const receipt = appliedMap[job.id]
              return (
                <article key={job.id} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-6 shadow-xs transition hover:border-brand/40">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-latin inline-block rounded-full bg-safe/15 px-2.5 py-0.5 text-[10px] font-extrabold text-safe">
                          WORKER FEE: BDT 0 · ESCROW BONDED
                        </span>
                        <h2 className="mt-2 text-lg font-extrabold text-ink">{job.trade}</h2>
                        <div className="text-xs font-semibold text-ink/70">
                          {job.employer} · {job.city}, {job.country}
                        </div>
                      </div>
                      <span className="font-latin rounded-xl border border-brand/25 bg-brand/5 px-2.5 py-1 text-[11px] font-bold text-brand">
                        {job.openSlots} Slots
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-[var(--color-surface-2)]/70 p-3.5 text-xs">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-ink/55">{bi('মাসিক বেতন', 'Monthly Salary')}</div>
                        <div className="font-latin text-base font-extrabold text-brand">
                          {job.salaryAmount.toLocaleString('en-US')} {job.currency}
                        </div>
                        <div className="font-latin text-[10px] text-ink/65">
                          ~৳{job.estimatedBdtMonthly.toLocaleString('en-US')}/mo
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-ink/55">{bi('নিবন্ধন ও ভেরিফিকেশন', 'Employer Registry')}</div>
                        <div className="font-latin text-xs font-bold text-ink">{job.employerCrOrLei}</div>
                        <div className="font-latin text-[10px] text-safe">Verified Partner: {job.verifiedBadgeId}</div>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-ink/75">
                      <strong className="text-ink">{bi('সুবিধাদি:', 'Included Benefits:')}</strong> {job.housingAndFood}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-line pt-4">
                    {receipt ? (
                      <div className="rounded-xl border border-safe/35 bg-safe/10 p-3 text-xs">
                        <div className="font-latin font-extrabold text-safe">
                          {receipt.applicationId} · Match: {receipt.matchScore}% · Fee: BDT {receipt.workerFeeBdt}
                        </div>
                        <p className="mt-1 font-semibold text-ink">{bi(receipt.messageBn, receipt.messageEn)}</p>
                      </div>
                    ) : user ? (
                      <button
                        type="button"
                        disabled={applyingId === job.id}
                        onClick={() => void applyNow(job.id)}
                        className="min-h-[44px] w-full rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
                      >
                        {applyingId === job.id ? bi('আবেদন পাঠানো হচ্ছে...', 'Submitting Application...') : bi('১-ক্লিক জিরো-ফি সরাসরি আবেদন করুন', 'Apply Direct (Zero Broker Fee)')}
                      </button>
                    ) : (
                      <Link
                        to="/login?next=/jobs"
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-brand/35 bg-brand/5 px-4 py-2.5 text-xs font-bold text-brand hover:bg-brand/10"
                      >
                        {bi('সরাসরি আবেদন করতে লগইন করুন', 'Sign In to Apply Zero-Fee')}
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
