import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, addDoc, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore'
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

interface ScamReport {
  id: string
  targetName: string
  rlOrPhone?: string
  country?: string
  category: string
  reason: string
}

export default function Agency() {
  usePageSeo('BMET এজেন্সি, কফিল যাচাই ও প্রতারণা রিপোর্ট', 'RL নম্বর ও কফিল CR নম্বর দিয়ে ৩-স্তরের এজেন্সি ট্রাস্ট স্কোর এবং কমিউনিটি প্রতারণা রিপোর্ট যাচাই করুন।', '/agency')
  const { user } = useAuth()
  const [queryText, setQueryText] = useState('')
  const [reports, setReports] = useState<ScamReport[]>([])
  const [targetName, setTargetName] = useState('')
  const [rlOrPhone, setRlOrPhone] = useState('')
  const [reportCountry, setReportCountry] = useState('সৌদি আরব')
  const [reportCat, setReportCat] = useState('বেতন কম / পেশা পরিবর্তন')
  const [reason, setReason] = useState('')
  const [reportMsg, setReportMsg] = useState('')
  const [reportBusy, setReportBusy] = useState(false)

  useEffect(() => {
    getDocs(query(collection(db, 'scamReports'), orderBy('createdAt', 'desc'), limit(12)))
      .then((s) => setReports(s.docs.map((d) => ({ id: d.id, ...d.data() } as ScamReport))))
      .catch(() => {})
  }, [])

  async function submitScamReport(e: FormEvent) {
    e.preventDefault()
    if (!user || !targetName.trim() || !reason.trim()) return
    setReportBusy(true); setReportMsg('')
    try {
      const ref = await addDoc(collection(db, 'scamReports'), {
        ownerId: user.uid,
        targetName: targetName.trim(),
        rlOrPhone: rlOrPhone.trim(),
        country: reportCountry,
        category: reportCat,
        reason: reason.trim(),
        createdAt: serverTimestamp(),
      })
      setReports((prev) => [{ id: ref.id, targetName: targetName.trim(), rlOrPhone: rlOrPhone.trim(), country: reportCountry, category: reportCat, reason: reason.trim() }, ...prev])
      setTargetName(''); setRlOrPhone(''); setReason('')
      setReportMsg('প্রতারণার রিপোর্ট প্রকাশিত হয়েছে — অন্য প্রবাসীরা এখন সতর্ক হতে পারবে ✓')
    } catch {
      setReportMsg('রিপোর্ট পাঠানো যায়নি — আবার চেষ্টা করুন')
    } finally {
      setReportBusy(false)
    }
  }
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

        {/* Community Scam Reports */}
        <section className="mt-10 grid gap-6 md:grid-cols-12">
          <div className="rounded-2xl border border-danger/25 bg-white p-6 md:col-span-5">
            <span className="font-latin rounded-full bg-danger/10 px-3 py-1 text-xs font-bold text-danger">COMMUNITY SCAM REPORT</span>
            <h2 className="mt-2.5 text-lg font-bold text-ink">দালাল বা প্রতারক এজেন্সি রিপোর্ট করুন</h2>
            <p className="mt-1 text-xs text-ink/65">ভুয়া ভিসা বা অতিরিক্ত টাকা নিলে অন্য প্রবাসীদের বাঁচাতে রিপোর্ট জমা দিন।</p>
            {reportMsg && <div className="mt-3 rounded-xl bg-safe/10 p-3 text-xs font-bold text-safe">{reportMsg}</div>}
            {!user ? (
              <p className="mt-4 text-xs text-ink/65">রিপোর্ট জমা দিতে <a href="/login" className="font-bold text-brand hover:underline">লগইন</a> করুন।</p>
            ) : (
              <form onSubmit={submitScamReport} className="mt-4 space-y-3">
                <input required minLength={2} value={targetName} onChange={(e) => setTargetName(e.target.value)} placeholder="দালাল বা এজেন্সির নাম" className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-brand" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={rlOrPhone} onChange={(e) => setRlOrPhone(e.target.value)} placeholder="RL নং বা ফোন (ঐচ্ছিক)" className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand" />
                  <select value={reportCountry} onChange={(e) => setReportCountry(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand">
                    {['সৌদি আরব', 'সংযুক্ত আরব আমিরাত', 'কাতার', 'ওমান', 'মালয়েশিয়া', 'সিঙ্গাপুর'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <select value={reportCat} onChange={(e) => setReportCat(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2 text-xs outline-none focus:border-brand">
                  {['বেতন কম / পেশা পরিবর্তন', 'অতিরিক্ত ফি দাবি', 'ভুয়া ভিসা / এয়ারপোর্ট রিজেক্ট', 'পাসপোর্ট আটক'].map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
                <textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="ঘটনার সংক্ষিপ্ত বিবরণ…" className="w-full rounded-xl border border-line px-3.5 py-2 text-sm outline-none focus:border-brand" />
                <button disabled={reportBusy} className="w-full rounded-xl bg-danger py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
                  {reportBusy ? 'জমা হচ্ছে…' : 'সতর্কতা রিপোর্ট পোস্ট করুন'}
                </button>
              </form>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-white p-6 md:col-span-7">
            <h2 className="text-lg font-bold text-ink">সাম্প্রতিক কমিউনিটি প্রতারণা সতর্কতা</h2>
            {reports.length === 0 ? (
              <p className="mt-4 text-xs text-ink/55">এখনো কোনো কমিউনিটি রিপোর্ট নেই — প্রতারণার তথ্য দিলে এখানে দেখা যাবে।</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reports.map((r) => (
                  <div key={r.id} className="rounded-xl border border-danger/20 bg-danger/5 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-danger">{r.targetName} {r.rlOrPhone ? `(${r.rlOrPhone})` : ''}</span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink/70">{r.country} · {r.category}</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-ink/80">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
