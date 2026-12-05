import { useMemo, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { GRAPH_AGENCIES, GRAPH_KAFILS } from '../lib/rag'
import { usePageSeo } from '../lib/seo'

const tierBadge: Record<string, { label: string; cls: string; dot: string }> = {
  VERIFIED_ACTIVE: { label: 'Green Tier · BMET অনুমোদিত', cls: 'bg-safe/10 text-safe border-safe/30', dot: 'bg-safe' },
  UNDER_SURVEILLANCE: { label: 'Amber Tier · নজরদারিতে', cls: 'bg-warn/10 text-warn border-warn/30', dot: 'bg-warn' },
  UNREGISTERED_FRAUD: { label: 'Red Tier · অননুমোদিত দালাল', cls: 'bg-danger/10 text-danger border-danger/30', dot: 'bg-danger' },
}

const benefits = [
  'বাল্ক চুক্তি অডিট — প্রতিটি কন্ট্রাক্ট স্বয়ংক্রিয় AI যাচাই',
  '"Verified Trust Badge" — সৎ এজেন্সিদের জন্য ডিজিটাল সিল',
  'কফিলের অভিযোগ-ইতিহাস ও WPS ট্র্যাকিং রিপোর্ট',
  'BMET কমপ্লায়েন্স ড্যাশবোর্ড ও মাসিক স্বচ্ছতা স্কোর',
]

function AgencyForm() {
  const { user } = useAuth()
  const [org, setOrg] = useState('')
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!user || !org.trim()) return
    setBusy(true)
    try {
      await addDoc(collection(db, 'agencyRequests'), {
        ownerId: user.uid,
        org: org.trim(),
        phone: phone.trim(),
        message: msg.trim(),
        status: 'new',
        createdAt: serverTimestamp(),
      })
      setDone('অনুরোধ পাঠানো হয়েছে! আমাদের টিম শীঘ্রই যোগাযোগ করবে।')
      setOrg(''); setPhone(''); setMsg('')
    } catch { setDone('পাঠাতে ব্যর্থ — আবার চেষ্টা করুন') }
    setBusy(false)
  }

  if (done) return <div className="mt-4 rounded-xl bg-safe/10 p-4 text-center text-sm font-bold text-safe">{done}</div>
  if (!user) return <p className="mt-4 text-sm text-ink/65">ফর্ম পূরণ করতে <a href="/login" className="font-bold text-brand hover:underline">লগইন</a> করুন।</p>
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <input required value={org} onChange={(e) => setOrg(e.target.value)} placeholder="এজেন্সির নাম (যেমন: Green Bengal Overseas, RL-1428)"
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="যোগাযোগ নম্বর (ঐচ্ছিক)"
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} placeholder="বার্তা (ঐচ্ছিক)"
        className="w-full rounded-xl border border-line px-4 py-2.5 text-sm outline-none focus:border-brand" />
      <button disabled={busy} className="w-full rounded-xl bg-safe py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50">
        {busy ? 'পাঠানো হচ্ছে…' : 'পার্টনারশিপ অনুরোধ পাঠান'}
      </button>
    </form>
  )
}

export default function Agency() {
  usePageSeo('BMET এজেন্সি ও কফিল যাচাই', 'RL নম্বর ও কফিল CR নম্বর দিয়ে ৩-স্তরের (Green/Amber/Red) রিক্রুটিং এজেন্সি ট্রাস্ট স্কোর যাচাই করুন।', '/agency')
  const [queryText, setQueryText] = useState('')
  const agencies = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return Object.values(GRAPH_AGENCIES).filter((a) =>
      !q || a.name.toLowerCase().includes(q) || (a.rlNumber ?? '').toLowerCase().includes(q) || a.proprietor.toLowerCase().includes(q))
  }, [queryText])

  const kafils = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return Object.values(GRAPH_KAFILS).filter((k) =>
      !q || k.nameEn.toLowerCase().includes(q) || k.crNumber.includes(q) || k.city.toLowerCase().includes(q))
  }, [queryText])

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <span className="font-latin inline-block rounded-full bg-safe/10 px-3 py-1 text-xs font-bold text-safe">
          BMET 3-TIER KNOWLEDGE GRAPH
        </span>
        <h1 className="mt-2 text-3xl font-bold text-brand">এজেন্সি ও কফিল যাচাই কেন্দ্র</h1>
        <p className="mt-1 text-sm text-ink/70">
          RL নম্বর বা নাম লিখে রিক্রুটিং এজেন্সি ও সৌদি কফিলের ট্রাস্ট স্কোর এবং অভিযোগ ইতিহাস যাচাই করুন।
        </p>

        {/* Live Graph Search */}
        <div className="mt-6 rounded-2xl border border-line bg-white p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="সার্চ করুন: RL-1428, RL-0892, Hasan Dalal, Al-Bashaer বা CR নম্বর…"
              className="flex-1 rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
            />
            {queryText && (
              <button onClick={() => setQueryText('')} className="rounded-xl border border-line px-4 py-3 text-xs font-bold text-ink/75 hover:border-brand/40">
                মুছুন
              </button>
            )}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs font-semibold text-ink/65">
            <span>ফলাফল: এজেন্সি {agencies.length} · কফিল {kafils.length}</span>
            {queryText && <span className="font-latin">Filter: “{queryText}”</span>}
          </div>
        </div>

        {/* Agency Cards */}
        {(agencies.length > 0 || !queryText) && (
          <>
            <h2 className="mt-8 mb-4 text-lg font-bold text-ink">এজেন্সি প্রোফাইল (BMET ৩-স্তর)</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {agencies.map((a) => {
                const badge = tierBadge[a.status]
                const cleanSafety = Math.max(0, 100 - a.complaintCount * 5)
                return (
                  <div key={a.id} className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badge.cls}`}>
                        <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
                        {badge.label}
                      </span>
                      <h3 className="mt-3 text-base font-bold text-ink">{a.name}</h3>
                      <p className="mt-0.5 font-latin text-xs text-ink/60">
                        {a.rlNumber ? `License: ${a.rlNumber}` : 'Unregistered Broker'} · {a.proprietor}
                      </p>
                      <p className="mt-3 text-xs leading-relaxed text-ink/75">{a.notesBn}</p>
                    </div>
                    <div className="mt-4 space-y-2.5 border-t border-line pt-3">
                      {[
                        { label: 'Trust Score', val: a.trustScore, text: `${a.trustScore}/100`, bar: a.trustScore >= 80 ? 'bg-safe' : a.trustScore >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: 'WPS Compliance', val: a.wpsComplianceRate, text: `${a.wpsComplianceRate}%`, bar: a.wpsComplianceRate >= 80 ? 'bg-safe' : a.wpsComplianceRate >= 50 ? 'bg-warn' : 'bg-danger' },
                        { label: 'Complaint Safety', val: cleanSafety, text: `${a.complaintCount} complaints`, bar: cleanSafety >= 80 ? 'bg-safe' : cleanSafety >= 50 ? 'bg-warn' : 'bg-danger' },
                      ].map((m) => (
                        <div key={m.label}>
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-ink/60">{m.label}</span>
                            <span className="font-latin text-ink">{m.text}</span>
                          </div>
                          <div
                            className="trust-bar mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-2)]"
                            role="progressbar"
                            aria-label={m.label}
                            aria-valuenow={Math.round(m.val)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${Math.min(100, Math.max(4, m.val))}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {queryText && agencies.length === 0 && (
          <div className="mt-6 rounded-2xl border border-line bg-white p-4 text-xs font-medium text-ink/70">
            “{queryText}”-এর জন্য কোনো রিক্রুটিং এজেন্সি রেকর্ড নেই — {kafils.length > 0 ? 'নিচে কফিল/নিয়োগকর্তা রেকর্ড দেখুন।' : 'অন্য নাম বা RL নম্বর দিয়ে খুঁজুন।'}
          </div>
        )}

        {/* Kafil Graph Lookup */}
        {kafils.length > 0 && (
          <>
            <h2 className="mt-10 mb-4 text-lg font-bold text-ink">নিয়োগকর্তা / কফিল নলেজ গ্রাফ (CR Lookup)</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {kafils.map((k) => (
                <div key={k.id} className="rounded-2xl border border-line bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-ink">{k.nameEn}</div>
                      <div dir="rtl" className="text-xs text-ink/60">{k.nameAr}</div>
                      <div className="mt-1 font-latin text-xs text-ink/55">CR: {k.crNumber} · {k.city}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 font-latin text-xs font-bold ${
                      k.trustScore < 50 ? 'bg-danger/10 text-danger' : 'bg-safe/10 text-safe'
                    }`}>
                      {k.trustScore}/100
                    </span>
                  </div>
                  {k.complaintHistory.length > 0 ? (
                    <ul className="mt-3 space-y-1 rounded-xl border border-danger/20 bg-danger/5 p-3 font-latin text-xs text-danger">
                      {k.complaintHistory.map((c) => <li key={c}>• {c}</li>)}
                    </ul>
                  ) : (
                    <div className="mt-3 rounded-xl border border-safe/20 bg-safe/5 p-3 text-xs font-semibold text-safe">
                      ✓ কোনো বকেয়া বেতন বা পাসপোর্ট আটকের অভিযোগ নেই
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {queryText && kafils.length === 0 && agencies.length > 0 && (
          <p className="mt-6 text-xs text-ink/55">“{queryText}”-এর সাথে মিলে এমন কোনো আলাদা কফিল রেকর্ড নেই।</p>
        )}

        {/* Agency Partner Application */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-xl font-bold text-ink">এজেন্সি পার্টনার প্রোগ্রাম</h2>
            <p className="mt-1 text-xs text-ink/60">সৎ রিক্রুটিং এজেন্সিদের জন্য Verified Trust Badge</p>
            <ul className="mt-4 space-y-3">
              {benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 font-bold text-safe">✓</span>
                  <span className="text-ink/80">{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl border border-line bg-[var(--color-surface-2)] p-4 text-sm text-ink/75">
              <span className="font-bold text-ink">মাসিক প্ল্যান:</span> ৳১৫,০০০ – ৳৪০,০০০ (ভলিউম অনুযায়ী)
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-6">
            <h2 className="text-xl font-bold text-ink">ভেরিফায়েড ব্যাজের জন্য আবেদন করুন</h2>
            <p className="mt-1 text-xs text-ink/60">নিচের ফর্ম পূরণ করুন — আমাদের টিম যাচাই করে যোগাযোগ করবে।</p>
            <AgencyForm />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
