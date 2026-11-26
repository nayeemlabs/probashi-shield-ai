import { useState, type FormEvent } from 'react'
import { Nav } from '../components/Nav'
import { useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'

const benefits = [
  'বাল্ক চুক্তি অডিট, প্রতিটি কন্ট্রাক্ট স্বয়ংক্রিয় যাচাই',
  '"Verified Trust Badge", সৎ এজেন্সিদের জন্য ভেরিফাইড ব্যাজ',
  'কফিলের অভিযোগ-ইতিহাস রিপোর্ট, গ্রাহক আস্থা বাড়ায়',
  'মাসিক সাবস্ক্রিপশন, কোনো লুকানো চার্জ নেই',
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
        ownerId: user.uid, org: org.trim(), phone: phone.trim(), message: msg.trim(),
        status: 'new', createdAt: serverTimestamp(),
      })
      setDone('অনুরোধ পাঠানো হয়েছে! আমাদের টিম শীঘ্রই যোগাযোগ করবে।')
      setOrg(''); setPhone(''); setMsg('')
    } catch { setDone('পাঠাতে ব্যর্থ — আবার চেষ্টা করুন') }
    setBusy(false)
  }

  if (done) return <div className="mt-4 rounded-xl bg-safe/10 p-4 text-center text-sm font-bold text-safe">{done}</div>
  if (!user) return <p className="mt-4 text-sm text-ink/60">ফর্ম পূরণ করতে <a href="/login" className="font-bold text-brand">লগইন</a> করুন।</p>
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <input required value={org} onChange={(e) => setOrg(e.target.value)} placeholder="এজেন্সির নাম"
        className="w-full rounded-lg border border-line px-4 py-2.5 outline-none focus:border-brand" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="যোগাযোগ নম্বর (ঐচ্ছিক)"
        className="w-full rounded-lg border border-line px-4 py-2.5 outline-none focus:border-brand" />
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} placeholder="বার্তা (ঐচ্ছিক)"
        className="w-full rounded-lg border border-line px-4 py-2.5 outline-none focus:border-brand" />
      <button disabled={busy} className="w-full rounded-xl bg-safe py-3 font-bold text-white hover:opacity-90 disabled:opacity-50">
        {busy ? 'পাঠানো হচ্ছে…' : 'পার্টনারশিপ অনুরোধ পাঠান'}
      </button>
    </form>
  )
}

export default function Agency() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-brand">এজেন্সি পার্টনার প্রোগ্রাম</h1>
        <p className="mt-2 text-ink/70">
          সৎ রিক্রুটিং এজেন্সিগুলোর জন্য, আপনার কন্ট্রাক্ট যাচাই করে "Verified Trust Badge" পান, প্রতিযোগীদের থেকে এগিয়ে থাকুন।
        </p>

        <div className="mt-8 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-xl font-bold text-ink">প্ল্যান</h2>
          <ul className="mt-4 space-y-3">
            {benefits.map((b) => (
              <li key={b} className="flex items-start gap-3">
                <span className="mt-0.5 text-safe">✓</span>
                <span className="text-ink/80">{b}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-xl bg-mist p-4 text-sm text-ink/70">
            <span className="font-bold text-ink">মূল্য:</span> মাসিক ৳১৫,০০০-৳৪০,০০০ (ভলিউম অনুযায়ী)
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-xl font-bold text-ink">আগ্রহী? যোগাযোগ করুন</h2>
          <p className="mt-2 text-sm text-ink/60">
            নিচের ফর্ম পূরণ করুন — আমাদের টিম শীঘ্রই যোগাযোগ করবে।
          </p>
          <AgencyForm />
        </div>
      </main>
    </div>
  )
}
