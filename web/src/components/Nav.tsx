import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CommandAi } from './CommandAi'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { db } from '../lib/firebase'
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { triageSos } from '../lib/api'
import { captureGeoLocation } from '../lib/geo'
import { startBanglaVoiceInput, supportsVoiceInput } from '../lib/voice'
import { HelpFab, useFocusTrap } from '../ui/Primitives'

export function Nav() {
  const { user, isAdmin, signOut, loading } = useAuth()
  const { t, lang, bi, setLang, theme, toggleTheme, digits } = usePrefs()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const drawerRef = useRef<HTMLDivElement | null>(null)
  const sosDialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false)
      }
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

  useFocusTrap(menuOpen, drawerRef, () => setMenuOpen(false))
  useFocusTrap(sosOpen, sosDialogRef, () => setSosOpen(false))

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
      const dispatchTimer = setTimeout(() => { void sendSos() }, 0)
      return () => clearTimeout(dispatchTimer)
    }
    const timer = setTimeout(() => setSosCountdown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [sosState, sosCountdown, sendSos])

  const primaryLinks = [
    { to: '/audit', label: bi('চুক্তি চেক', 'Check Contract') },
    { to: '/agency', label: bi('এজেন্সি চেক', 'Check Agency') },
    { to: '/laws', label: bi('আইন ও হেল্প', 'Laws & Help') },
    { to: '/tools', label: bi('সব সেবা', 'All Services') },
  ]

  const moreGroups = [
    {
      heading: bi('প্রবাসী ও পরিবার', 'Workers and family'),
      items: [
        { to: '/verify', label: bi('সার্টিফিকেট ও লাইসেন্স চেক', 'Certificate and license check'), sub: bi('১ সেকেন্ডে আসল বা নকল দেখুন', 'Instant authenticity check') },
        { to: '/vault', label: bi('কাগজপত্রের নিরাপদ ভল্ট', 'Safe document vault'), sub: bi('পাসপোর্ট, চুক্তি ও বেতন হিসাব', 'Keep passport and pay records') },
        { to: '/family', label: bi('পরিবার ট্র্যাকিং', 'Family tracking'), sub: bi('ফ্লাইট ও নিরাপদ অবস্থান আপডেট', 'Safe arrival and location') },
        { to: '/cases', label: bi('অভিযোগ ও আইনি সাহায্য', 'Complaints and legal help'), sub: bi('প্রমাণ রাখা ও আবেদন তৈরি', 'Save proof and legal letters') },
      ],
    },
    {
      heading: bi('চাকরি ও দূতাবাস', 'Jobs and embassy'),
      items: [
        { to: '/jobs', label: bi('দালাল ছাড়া সরাসরি চাকরি', 'Zero-fee direct jobs'), sub: bi('০ টাকা খরচে বিদেশি চাকরি', 'Employer pays all costs') },
        { to: '/eoc', label: bi('দূতাবাস জরুরি সাহায্য', 'Embassy emergency help'), sub: bi('বিপদে দ্রুত উদ্ধার সহায়তা', '24/7 crisis rescue desk') },
        { to: '/app', label: bi('এজেন্সি অফিস প্যানেল', 'Agency office portal'), sub: bi('এজেন্সির একসাথে কাগজ যাচাই', 'Agency bulk check portal') },
      ],
    },
    {
      heading: bi('উদাহরণ ও তথ্য', 'Demo and reference'),
      items: [
        { to: '/demo', label: bi('১ মিনিটে উদাহরণ দেখুন', '1-minute example demo'), sub: bi('লগইন ছাড়াই কীভাবে কাজ করে দেখুন', 'See how fake contracts are caught') },
        { to: '/docs', label: bi('ব্যবহার গাইড ও তথ্য', 'User guide and info'), sub: bi('সহজ নিয়মাবলি ও পরিচিতি', 'Platform overview and guide') },
        { to: '/business-model', label: bi('প্রাইসিং ও পরিকল্পনা', 'Pricing and plans'), sub: bi('শ্রমিকদের জন্য বিনামূল্যে, অফিস প্ল্যান', 'Free for workers, office plans') },
        { to: '/opensource', label: bi('ডেভেলপার ও API', 'Developers and API'), sub: bi('ওপেন-সোর্স কোড ও টেকনিক্যাল টুল', 'Technical API playground') },
      ],
    },
  ]

  const moreLinks = moreGroups.flatMap((g) => g.items)
  const isMoreActive = moreLinks.some((m) => pathname === m.to) || pathname === '/admin'

  function openSosModal() {
    setSosNote('')
    setSosResult(null)
    setSosState('idle')
    setSosOpen(true)
  }

  return (
    <>
      <a className="skip" href="#main">
        {bi('মূল অংশে যান', 'Skip to content')}
      </a>

      <header className="no-print sticky top-0 z-[var(--z-sticky-nav)] border-b border-rule bg-paper">
        <div className="container flex h-[60px] items-center justify-between gap-2 sm:h-[68px] lg:gap-4">
          <Link
            to="/"
            aria-label={bi('প্রবাসীশিল্ড এআই হোমপেজ', 'ProbashiShield AI Home')}
            className="group flex min-w-0 shrink-0 items-center gap-2.5 whitespace-nowrap no-underline sm:gap-3"
            onClick={() => { setMenuOpen(false); setMoreOpen(false) }}
          >
            <img
              src="/brand/logo-v10.svg"
              alt=""
              width={40}
              height={50}
              fetchPriority="high"
              className="h-10 w-8 shrink-0 object-contain transition-transform duration-200 group-hover:scale-[1.04] sm:h-12 sm:w-10"
            />
            <span className="flex flex-col justify-center">
              <span className="flex items-center gap-1.5">
                <span className="font-display text-[1.15rem] leading-none font-semibold tracking-[-0.02em] text-ink sm:text-[1.4rem]">
                  {bi('প্রবাসীশিল্ড', 'ProbashiShield')}
                </span>
                <span className="font-mono-fig hidden border border-accent/50 bg-paper-2 px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-[0.08em] text-accent sm:inline-flex">
                  AI
                </span>
              </span>
              <span className="mt-1 hidden text-[11px] leading-none font-medium tracking-[0.02em] text-muted sm:block lg:hidden xl:block">
                {bi('প্রবাসী চুক্তি ও নিরাপত্তা', 'Migrant Protection Ledger')}
              </span>
            </span>
          </Link>

          <nav aria-label={bi('প্রধান মেনু', 'Main navigation')} className="hidden items-center lg:flex lg:gap-3 xl:gap-5 desktop:gap-6">
            {primaryLinks.map((l) => {
              const active = pathname === l.to
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                    active
                      ? 'text-accent underline decoration-accent underline-offset-[6px]'
                      : 'text-ink-2 no-underline hover:text-ink hover:underline'
                  }`}
                >
                  {l.label}
                </Link>
              )
            })}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                  isMoreActive || moreOpen
                    ? 'text-accent underline decoration-accent underline-offset-[6px]'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <span>{bi('আরও', 'More')}</span>
                <svg
                  aria-hidden="true"
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d={moreOpen ? 'M2.5 7.5L6 4l3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'} />
                </svg>
              </button>

              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-[var(--z-dropdown)]" onClick={() => setMoreOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 z-[var(--z-sticky)] mt-4 max-h-[80vh] w-[25rem] max-w-[92vw] overflow-y-auto border border-ink bg-paper p-5">
                    <div className="divide-y divide-rule">
                      {moreGroups.map((group) => (
                        <div key={group.heading} className="py-3.5 first:pt-0 last:pb-0">
                          <div className="mb-2 text-xs font-medium text-muted">
                            {group.heading}
                          </div>
                          <div className="grid gap-1">
                            {group.items.map((item) => {
                              const active = pathname === item.to
                              return (
                                <Link
                                  key={item.to}
                                  to={item.to}
                                  onClick={() => setMoreOpen(false)}
                                  className={`block border px-3 py-2 no-underline transition-colors ${
                                    active
                                      ? 'border-accent bg-paper-2 text-accent'
                                      : 'border-transparent hover:border-rule hover:bg-paper-2'
                                  }`}
                                >
                                  <div className="text-sm font-medium text-ink">{item.label}</div>
                                  <div className="text-xs text-muted">{item.sub}</div>
                                </Link>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                      {isAdmin && (
                        <div className="pt-3.5">
                          <Link
                            to="/admin"
                            onClick={() => setMoreOpen(false)}
                            className="block border border-ink bg-paper-2 px-3 py-2 text-sm font-medium text-ink no-underline hover:bg-paper-3"
                          >
                            {bi('অ্যাডমিন কন্ট্রোল প্যানেল', 'Admin control panel')}
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user && (
              <button
                type="button"
                onClick={openSosModal}
                className="btn btn--danger btn--compact hidden sm:inline-flex"
                title={bi('জরুরি SOS সাহায্য', 'Emergency SOS')}
              >
                SOS
              </button>
            )}

            <div
              role="group"
              aria-label={bi('ভাষা নির্বাচন', 'Language switcher')}
              className="seg-switch"
            >
              <button
                type="button"
                onClick={() => setLang('bn')}
                aria-pressed={lang === 'bn'}
                className="seg-switch__opt"
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className="seg-switch__opt"
              >
                EN
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={toggleTheme}
              className="mode-switch"
              aria-label={theme === 'dark' ? bi('লাইট মোডে যান', 'Switch to light mode') : bi('ডার্ক মোডে যান', 'Switch to dark mode')}
              title={theme === 'dark' ? bi('দিন / লাইট মোড চালু করুন', 'Switch to light mode') : bi('রাত / ডার্ক মোড চালু করুন', 'Switch to dark mode')}
            >
              <span className="mode-switch__track" aria-hidden="true">
                <span className={`mode-switch__cell ${theme === 'light' ? 'mode-switch__cell--on' : ''}`}>
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                  </svg>
                </span>
                <span className={`mode-switch__cell ${theme === 'dark' ? 'mode-switch__cell--on' : ''}`}>
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                </span>
              </span>
              <span className="hidden sm:inline">
                {theme === 'dark' ? bi('রাত', 'Dark') : bi('দিন', 'Light')}
              </span>
            </button>

            {user && (
              <Link
                to="/settings"
                className="hidden shrink-0 border border-rule transition-colors hover:border-ink sm:flex sm:h-11 sm:w-11 sm:items-center sm:justify-center lg:h-[38px] lg:w-[38px]"
                aria-label={bi('প্রোফাইল সেটিংস', 'Profile settings')}
              >
                <img
                  src={user.photoURL || '/brand/logo-1024.png'}
                  alt=""
                  width={38}
                  height={38}
                  className="h-full w-full object-cover"
                />
              </Link>
            )}
            {loading ? null : user ? (
              <button
                type="button"
                onClick={() => signOut()}
                className="btn btn--quiet btn--compact hidden sm:inline-flex"
              >
                {t('nav.logout')}
              </button>
            ) : (
              <Link to="/login" className="btn btn--secondary btn--compact hidden sm:inline-flex">
                {t('nav.login')}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="btn btn--quiet btn--compact min-w-[40px] px-2 sm:min-w-[44px] sm:px-2.5 lg:hidden"
              aria-label={menuOpen ? bi('মেনু বন্ধ করুন', 'Close menu') : bi('মেনু খুলুন', 'Open menu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                {menuOpen ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 top-[60px] z-[var(--z-dropdown)] bg-[var(--color-scrim)] sm:top-[68px] lg:hidden"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={drawerRef}
              id="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={bi('ন্যাভিগেশন মেনু', 'Navigation drawer')}
              tabIndex={-1}
              className="relative z-[var(--z-sticky-nav)] max-h-[calc(100dvh-60px)] overflow-y-auto border-t border-rule bg-paper px-4 pt-5 pb-24 sm:max-h-[calc(100dvh-68px)] sm:py-6 lg:hidden"
            >
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-rule pb-3">
                <span className="text-sm font-medium text-ink">
                  {bi('সব সেবা ও পাতা', 'All services and pages')}
                </span>
                <div className="flex items-center gap-2">
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        openSosModal()
                      }}
                      className="btn btn--danger btn--compact sm:hidden"
                    >
                      SOS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    className="btn btn--quiet btn--compact"
                  >
                    {bi('বন্ধ করুন', 'Close')}
                  </button>
                </div>
              </div>

              <div className="mb-2.5 text-xs font-medium text-muted">
                {bi('প্রধান সেবা', 'Primary services')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {primaryLinks.map((l) => {
                  const active = pathname === l.to
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      onClick={() => setMenuOpen(false)}
                      className={`flex min-h-[48px] items-center border px-3.5 py-2.5 text-sm font-medium no-underline ${
                        active
                          ? 'border-ink bg-paper-2 text-accent'
                          : 'border-rule bg-paper text-ink'
                      }`}
                    >
                      {l.label}
                    </Link>
                  )
                })}
              </div>

              <div className="mb-2.5 mt-6 text-xs font-medium text-muted">
                {bi('পরিবার, এজেন্সি ও অন্যান্য', 'Family, agencies and reference')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {moreLinks.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMenuOpen(false)}
                    className={`flex min-h-[44px] items-center border px-3 py-2 text-xs font-medium no-underline ${
                      pathname === l.to
                        ? 'border-ink bg-paper-2 text-accent'
                        : 'border-rule bg-paper text-ink-2'
                    }`}
                  >
                    {l.label}
                  </Link>
                ))}
                {user && (
                  <Link
                    to="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[44px] items-center border border-rule bg-paper px-3 py-2 text-xs font-medium text-ink-2 no-underline"
                  >
                    {bi('প্রোফাইল সেটিংস', 'Settings')}
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[44px] items-center border border-ink bg-paper-2 px-3 py-2 text-xs font-medium text-ink no-underline"
                  >
                    {bi('অ্যাডমিন পোর্টাল', 'Admin portal')}
                  </Link>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    setCmdOpen(true)
                  }}
                  className="btn btn--secondary w-full justify-between"
                >
                  <span>{bi('দ্রুত অনুসন্ধান', 'Quick search')}</span>
                  <span className="font-mono-fig text-xs">Ctrl+K</span>
                </button>

                {!loading && !user && (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="btn w-full sm:hidden"
                  >
                    {t('nav.login')}
                  </Link>
                )}

                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      signOut()
                    }}
                    className="btn btn--danger w-full sm:hidden"
                  >
                    {t('nav.logout')}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </header>

      <nav
        aria-label={bi('মোবাইল ন্যাভিগেশন', 'Mobile bottom navigation')}
        className="no-print fixed inset-x-0 bottom-0 z-[var(--z-sticky-nav)] grid grid-cols-5 border-t border-rule bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[
          { to: '/', label: bi('হোম', 'Home'), icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 0 0 1 1h3m10-11l2 2m-2-2v10a1 1 0 0 1-1 1h-3m-6 0a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h3' },
          { to: '/audit', label: bi('চুক্তি চেক', 'Contract'), icon: 'M9 12h6M9 16h4M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' },
          { to: '/agency', label: bi('এজেন্সি', 'Agency'), icon: 'M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z' },
          { to: '/tools', label: bi('সব সেবা', 'Services'), icon: 'M4 6h16M4 12h16M4 18h10' },
        ].map((item) => {
          const active = pathname === item.to
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] leading-none font-medium no-underline transition-colors ${
                active ? 'text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              {active && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[2px] bg-accent" />}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
                <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          className={`relative flex min-h-[54px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] leading-none font-medium transition-colors ${
            menuOpen ? 'text-accent' : 'text-muted hover:text-ink'
          }`}
        >
          {menuOpen && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[2px] bg-accent" />}
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d={menuOpen ? 'M18 6L6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="max-w-full truncate">{bi('আরও', 'More')}</span>
        </button>
      </nav>

      <HelpFab />

      {sosOpen && (
        <div
          className="no-print fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-[var(--color-scrim)] p-4"
          onClick={() => setSosOpen(false)}
        >
          <div
            ref={sosDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sos-dialog-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-ink bg-paper p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
              <h2 id="sos-dialog-title" className="text-xl text-danger">
                {bi('জরুরি SOS অ্যালার্ট', 'Emergency SOS alert')}
              </h2>
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                className="btn btn--quiet btn--compact"
              >
                {bi('বন্ধ', 'Close')}
              </button>
            </div>

            {sosState === 'sent' ? (
              <div className="mt-5 space-y-4">
                <div role="status" className="border border-safe bg-paper-2 p-4 text-sm text-safe">
                  <p className="font-medium">
                    {bi('SOS পাঠানো হয়েছে। দূতাবাস EOC ও পরিবারকে তাৎক্ষণিক জানানো হয়েছে।', 'SOS dispatched. Embassy EOC and family contacts have been notified.')}
                  </p>
                  {sosResult?.hasGps && (
                    <p className="mt-1 text-xs text-ink-2">
                      {bi('আপনার GPS লোকেশন যুক্ত হয়েছে।', 'Your GPS coordinates were attached.')}
                    </p>
                  )}
                </div>
                {sosResult?.plan && (
                  <div className="border border-rule bg-paper-2 p-4 text-sm text-ink-2">
                    <div className="font-medium text-ink">{bi('তাৎক্ষণিক করণীয়', 'Immediate steps')}</div>
                    <p className="mt-1">{sosResult.plan}</p>
                  </div>
                )}
                <button type="button" onClick={() => setSosOpen(false)} className="btn w-full">
                  {bi('বন্ধ করুন', 'Close')}
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <p className="text-sm text-ink-2">
                  {bi('সত্যিই বিপদে পড়লে নিচে সমস্যার কথা লিখুন বা বলুন। এটি দূতাবাস EOC ও পরিবারের কাছে আপনার GPS লোকেশনসহ যাবে।', 'Describe your emergency below. Your alert and GPS coordinates will go directly to the Embassy EOC and family contacts.')}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="sos-note-field" className="text-sm font-medium text-ink">
                    {bi('কী সমস্যা হচ্ছে (ঐচ্ছিক)', 'What is happening (optional)')}
                  </label>
                  {supportsVoiceInput() && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sosListening) return
                        setSosListening(true)
                        startBanglaVoiceInput((txt) => setSosNote((p) => (p ? `${p} ${txt}` : txt)), () => setSosListening(false))
                      }}
                      className="btn btn--quiet btn--compact"
                    >
                      {sosListening ? bi('শুনছি…', 'Listening…') : bi('মুখে বলুন', 'Speak')}
                    </button>
                  )}
                </div>
                <textarea
                  id="sos-note-field"
                  rows={3}
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder={bi('যেমন: কফিল পাসপোর্ট আটকে রেখেছে বা বেতন দিচ্ছে না', 'Example: sponsor took my passport or stopped salary')}
                  className="field py-3"
                />
                {sosState === 'error' && (
                  <p role="alert" className="text-sm text-danger">
                    {bi('SOS পাঠাতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Could not dispatch SOS. Please try again.')}
                  </p>
                )}
                {sosState === 'counting' ? (
                  <div className="border border-danger bg-paper-2 p-4 text-center">
                    <div className="font-mono-fig text-3xl text-danger">{digits(sosCountdown)}</div>
                    <p className="mt-1 text-sm text-ink">
                      {bi('সেকেন্ড পরে GPS SOS পাঠানো হবে…', 'seconds before GPS SOS dispatch…')}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSosState('idle')
                          setSosCountdown(3)
                        }}
                        className="btn btn--secondary flex-1"
                      >
                        {bi('বাতিল করুন', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void sendSos()}
                        className="btn btn--danger flex-1"
                      >
                        {bi('এখনই পাঠান', 'Send now')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSosOpen(false)}
                      className="btn btn--quiet flex-1"
                    >
                      {bi('বাতিল', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSosCountdown(3)
                        setSosState('counting')
                      }}
                      disabled={sosState === 'sending'}
                      className="btn btn--danger flex-1"
                    >
                      {sosState === 'sending' ? bi('পাঠানো হচ্ছে…', 'Sending…') : bi('SOS পাঠান', 'Send SOS')}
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
