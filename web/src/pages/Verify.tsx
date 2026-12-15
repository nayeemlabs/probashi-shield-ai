import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { verifyPublicCredential, type PublicVerifyResult } from '../lib/api'

const SAMPLES = [
  { labelBn: 'BMET এজেন্সি (RL-1428)', labelEn: 'BMET agency (RL-1428)', code: 'RL-1428' },
  { labelBn: 'স্মার্ট এসক্রো (ESC-2026)', labelEn: 'Smart escrow (ESC-2026)', code: 'ESC-2026-A1B2C3D499' },
  { labelBn: 'EU CSDDD সার্টিফিকেট', labelEn: 'EU CSDDD certificate', code: 'CSDDD-2026-99AABBCC11' },
  { labelBn: 'W3C ডিজিটাল ওয়ালেট VC', labelEn: 'W3C digital worker VC', code: 'https://did:web:probashi-shield.pages.dev|VerifiableCredential' },
]

export default function Verify() {
  const { bi, digits } = usePrefs()
  usePageSeo(
    bi('পাবলিক সার্টিফিকেট, এসক্রো ও ব্যাজ যাচাই (/verify)', 'Public Certificate, Escrow and Badge Verifier (/verify)'),
    bi('BMET এজেন্সি RL ব্যাজ, Smart Fee Escrow, EU CSDDD এবং W3C ডিজিটাল ক্রেডেনশিয়াল ১ সেকেন্ডে যাচাই করুন।', 'Verify BMET RL badges, Smart Fee Escrow receipts, EU CSDDD certificates and W3C Worker Credentials instantly.'),
    '/verify',
  )

  const [params] = useSearchParams()
  const [code, setCode] = useState(() => params.get('verify') ?? params.get('code') ?? 'RL-1428')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PublicVerifyResult | null>(null)
  const [err, setErr] = useState('')

  async function runCheck(target: string) {
    const clean = target.trim()
    if (!clean) return
    setBusy(true); setErr('')
    try {
      setResult(await verifyPublicCredential(clean))
    } catch {
      setErr(bi('যাচাই সার্ভারের সাথে সংযোগ করা যায়নি।', 'Verification service unavailable right now.'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    let active = true
    const q = (params.get('verify') ?? params.get('code') ?? 'RL-1428').trim()
    if (!q) return
    verifyPublicCredential(q)
      .then((res) => { if (active) setResult(res) })
      .catch(() => {})
    return () => { active = false }
  }, [params])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void runCheck(code)
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <h1 className="font-display text-ink">
            {bi('লাইসেন্স বা সার্টিফিকেট আসল কি না দেখুন', 'Verify a license, receipt, or certificate')}
          </h1>
          <p className="lead mt-4 text-ink-2">
            {bi(
              'এজেন্সির লাইসেন্স নম্বর (যেমন RL-1428) অথবা সার্টিফিকেট কোড লিখে যাচাই বাটনে চাপ দিন।',
              'Enter a BMET agency RL license number, escrow receipt, or credential ID to check authenticity.',
            )}
          </p>

          <div className="mt-8 border border-ink bg-paper-2 p-6 sm:p-8">
            <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
              <label htmlFor="verify-code-input" className="visually-hidden">
                {bi('লাইসেন্স বা সার্টিফিকেট কোড', 'License or certificate code')}
              </label>
              <input
                id="verify-code-input"
                name="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="RL-1428, ESC-2026-…, or CSDDD-2026-…"
                className="field font-mono-fig flex-1 text-sm"
              />
              <button type="submit" disabled={busy || !code.trim()} className="btn">
                {busy ? bi('যাচাই হচ্ছে…', 'Verifying…') : bi('যাচাই করুন', 'Verify now')}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => {
                    setCode(s.code)
                    void runCheck(s.code)
                  }}
                  className="border border-rule bg-paper px-3 py-1.5 text-xs font-medium text-ink-2 hover:border-ink hover:text-ink"
                >
                  {bi(s.labelBn, s.labelEn)}
                </button>
              ))}
            </div>

            {err && (
              <div role="alert" className="mt-5 border border-danger bg-paper p-3 text-sm text-danger">
                {err}
              </div>
            )}

            {result && (
              <div role="status" className="rule-double mt-8 border-b border-rule bg-paper p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-4">
                  <div>
                    <div className={`text-sm font-medium ${result.valid ? 'text-safe' : 'text-danger'}`}>
                      {result.valid ? bi('সঠিক ও যাচাইকৃত রেকর্ড', 'Verified genuine record') : bi('তথ্য মেলেনি, সতর্ক থাকুন', 'Not verified, exercise caution')}
                    </div>
                    <h2 className="mt-1 text-2xl text-ink">{result.entity}</h2>
                    <p className="mt-1 text-xs text-muted">{result.issuer}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-fig text-3xl text-ink">{digits(`${result.trustScore}/100`)}</div>
                    <div className="text-xs text-muted">{bi('বিশ্বাসযোগ্যতা স্কোর', 'Trust score')}</div>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-ink">
                  {bi(result.detailsBn, result.detailsEn)}
                </p>

                {result.badgeSvgUrl && (
                  <div className="mt-5 border border-rule bg-paper-2 p-4">
                    <div className="mb-2 text-xs text-muted">
                      {bi('লাইভ ভেরিফায়েড SVG ব্যাজ', 'Live verified SVG trust badge')}
                    </div>
                    <img src={result.badgeSvgUrl} alt="Verified Edge Badge" width={320} height={44} className="h-10 w-auto" />
                  </div>
                )}

                <div className="mt-6 flex flex-wrap gap-6 border-t border-rule pt-4 text-sm">
                  <Link to="/agency" className="link-signal font-medium">
                    {bi('এজেন্সি চেক পেজে যান', 'Open agency verification')}
                  </Link>
                  <Link to="/tools" className="link-signal font-medium">
                    {bi('সব ফ্রি সেবা দেখুন', 'Browse all services')}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
