import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function Terms() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('ব্যবহারের শর্তাবলি', 'Terms of Service'),
    bi('ProbashiShield AI ব্যবহারের শর্তাবলি, AI আইনি সহায়তা সীমাবদ্ধতা এবং এজেন্সি মডারেশন নীতি।', 'Terms of service, AI informational disclaimer, and responsible usage policy for ProbashiShield AI.'),
    '/terms',
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:py-10">
        <div>
          <span className="font-latin inline-block rounded-full border border-brand/20 bg-brand/8 px-3 py-1 text-[11px] font-bold tracking-wider text-brand">
            TERMS OF SERVICE
          </span>
          <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
            {bi('ব্যবহারের শর্তাবলি (Terms of Service)', 'Terms of Service')}
          </h1>
          <p className="mt-1.5 text-xs text-ink/60">{bi('সর্বশেষ হালনাগাদ: ৭ ডিসেম্বর ২০২৬', 'Last updated: December 7, 2026')}</p>
        </div>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('১. AI সহায়তার সীমাবদ্ধতা', '1. Informational Decision Aid (Not Legal Representation)')}</h2>
          <p>
            {bi(
              'ProbashiShield AI চুক্তিপত্রের অসংগতি ও শ্রম আইনের ধারা খুঁজে পেতে সাহায্য করে। এটি আনুষ্ঠানিক আইনি পরামর্শ বা আদালতের আইনজীবীর বিকল্প নয়, চূড়ান্ত আইনি পদক্ষেপের আগে অনুমোদিত আইনজীবী, BMET বা বাংলাদেশ দূতাবাসের পরামর্শ নিন।',
              'ProbashiShield AI highlights contract discrepancies and cites statutory Gulf/Bangladesh labor rules as an informational aid. It does not substitute for licensed legal counsel, BMET, or official Embassy representation.',
            )}
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('২. কমিউনিটি রিপোর্ট ও আপিল নীতি', '2. Community Alerts & Right of Reply')}</h2>
          <p>
            {bi(
              'প্রতারণা সংক্রান্ত সকল কমিউনিটি রিপোর্ট মডারেশন কিউতে যাচাই করা হয়। কোনো রিক্রুটিং এজেন্সি প্রোফাইল ক্লেইম বা জবাব দেওয়ার অধিকার /agency পেজ থেকে আবেদন করতে পারবে। মিথ্যা বা উদ্দেশ্যপ্রণোদিত রিপোর্ট বাতিল ও অ্যাকাউন্ট স্থগিত করা হতে পারে।',
              'Community scam submissions are held pending moderation review. Agencies hold a right of reply and may submit official license documentation via /agency to update verified records.',
            )}
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('৩. ন্যায্য ব্যবহার ও নিরাপত্তা', '3. Acceptable Use & Security')}</h2>
          <p>
            {bi(
              'অটোমেটেড অপব্যবহার, স্প্যাম আপলোড বা অন্য কারও ব্যক্তিগত তথ্য অননুমোদিতভাবে সংগ্রহ কঠোরভাবে নিষিদ্ধ।',
              'Automated abuse, spam uploads, or unauthorized access attempts against protected endpoints or other accounts are strictly prohibited.',
            )}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
