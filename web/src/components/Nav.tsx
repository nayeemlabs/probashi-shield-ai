import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { triageSos } from '../lib/api'
import { captureGeoLocation } from '../lib/geo'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'

const ADMIN_EMAIL = 'jannatulnayeemdev@gmail.com'

export function Nav() {
  const { user, signOut, loading } = useAuth()
  const { t, lang, toggleLang, theme, toggleTheme } = usePrefs()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [sosOpen, setSosOpen] = useState(false)
  const [sosNote, setSosNote] = useState('')
  const [sosListening, setSosListening] = useState(false)
  const [sosState, setSosState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [sosResult, setSosResult] = useState<{ plan?: string; hasGps?: boolean } | null>(null)

  const isAdmin = !!user && (user.email === ADMIN_EMAIL || (user as { admin?: boolean }).admin === true)

  const links = [
    { to: '/audit', label: t('nav.audit') },
    { to: '/vault', label: lang === 'bn' ? 'ভল্ট ও বেতন' : 'Vault & Wages' },
    { to: '/agency', label: lang === 'bn' ? 'এজেন্সি যাচাই' : 'Agencies' },
    { to: '/laws', label: lang === 'bn' ? 'AI ও আইন' : 'AI & Laws' },
    { to: '/family', label: t('nav.family') },
    { to: '/eoc', label: t('nav.eoc') },
    { to: '/docs', label: lang === 'bn' ? 'ডকস' : 'Docs' },
  ]

  function openSosModal() {
    setSosNote('')
    setSosResult(null)
    setSosState('idle')
    setSosOpen(true)
  }

  async function sendSos() {
    if (!user || sosState === 'sending') return
    setSosState('sending')
    try {
      const [snap, geo] = await Promise.all([
        getDocs(query(collection(db, 'workers'), where('ownerId', '==', user.uid))),
        captureGeoLocation(3500),
      ])
      const fam = snap.empty ? [] : (snap.docs[0].data().familyIds ?? [])
      const country = snap.empty ? 'Gulf Corridor' : (snap.docs[0].data().country ?? 'Gulf Corridor')
      const triaged = sosNote.trim()
        ? await triageSos(sosNote.trim(), country).catch(() => null)
        : null
      const locLabel = triaged?.urgencyBn ?? (sosNote.trim() || 'তাৎক্ষণিক SOS')
      await addDoc(collection(db, 'sosIncidents'), {
        ownerId: user.uid,
        workerName: user.displayName ?? user.email ?? 'প্রবাসী',
        country,
        location: geo ? `${locLabel} (GPS: ${geo.lat}, ${geo.lng})` : locLabel,
        mapsUrl: geo?.mapsUrl ?? null,
        familyIds: fam,
        severity: triaged?.severity ?? 85,
        status: 'active',
        createdAt: serverTimestamp(),
      })
      setSosResult({ plan: triaged?.actionPlanBn, hasGps: Boolean(geo) })
      setSosState('sent')
    } catch {
      setSosState('error')
    }
  }

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" onClick={() => setMenuOpen(false)}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-surface-2)] p-1 ring-1 ring-line">
              <img src="/brand/logo-1024.png" alt="ProbashiShield" width={32} height={32} fetchPriority="high" className="h-8 w-8 object-contain" />
            </div>
            <div className="leading-tight">
              <div className="text-base font-bold text-brand sm:text-lg">প্রবাসীশিল্ড</div>
              <div className="font-latin text-[10px] font-semibold tracking-wider text-ink/60">
                PROBASHISHIELD <span className="text-safe">AI</span>
              </div>
            </div>
          </Link>

          {/* Desktop Links */}
          <nav className="hidden items-center gap-0.5 text-[13px] lg:flex">
            {links.map((l) => {
              const active = pathname === l.to
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                    active
                      ? 'bg-brand/10 font-bold text-brand'
                      : 'text-ink/75 hover:bg-[var(--color-surface-2)] hover:text-brand'
                  }`}
                >
                  {l.label}
                </Link>
              )
            })}
            {isAdmin && (
              <Link
                to="/admin"
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-latin text-xs font-bold transition-colors ${
                  pathname === '/admin'
                    ? 'bg-safe/15 text-safe'
                    : 'border border-safe/30 text-safe hover:bg-safe/10'
                }`}
              >
                ADMIN
              </Link>
            )}
          </nav>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && (
              <button
                onClick={openSosModal}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-danger px-2.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 sm:text-sm"
                title="Emergency SOS"
              >
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                SOS
              </button>
            )}
            <button
              onClick={toggleLang}
              className="whitespace-nowrap rounded-lg border border-line bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-bold text-ink/75 transition hover:border-brand/40 hover:text-brand"
              aria-label="Toggle language"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
            <button
              onClick={toggleTheme}
              className="whitespace-nowrap rounded-lg border border-line bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-bold text-ink/75 transition hover:border-brand/40 hover:text-brand"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            {user && (
              <Link to="/settings" className="hidden shrink-0 sm:block" title="Profile settings">
                <img
                  src={user.photoURL || '/brand/logo-1024.png'}
                  alt="Profile"
                  className="h-8 w-8 rounded-full border-2 border-brand/20 object-cover transition hover:border-brand"
                />
              </Link>
            )}
            {loading ? null : user ? (
              <button
                onClick={() => signOut()}
                className="hidden whitespace-nowrap rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-dark sm:inline-flex"
              >
                {t('nav.logout')}
              </button>
            ) : (
              <Link
                to="/login"
                className="whitespace-nowrap rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-dark sm:text-sm"
              >
                {t('nav.login')}
              </Link>
            )}
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-lg border border-line p-2 text-ink/80 hover:bg-[var(--color-surface-2)] lg:hidden"
              aria-label="Open menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {menuOpen ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="border-t border-line bg-white px-4 py-4 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {links.map((l) => {
                const active = pathname === l.to
                return (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? 'border-brand/40 bg-brand/10 text-brand'
                        : 'border-line bg-[var(--color-surface-2)] text-ink/80'
                    }`}
                  >
                    {l.label}
                  </Link>
                )
              })}
              {user && (
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl border border-line bg-[var(--color-surface-2)] px-3 py-2.5 text-sm font-semibold text-ink/80"
                >
                  {lang === 'bn' ? 'প্রোফাইল সেটিংস' : 'Settings'}
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl border border-safe/40 bg-safe/10 px-3 py-2.5 text-sm font-bold text-safe"
                >
                  Admin Portal
                </Link>
              )}
            </div>
            {user && (
              <button
                onClick={() => {
                  setMenuOpen(false)
                  signOut()
                }}
                className="mt-3 w-full rounded-xl border border-danger/30 bg-danger/10 py-2.5 text-sm font-bold text-danger sm:hidden"
              >
                {t('nav.logout')}
              </button>
            )}
          </div>
        )}
      </header>

      {/* In-App SOS Emergency Modal */}
      {sosOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-danger/30 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 animate-pulse rounded-full bg-danger" />
                <h2 className="text-lg font-bold text-danger">জরুরি SOS অ্যালার্ট</h2>
              </div>
              <button onClick={() => setSosOpen(false)} className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold">✕</button>
            </div>

            {sosState === 'sent' ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-safe/30 bg-safe/10 p-4 text-sm font-bold text-safe">
                  ✓ SOS পাঠানো হয়েছে! দূতাবাস EOC ও পরিবারকে তাৎক্ষণিক জানানো হয়েছে।
                  {sosResult?.hasGps && <span className="mt-1 block text-xs font-medium">📍 আপনার GPS লোকেশন যুক্ত হয়েছে।</span>}
                </div>
                {sosResult?.plan && (
                  <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 text-xs leading-relaxed text-ink/85">
                    <span className="font-bold text-brand">AI তাৎক্ষণিক করণীয়:</span> {sosResult.plan}
                  </div>
                )}
                <button onClick={() => setSosOpen(false)} className="w-full rounded-xl bg-brand py-2.5 text-sm font-bold text-white">
                  বন্ধ করুন
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-xs leading-relaxed text-ink/75">
                  সত্যিই বিপদে পড়লে নিচে সমস্যার কথা লিখুন বা বলুন। এটি দূতাবাস EOC ও পরিবারের কাছে আপনার GPS লোকেশনসহ যাবে।
                </p>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-ink/70">কী সমস্যা হচ্ছে? (ঐচ্ছিক)</label>
                  {supportsVoiceInput() && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sosListening) return
                        setSosListening(true)
                        startBanglaVoiceInput((txt) => setSosNote((p) => (p ? `${p} ${txt}` : txt)), () => setSosListening(false))
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sosListening ? 'bg-danger text-white animate-pulse' : 'bg-brand/10 text-brand'}`}
                    >
                      {sosListening ? '🎙️ শুনছি…' : '🎙️ মুখে বলুন'}
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder="যেমন: কফিল পাসপোর্ট আটকে রেখেছে / বেতন দিচ্ছে না"
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-danger"
                />
                {sosState === 'error' && <p className="text-xs font-bold text-danger">SOS পাঠাতে সমস্যা হয়েছে — আবার চেষ্টা করুন।</p>}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setSosOpen(false)}
                    className="flex-1 rounded-xl border border-line py-2.5 text-xs font-bold text-ink/75 hover:bg-[var(--color-surface-2)]"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={sendSos}
                    disabled={sosState === 'sending'}
                    className="flex-1 rounded-xl bg-danger py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {sosState === 'sending' ? 'পাঠানো হচ্ছে…' : 'হ্যাঁ, SOS পাঠান'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
