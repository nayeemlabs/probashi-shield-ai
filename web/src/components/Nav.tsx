import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CommandAi } from './CommandAi'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { triageSos } from '../lib/api'
import { captureGeoLocation } from '../lib/geo'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { HelpFab } from '../ui/Primitives'

export function Nav() {
  const { user, isAdmin, signOut, loading } = useAuth()
  const { t, lang, bi, toggleLang, theme, toggleTheme } = usePrefs()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [sosOpen, setSosOpen] = useState(false)
  const [sosNote, setSosNote] = useState('')
  const [sosListening, setSosListening] = useState(false)
  const [sosState, setSosState] = useState<'idle' | 'counting' | 'sending' | 'sent' | 'error'>('idle')
  const [sosCountdown, setSosCountdown] = useState(3)
  const [sosResult, setSosResult] = useState<{ plan?: string; hasGps?: boolean } | null>(null)

  const sendSos = useCallback(async () => {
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
  }, [user, sosState, sosNote])

  useEffect(() => {
    if (sosState !== 'counting') return
    if (sosCountdown <= 0) {
      void sendSos()
      return
    }
    const timer = setTimeout(() => setSosCountdown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [sosState, sosCountdown, sendSos])

  const links = [
    { to: '/demo', label: bi('ডেমো', 'Demo') },
    { to: '/audit', label: bi('অডিট', 'Audit') },
    { to: '/vault', label: bi('ভল্ট', 'Vault') },
    { to: '/agency', label: bi('এজেন্সি', 'Agencies') },
    { to: '/laws', label: bi('AI ও আইন', 'AI & Laws') },
    { to: '/cases', label: bi('মামলা', 'Cases') },
    { to: '/app', label: bi('ওয়ার্কস্পেস', 'Workspace') },
    { to: '/family', label: bi('পরিবার', 'Family') },
    { to: '/business-model', label: bi('মডেল', 'Pricing') },
    { to: '/eoc', label: 'EOC' },
  ]

  function openSosModal() {
    setSosNote('')
    setSosResult(null)
    setSosState('idle')
    setSosOpen(true)
  }

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" onClick={() => setMenuOpen(false)}>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-surface-2)] p-1 ring-1 ring-line">
              <img src="/brand/logo-1024.png" alt="ProbashiShield" width={28} height={28} fetchPriority="high" className="h-7 w-7 object-contain" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-bold text-brand sm:text-lg">প্রবাসীশিল্ড</div>
              <div className="font-latin text-[10px] font-bold tracking-wider text-ink/55">
                PROBASHISHIELD <span className="text-safe">AI</span>
              </div>
            </div>
          </Link>

          {/* Spacious Desktop Navigation */}
          <nav className="hidden items-center gap-0.5 text-xs lg:gap-1 lg:text-sm md:flex">
            {links.map((l) => {
              const active = pathname === l.to
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`whitespace-nowrap rounded-xl px-2.5 py-2 font-medium transition-colors lg:px-3 ${
                    active
                      ? 'bg-brand/10 font-bold text-brand'
                      : 'text-ink/70 hover:bg-[var(--color-surface-2)] hover:text-brand'
                  }`}
                >
                  {l.label}
                </Link>
              )
            })}
            <Link
              to="/docs"
              className={`whitespace-nowrap rounded-xl px-2.5 py-2 font-medium transition-colors ${
                pathname === '/docs' ? 'bg-brand/10 font-bold text-brand' : 'text-ink/60 hover:bg-[var(--color-surface-2)] hover:text-brand'
              }`}
            >
              {bi('ডকস', 'Docs')}
            </Link>
            <Link
              to="/opensource"
              className={`whitespace-nowrap rounded-xl px-2.5 py-2 font-latin text-xs font-bold transition-colors ${
                pathname === '/opensource' ? 'bg-safe/15 text-safe' : 'text-safe hover:bg-safe/10'
              }`}
            >
              OSS
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className={`whitespace-nowrap rounded-xl px-3 py-1.5 font-latin text-xs font-bold transition-colors ${
                  pathname === '/admin'
                    ? 'bg-brand text-white'
                    : 'border border-line text-brand hover:bg-brand/10'
                }`}
              >
                ADMIN
              </Link>
            )}
          </nav>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-[var(--color-surface-2)] px-2.5 py-1.5 font-latin text-xs font-bold text-ink/75 transition hover:border-brand/40 hover:text-brand sm:inline-flex"
              title={bi('AI কমান্ড ও দ্রুত অনুসন্ধান (Ctrl+K)', 'AI Command & Search (Ctrl+K)')}
            >
              <span className="text-brand">⌘K</span>
              <span className="hidden lg:inline">AI</span>
            </button>
            {user && (
              <button
                onClick={openSosModal}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-danger px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:opacity-90"
                title="Emergency SOS"
              >
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                SOS
              </button>
            )}
            <button
              onClick={toggleLang}
              className="whitespace-nowrap rounded-xl border border-line bg-[var(--color-surface)] px-2.5 py-1.5 font-latin text-xs font-bold text-ink/75 transition hover:border-brand/40 hover:text-brand"
              aria-label="Toggle language"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
            <button
              onClick={toggleTheme}
              className="whitespace-nowrap rounded-xl border border-line bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-bold text-ink/75 transition hover:border-brand/40 hover:text-brand"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            {user && (
              <Link to="/settings" className="hidden shrink-0 sm:block" title="Profile settings">
                <img
                  src={user.photoURL || '/brand/logo-1024.png'}
                  alt="Profile"
                  className="h-8 w-8 rounded-full border border-line object-cover transition hover:border-brand"
                />
              </Link>
            )}
            {loading ? null : user ? (
              <button
                onClick={() => signOut()}
                className="hidden whitespace-nowrap rounded-xl border border-line bg-[var(--color-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 sm:inline-flex"
              >
                {t('nav.logout')}
              </button>
            ) : (
              <Link
                to="/login"
                className="whitespace-nowrap rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark sm:text-sm"
              >
                {t('nav.login')}
              </Link>
            )}
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-xl border border-line p-2 text-ink/80 hover:bg-[var(--color-surface-2)] md:hidden"
              aria-label="Open menu"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {menuOpen ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="border-t border-line bg-white px-4 py-4 md:hidden">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setCmdOpen(true)
              }}
              className="mb-3 flex w-full items-center justify-between rounded-xl border border-brand/25 bg-brand/8 px-3.5 py-2.5 text-left text-xs font-bold text-brand"
            >
              <span>✨ {bi('AI কমান্ড ও তাৎক্ষণিক সার্চ', 'AI Command & Quick Search')}</span>
              <span className="font-latin text-[10px]">⌘K</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              {[...links, { to: '/docs', label: bi('ডকস', 'Docs') }].map((l) => {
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
                  {bi('প্রোফাইল সেটিংস', 'Settings')}
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-2.5 text-sm font-bold text-brand"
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

      {/* Mobile Bottom Quick-Action Bar (WCAG 48px+ Thumb Targets) */}
      <nav
        aria-label={bi('মোবাইল ন্যাভিগেশন', 'Mobile Bottom Navigation')}
        className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md shadow-[0_-4px_20px_rgba(15,23,42,0.08)] md:hidden"
      >
        {[
          { to: '/', label: bi('হোম', 'Home'), icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 0 0 1 1h3m10-11l2 2m-2-2v10a1 1 0 0 1-1 1h-3m-6 0a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h3' },
          { to: '/audit', label: bi('যাচাই', 'Audit'), icon: 'M9 12h6M9 16h4M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' },
          { to: '/vault', label: bi('ভল্ট', 'Vault'), icon: 'M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2zm10-10V7a4 4 0 0 0-8 0v4h8z' },
          { to: '/laws', label: bi('আইন', 'Laws'), icon: 'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z' },
        ].map((item) => {
          const active = pathname === item.to
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[52px] min-w-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold transition ${
                active ? 'text-brand' : 'text-ink/65 hover:text-ink'
              }`}
            >
              {active && <span className="absolute top-0.5 h-1 w-8 rounded-full bg-brand" />}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          className={`relative flex min-h-[52px] min-w-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-bold transition ${
            menuOpen ? 'text-brand' : 'text-ink/65 hover:text-ink'
          }`}
        >
          {menuOpen && <span className="absolute top-0.5 h-1 w-8 rounded-full bg-brand" />}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d={menuOpen ? 'M18 6L6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="truncate">{bi('আরও', 'More')}</span>
        </button>
      </nav>

      {/* Persistent WCAG 3.2.6 Help Button */}
      <HelpFab />

      {/* In-App SOS Emergency Modal */}
      {sosOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-danger/30 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 animate-pulse rounded-full bg-danger" />
                <h2 className="text-lg font-bold text-danger">{bi('জরুরি SOS অ্যালার্ট', 'Emergency SOS Alert')}</h2>
              </div>
              <button onClick={() => setSosOpen(false)} className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold">✕</button>
            </div>

            {sosState === 'sent' ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-safe/30 bg-safe/10 p-4 text-sm font-bold text-safe">
                  ✓ {bi('SOS পাঠানো হয়েছে! দূতাবাস EOC ও পরিবারকে তাৎক্ষণিক জানানো হয়েছে।', 'SOS sent! Embassy EOC & family have been notified.')}
                  {sosResult?.hasGps && <span className="mt-1 block text-xs font-medium">📍 {bi('আপনার GPS লোকেশন যুক্ত হয়েছে।', 'Your GPS location was attached.')}</span>}
                </div>
                {sosResult?.plan && (
                  <div className="rounded-xl border border-line bg-[var(--color-surface-2)] p-3.5 text-xs leading-relaxed text-ink/85">
                    <span className="font-bold text-brand">{bi('AI তাৎক্ষণিক করণীয়:', 'AI Action Plan:')}</span> {sosResult.plan}
                  </div>
                )}
                <button onClick={() => setSosOpen(false)} className="w-full rounded-xl bg-brand py-2.5 text-sm font-bold text-white">
                  {bi('বন্ধ করুন', 'Close')}
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-xs leading-relaxed text-ink/75">
                  {bi('সত্যিই বিপদে পড়লে নিচে সমস্যার কথা লিখুন বা বলুন। এটি দূতাবাস EOC ও পরিবারের কাছে আপনার GPS লোকেশনসহ যাবে।', 'Describe your emergency below. Your alert and GPS location will be dispatched to the Embassy EOC and family.')}
                </p>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-ink/70">{bi('কী সমস্যা হচ্ছে? (ঐচ্ছিক)', 'What is happening? (Optional)')}</label>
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
                      {sosListening ? bi('🎙️ শুনছি…', '🎙️ Listening…') : bi('🎙️ মুখে বলুন', '🎙️ Speak')}
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder={bi('যেমন: কফিল পাসপোর্ট আটকে রেখেছে / বেতন দিচ্ছে না', 'e.g. Sponsor took my passport / unpaid salary')}
                  className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-danger"
                />
                {sosState === 'error' && <p className="text-xs font-bold text-danger">{bi('SOS পাঠাতে সমস্যা হয়েছে — আবার চেষ্টা করুন।', 'Failed to send SOS — please try again.')}</p>}
                {sosState === 'counting' ? (
                  <div className="rounded-xl border border-danger/35 bg-danger/10 p-4 text-center">
                    <div className="font-latin text-3xl font-extrabold text-danger">{sosCountdown}</div>
                    <p className="mt-1 text-xs font-bold text-ink">
                      {bi('সেকেন্ড পরে GPS SOS পাঠানো হবে…', 'seconds before GPS SOS dispatch…')}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSosState('idle')
                          setSosCountdown(3)
                        }}
                        className="min-h-[48px] flex-1 rounded-xl border border-line bg-white py-2 text-xs font-bold text-ink"
                      >
                        {bi('বাতিল করুন', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void sendSos()}
                        className="min-h-[48px] flex-1 rounded-xl bg-danger py-2 text-xs font-bold text-white"
                      >
                        {bi('এখনই পাঠান', 'Send Now')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => setSosOpen(false)}
                      className="min-h-[48px] flex-1 rounded-xl border border-line py-2.5 text-xs font-bold text-ink/75 hover:bg-[var(--color-surface-2)]"
                    >
                      {bi('বাতিল', 'Cancel')}
                    </button>
                    <button
                      onClick={() => {
                        setSosCountdown(3)
                        setSosState('counting')
                      }}
                      disabled={sosState === 'sending'}
                      className="min-h-[48px] flex-1 rounded-xl bg-danger py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {sosState === 'sending' ? bi('পাঠানো হচ্ছে…', 'Sending…') : bi('হ্যাঁ, SOS পাঠান', 'Yes, Send SOS')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <CommandAi open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </>
  )
}
