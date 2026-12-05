import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { triageSos } from '../lib/api'
import { captureGeoLocation } from '../lib/geo'

const ADMIN_EMAIL = 'jannatulnayeemdev@gmail.com'

export function Nav() {
  const { user, signOut, loading } = useAuth()
  const { t, lang, toggleLang, theme, toggleTheme } = usePrefs()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [sosState, setSosState] = useState<'idle' | 'sending' | 'sent'>('idle')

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

  async function triggerSOS() {
    if (!user || sosState === 'sending') return
    const note = window.prompt('জরুরি SOS পাঠাবেন? কী সমস্যা হচ্ছে সংক্ষেপে লিখুন (ঐচ্ছিক):', '')
    if (note === null) return
    setSosState('sending')
    try {
      const [snap, geo] = await Promise.all([
        getDocs(query(collection(db, 'workers'), where('ownerId', '==', user.uid))),
        captureGeoLocation(3500),
      ])
      const fam = snap.empty ? [] : (snap.docs[0].data().familyIds ?? [])
      const country = snap.empty ? 'Gulf Corridor' : (snap.docs[0].data().country ?? 'Gulf Corridor')
      const triaged = note.trim()
        ? await triageSos(note.trim(), country).catch(() => null)
        : null
      const locLabel = triaged?.urgencyBn ?? (note.trim() || 'তাৎক্ষণিক SOS')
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
      setSosState('sent')
      setTimeout(() => setSosState('idle'), 3500)
      alert(triaged?.actionPlanBn ? `SOS পাঠানো হয়েছে!\n\nকরণীয়: ${triaged.actionPlanBn}` : 'SOS পাঠানো হয়েছে! দূতাবাস EOC ও পরিবারকে জানানো হয়েছে।')
    } catch {
      setSosState('idle')
      alert('SOS পাঠাতে ব্যর্থ — আবার চেষ্টা করুন')
    }
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" onClick={() => setMenuOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-surface-2)] p-1 ring-1 ring-line">
            <img src="/brand/logo-1024.png" alt="ProbashiShield" className="h-8 w-8 object-contain" />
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
              onClick={triggerSOS}
              disabled={sosState === 'sending'}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-danger px-2.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90 sm:text-sm"
              title="Emergency SOS"
            >
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
              {sosState === 'sent' ? 'SENT ✓' : 'SOS'}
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
  )
}
