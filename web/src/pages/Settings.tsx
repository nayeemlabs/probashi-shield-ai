import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'
import { db } from '../lib/firebase'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'

interface UserProfileDoc {
  name?: string
  photoURL?: string | null
  country?: string
  emergencyPhone?: string
}

export default function Settings() {
  const { user, claims, loading, resetPassword, signOut } = useAuth()
  const { bi } = usePrefs()
  usePageSeo(
    bi('অ্যাকাউন্ট সেটিংস', 'Account Settings'),
    bi('ব্যক্তিগত প্রোফাইল ও জরুরি নম্বর সেটিংস।', 'Manage account profile and emergency contact settings.'),
    '/settings',
    { noindex: true },
  )
  const [profile, setProfile] = useState<UserProfileDoc>({})
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user) return
    getDoc(doc(db, 'users', user.uid))
      .then((s) => {
        const d = (s.data() ?? {}) as UserProfileDoc
        setProfile({
          name: d.name ?? user.displayName ?? '',
          photoURL: d.photoURL ?? user.photoURL ?? null,
          country: d.country ?? '',
          emergencyPhone: d.emergencyPhone ?? '',
        })
      })
      .catch(() => {})
  }, [user])

  if (loading) return <div className="flex min-h-screen items-center justify-center text-ink/50">লোড হচ্ছে…</div>
  if (!user) return <Navigate to="/login" replace />

  async function onAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f || !user) return
    setErr('')
    try {
      const img = await createImageBitmap(f)
      const side = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 160
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160)
      img.close()
      // Store compact inline JPEG data URL directly in user profile so <img> never fails 401 auth
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      await setDoc(doc(db, 'users', user.uid), { photoURL: dataUrl, updatedAt: serverTimestamp() }, { merge: true })
      setProfile((p) => ({ ...p, photoURL: dataUrl }))
      setMsg(bi('প্রোফাইল ছবি আপডেট হয়েছে ✓', 'Profile photo updated ✓'))
      setTimeout(() => setMsg(''), 2500)
    } catch {
      setErr(bi('ছবি আপডেট করা যায়নি', 'Failed to process image'))
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setSaving(true); setErr(''); setMsg('')
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          name: (profile.name ?? '').trim(),
          country: (profile.country ?? '').trim(),
          emergencyPhone: (profile.emergencyPhone ?? '').trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      )
      setMsg(bi('প্রোফাইল তথ্য সংরক্ষিত হয়েছে ✓', 'Profile settings saved ✓'))
      setTimeout(() => setMsg(''), 2500)
    } catch {
      setErr(bi('সেভ করা যায়নি', 'Failed to save profile'))
    } finally {
      setSaving(false)
    }
  }

  const avatarSrc = profile.photoURL || user.photoURL

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:py-10">
        <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
          ACCOUNT SETTINGS
        </span>
        <h1 className="font-display mt-2 text-3xl font-bold text-ink">{bi('প্রোফাইল সেটিংস', 'Profile Settings')}</h1>

        {msg && <div className="mt-4 rounded-xl bg-safe/10 px-4 py-2.5 text-xs font-bold text-safe">{msg}</div>}
        {err && <div className="mt-4 rounded-xl bg-danger/10 px-4 py-2.5 text-xs font-bold text-danger">{err}</div>}

        <section className="mt-6 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-ink">{bi('প্রোফাইল ছবি', 'Profile Photo')}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Avatar" className="h-20 w-20 rounded-full object-cover ring-2 ring-brand/20" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand/10 text-2xl font-bold text-brand">
                {(profile.name || user.email || '?')[0].toUpperCase()}
              </div>
            )}
            <div className="space-y-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatar} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className="min-h-[48px] rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-dark">
                  {bi('ছবি আপলোড', 'Upload Photo')}
                </button>
                {profile.photoURL && (
                  <button
                    type="button"
                    onClick={async () => {
                      await setDoc(doc(db, 'users', user.uid), { photoURL: null, updatedAt: serverTimestamp() }, { merge: true })
                      setProfile((p) => ({ ...p, photoURL: null }))
                    }}
                    className="min-h-[48px] rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink/70 hover:text-danger"
                  >
                    {bi('ছবি সরান', 'Remove')}
                  </button>
                )}
              </div>
              <p className="text-xs text-ink/55">{bi('স্বয়ংক্রিয়ভাবে বর্গাকার (১৬০×১৬০px JPEG) হিসেবে সেভ হয়।', 'Auto-cropped to 160×160px square JPEG.')}</p>
            </div>
          </div>
        </section>

        <form onSubmit={saveProfile} className="mt-6 space-y-4 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-ink">{bi('ব্যক্তিগত ও জরুরি তথ্য', 'Personal & Emergency Info')}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-ink/70">{bi('পূর্ণ নাম', 'Full Name')}</label>
              <input value={profile.name ?? ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="আপনার নাম" className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink/70">{bi('কর্মরত / গন্তব্য দেশ', 'Destination Country')}</label>
              <input value={profile.country ?? ''} onChange={(e) => setProfile({ ...profile, country: e.target.value })} placeholder="যেমন: Saudi Arabia" className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-ink/70">{bi('পরিবারের জরুরি নম্বর', 'Family Emergency Phone')}</label>
            <input value={profile.emergencyPhone ?? ''} onChange={(e) => setProfile({ ...profile, emergencyPhone: e.target.value })} placeholder="+8801XXXXXXXXX" className="w-full rounded-xl border border-line px-3.5 py-2.5 font-latin text-sm outline-none focus:border-brand" />
          </div>
          <button disabled={saving} className="min-h-[48px] rounded-xl bg-safe px-6 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
            {saving ? bi('সেভ হচ্ছে…', 'Saving…') : bi('তথ্য সেভ করুন', 'Save Profile')}
          </button>
        </form>

        <section className="mt-6 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-ink">{bi('অ্যাকাউন্ট, নিরাপত্তা ও রোল স্ট্যাটাস', 'Account Security & RBAC Status')}</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="shrink-0 text-ink/60">{bi('ইমেইল', 'Email')}</dt>
              <dd className="flex items-center gap-2 truncate font-latin font-medium">
                <span className="truncate">{user.email}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${user.emailVerified ? 'bg-safe/15 text-safe' : 'bg-warn/15 text-warn'}`}>
                  {user.emailVerified ? 'Verified ✓' : 'Unverified'}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4"><dt className="shrink-0 text-ink/60">{bi('রোল (JWT Claim)', 'Role (JWT Claim)')}</dt><dd className="rounded-full bg-brand/10 px-2.5 py-0.5 font-latin text-xs font-bold uppercase text-brand">{claims.role}</dd></div>
            <div className="flex items-center justify-between gap-4"><dt className="shrink-0 text-ink/60">UID</dt><dd className="truncate font-latin text-xs font-medium text-ink/70">{user.uid}</dd></div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line pt-4">
            {user.email && (
              <button
                type="button"
                onClick={async () => {
                  setMsg(''); setErr('')
                  try {
                    await resetPassword(user.email!)
                    setMsg(bi('পাসওয়ার্ড পরিবর্তনের লিংক আপনার ইমেইলে পাঠানো হয়েছে ✓', 'Password reset link sent to your email ✓'))
                  } catch {
                    setErr(bi('রিসেট লিংক পাঠানো যায়নি', 'Could not send password reset email'))
                  }
                }}
                className="min-h-[48px] rounded-xl border border-brand/30 bg-brand/8 px-4 py-2 text-xs font-bold text-brand hover:bg-brand/15"
              >
                🔑 {bi('পাসওয়ার্ড পরিবর্তন / রিসেট', 'Reset Password')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([
                  JSON.stringify({ uid: user.uid, email: user.email, emailVerified: user.emailVerified, role: claims.role, profile }, null, 2),
                ], { type: 'application/json' })
                const a = document.createElement('a')
                a.href = URL.createObjectURL(blob)
                a.download = 'probashishield-my-profile.json'
                a.click()
              }}
              className="min-h-[48px] rounded-xl border border-line bg-[var(--color-surface-2)] px-4 py-2 text-xs font-bold text-ink hover:border-brand/40"
            >
              ⬇ {bi('প্রোফাইল JSON ডাউনলোড', 'Export Data JSON')}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-[48px] rounded-xl border border-danger/30 bg-danger/8 px-4 py-2 text-xs font-bold text-danger hover:bg-danger/15"
            >
              🚪 {bi('লগ আউট', 'Sign Out')}
            </button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
