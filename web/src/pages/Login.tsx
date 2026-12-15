import { useState, type FormEvent } from 'react'
import { Navigate, Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function Login() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('লগইন / অ্যাকাউন্ট', 'Login / Sign Up'),
    bi('চুক্তি যাচাই, ডকুমেন্ট ভল্ট, পরিবার ট্র্যাকিং ও SOS সেবার জন্য লগইন করুন।', 'Sign in for contract audit, document vault, family tracking, and SOS services.'),
    '/login',
    { noindex: true },
  )
  const { user, loading, signInEmail, signUpEmail, resetPassword, signInGoogle } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const nextRaw = params.get('next')
  const askRaw = params.get('ask')
  const sep = nextRaw && nextRaw.includes('?') ? '&' : '?'
  const postLoginTarget = nextRaw && nextRaw.startsWith('/')
    ? (askRaw ? `${nextRaw}${sep}ask=${encodeURIComponent(askRaw)}` : nextRaw)
    : '/audit'

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(() =>
    params.get('mode') === 'signup' ? 'signup' : 'login',
  )
  const [selectedRole, setSelectedRole] = useState<'worker' | 'family' | 'agency' | 'embassy'>('worker')
  const roleDest: Record<'worker' | 'family' | 'agency' | 'embassy', string> = {
    worker: '/audit',
    family: '/family',
    agency: '/app',
    embassy: '/eoc',
  }
  const effectiveTarget = nextRaw && nextRaw.startsWith('/')
    ? postLoginTarget
    : mode === 'signup'
      ? roleDest[selectedRole]
      : postLoginTarget
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to={postLoginTarget} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    if (mode === 'reset') {
      if (!email.trim()) return
      setBusy(true)
      try {
        await resetPassword(email.trim())
        setNotice(bi('পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে ইনবক্স বা স্প্যাম ফোল্ডার দেখুন।', 'Password reset link sent to your email Check Inbox or Spam.'))
      } catch {
        setError(bi('রিসেট ইমেইল পাঠানো যায়নি - সঠিক ইমেইল দিন।', 'Could not send reset email - verify the address.'))
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'signup') {
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError(bi('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং অক্ষর ও সংখ্যা থাকতে হবে।', 'Password must be at least 8 characters with letters and numbers.'))
        return
      }
    } else if (password.length < 8) {
      setError(bi('নিরাপত্তার জন্য কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।', 'Please enter at least 8 characters for your password.'))
      return
    }

    setBusy(true)
    try {
      if (mode === 'login') await signInEmail(email.trim(), password)
      else await signUpEmail(email.trim(), password)
      nav(effectiveTarget)
    } catch (err: unknown) {
      const m = String((err as { message?: string })?.message ?? '')
      setError(
        m.includes('auth/weak-password')
          ? bi('পাসওয়ার্ড আরও শক্তিশালী করুন (কমপক্ষে ৮ অক্ষর)।', 'Please choose a stronger password (8+ characters).')
          : m.includes('auth/')
            ? bi('ইমেইল বা পাসওয়ার্ড সঠিক নয়।', 'Incorrect email or password.')
            : bi('কিছু সমস্যা হয়েছে, আবার চেষ্টা করুন।', 'Something went wrong, please retry.'),
      )
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setError(''); setNotice('')
    setBusy(true)
    try {
      await signInGoogle()
      nav(postLoginTarget)
    } catch {
      setError(bi('Google লগইন বাতিল হয়েছে বা সমস্যা হয়েছে।', 'Google sign-in was cancelled or failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex flex-col items-center justify-center gap-2">
              <img src="/brand/logo-v10.svg" alt="ProbashiShield AI" width={56} height={70} className="h-16 w-14 object-contain" />
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xl leading-none font-semibold tracking-[-0.02em] text-ink">
                  {bi('প্রবাসীশিল্ড', 'ProbashiShield')}
                </span>
                <span className="font-mono-fig border border-accent/50 bg-paper-2 px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-[0.08em] text-accent">
                  AI
                </span>
              </div>
            </div>
            <h1 className="font-display text-2xl font-bold text-brand">
              {mode === 'login' ? bi('লগইন করুন', 'Sign In') : mode === 'signup' ? bi('অ্যাকাউন্ট তৈরি করুন', 'Create Account') : bi('পাসওয়ার্ড রিসেট করুন', 'Reset Password')}
            </h1>
            <p className="mt-1 text-xs text-ink/60">{bi('চুক্তি যাচাই, পরিবার ট্র্যাকিং ও SOS সেবার জন্য', 'For contract audit, family tracking & SOS services')}</p>
          </div>

          {mode === 'signup' && (
            <div className="mb-4 space-y-2">
              <div className="font-latin text-[10px] font-bold uppercase tracking-wider text-brand">
                {bi('আপনি কে? (ভূমিকা নির্বাচন করুন)', 'WHO ARE YOU? SELECT ROLE')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'worker', label: bi('প্রবাসী কর্মী', 'Migrant Worker'), sub: bi('অডিট, ভল্ট ও SOS', 'Audit, Vault & SOS') },
                  { id: 'family', label: bi('পরিবার', 'Family Member'), sub: bi('মাইলস্টোন ও ট্র্যাকিং', 'Milestones & Alerts') },
                  { id: 'agency', label: bi('এজেন্সি / এনজিও', 'Agency / NGO'), sub: bi('বাল্ক অডিট ও ব্যাজ', 'Bulk Audits & Badge') },
                  { id: 'embassy', label: bi('দূতাবাস / EOC', 'Embassy / EOC'), sub: bi('রেসকিউ ও SLA', 'Rescue & SLA') },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRole(r.id as typeof selectedRole)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      selectedRole === r.id
                        ? 'border-brand bg-brand/10 ring-1 ring-brand/30'
                        : 'border-line bg-[var(--color-surface-2)]/50 hover:border-brand/40'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-ink">{r.label}</div>
                    <div className="text-[10px] text-ink/60">{r.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-ink/75">{bi('ইমেইল', 'Email')}</label>
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="you@example.com"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold text-ink/75">{bi('পাসওয়ার্ড', 'Password')}</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setMode('reset'); setError(''); setNotice('') }}
                      className="text-[11px] font-semibold text-brand hover:underline"
                    >
                      {bi('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?')}
                    </button>
                  )}
                </div>
                <input
                  type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  placeholder={bi('কমপক্ষে ৮ অক্ষর (অক্ষর + সংখ্যা)', 'Min 8 characters (letters + numbers)')}
                />
                {mode === 'signup' && (
                  <p className="mt-1 text-[11px] text-ink/55">
                    {bi('শক্তিশালী পাসওয়ার্ডের জন্য কমপক্ষে ৮ অক্ষর এবং অন্তত ১টি ইংরেজি অক্ষর ও ১টি সংখ্যা দিন।', 'Use 8+ characters combining at least one letter and one number.')}
                  </p>
                )}
              </div>
            )}

            {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-bold text-danger">{error}</p>}
            {notice && <p className="rounded-xl bg-safe/10 px-3 py-2 text-xs font-bold text-safe">{notice}</p>}

            <button
              type="submit" disabled={busy}
              className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {busy
                ? bi('অপেক্ষা করুন…', 'Please wait…')
                : mode === 'login'
                  ? bi('লগইন', 'Sign In')
                  : mode === 'signup'
                    ? bi('সাইন আপ', 'Sign Up')
                    : bi('রিসেট লিংক পাঠান', 'Send Reset Link')}
            </button>
          </form>

          {mode !== 'reset' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
                <div className="h-px flex-1 bg-line" /> {bi('অথবা', 'OR')} <div className="h-px flex-1 bg-line" />
              </div>

              <button
                onClick={google} disabled={busy}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-line py-2.5 text-sm font-semibold text-ink transition hover:bg-[var(--color-surface-2)] disabled:opacity-60"
              >
                <svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.6-1.9 1-3.1 1a5.4 5.4 0 0 1-5.1-3.7H.9v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.9 10.9a5.4 5.4 0 0 1 0-3.4V5.2H.9a9 9 0 0 0 0 8l3-2.3z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 .9 5.2l3 2.3A5.4 5.4 0 0 1 9 3.6z"/></svg>
                {bi('Google দিয়ে চালিয়ে যান', 'Continue with Google')}
              </button>
            </>
          )}

          <p className="mt-5 text-center text-sm text-ink/60">
            {mode === 'reset' ? (
              <button onClick={() => { setMode('login'); setError(''); setNotice('') }} className="font-bold text-brand hover:underline">
                ← {bi('লগইন পেজে ফিরুন', 'Back to Sign In')}
              </button>
            ) : (
              <>
                {mode === 'login' ? bi('নতুন ব্যবহারকারী? ', 'New user? ') : bi('ইতিমধ্যে অ্যাকাউন্ট আছে? ', 'Already have an account? ')}
                <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setNotice('') }} className="font-bold text-brand hover:underline">
                  {mode === 'login' ? bi('সাইন আপ করুন', 'Sign Up') : bi('লগইন করুন', 'Sign In')}
                </button>
              </>
            )}
          </p>
          <p className="mt-3 text-center text-[11px] text-ink/50">
            <Link to="/privacy" className="hover:text-brand hover:underline">{bi('গোপনীয়তা নীতি', 'Privacy Policy')}</Link>
            {' · '}
            <Link to="/terms" className="hover:text-brand hover:underline">{bi('শর্তাবলি', 'Terms')}</Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}
