import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { verifyPublicCredential, type PublicVerifyResult } from '../lib/api'

const SAMPLES = [
  { labelBn: 'BMET এজেন্সি (RL-1428)', labelEn: 'BMET Agency (RL-1428)', code: 'RL-1428' },
  { labelBn: 'স্মার্ট এসক্রো (ESC-2026)', labelEn: 'Smart Escrow (ESC-2026)', code: 'ESC-2026-A1B2C3D499' },
  { labelBn: 'EU CSDDD সার্টিফিকেট', labelEn: 'EU CSDDD Certificate', code: 'CSDDD-2026-99AABBCC11' },
  { labelBn: 'W3C ডিজিটাল ওয়ালেট VC', labelEn: 'W3C Digital Worker VC', code: 'https://did:web:probashi-shield.pages.dev|VerifiableCredential' },
]

export default function Verify() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('পাবলিক সার্টিফিকেট, এসক্রো ও ব্যাজ যাচাই (/verify)', 'Public Certificate, Escrow & Badge Verifier (/verify)'),
    bi('BMET এজেন্সি RL ব্যাজ, Smart Fee Escrow, EU CSDDD এবং W3C ডিজিটাল ক্রেডেনশিয়াল ১ সেকেন্ডে যাচাই করুন।', 'Instantly verify BMET RL badges, Smart Fee Escrow receipts, EU CSDDD certificates & W3C Worker Credentials.'),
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
    <div className="min-h-screen bg-mist">
      <Nav />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-xs sm:p-8">
          <span className="inline-flex rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
            {bi('১ সেকেন্ডে আসল-নকল যাচাই', 'Instant Authenticity Check')}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold text-ink sm:text-3xl">
            {bi('লাইসেন্স বা সার্টিফিকেট আসল কি না দেখুন', 'Check License or Certificate Authenticity')}
          </h1>
          <p className="mt-1.5 text-sm text-ink/70">
            {bi(
              'এজেন্সির লাইসেন্স নম্বর (যেমন RL-1428) অথবা সার্টিফিকেট কোড লিখে যাচাই বাটনে চাপ দিন।',
              'Enter an agency RL license number or certificate ID below and click check.',
            )}
          </p>

          <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. RL-1428, ESC-2026-..., or CSDDD-2026-..."
              className="min-h-[48px] flex-1 rounded-xl border border-line px-4 font-latin text-sm outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="min-h-[48px] rounded-xl bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {busy ? bi('যাচাই হচ্ছে...', 'Verifying...') : bi('যাচাই করুন', 'Verify Now')}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => {
                  setCode(s.code)
                  void runCheck(s.code)
                }}
                className="rounded-lg border border-line bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-bold text-ink/80 hover:border-brand hover:text-brand"
              >
                {bi(s.labelBn, s.labelEn)}
              </button>
            ))}
          </div>

          {err && <div className="mt-4 rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger">{err}</div>}

          {result && (
            <div className={`mt-6 rounded-2xl border-2 p-6 ${result.valid ? 'border-safe/40 bg-safe/5' : 'border-danger/40 bg-danger/5'}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold ${result.valid ? 'bg-safe text-white' : 'bg-danger text-white'}`}>
                    {result.valid ? bi('সঠিক ও যাচাইকৃত', 'Verified Genuine') : bi('তথ্য মেলেনি / সাবধান', 'Not Verified')}
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold text-ink">{result.entity}</h2>
                  <p className="text-xs text-ink/60">{result.issuer}</p>
                </div>
                <div className="text-right">
                  <div className="font-latin text-3xl font-extrabold text-brand">{result.trustScore}/100</div>
                  <div className="text-[11px] font-bold text-ink/55">{bi('বিশ্বাসযোগ্যতা স্কোর', 'Trust Score')}</div>
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">{bi(result.detailsBn, result.detailsEn)}</p>
              {result.badgeSvgUrl && (
                <div className="mt-4 rounded-xl border border-line bg-white p-3">
                  <div className="mb-2 font-latin text-[10px] font-bold uppercase text-ink/55">LIVE EDGE SVG TRUST BADGE</div>
                  <img src={result.badgeSvgUrl} alt="Verified Edge Badge" className="h-10 w-auto" />
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-3 text-xs font-bold">
                <Link to="/agency" className="text-brand hover:underline">
                  {bi('এজেন্সি চেক পেজে যান ->', 'Go to Agency Check ->')}
                </Link>
                <Link to="/tools" className="text-safe hover:underline">
                  {bi('সব ফ্রি সেবা দেখুন ->', 'View All Services ->')}
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
