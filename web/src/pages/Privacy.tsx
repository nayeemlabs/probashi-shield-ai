import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function Privacy() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('গোপনীয়তা নীতি', 'Privacy Policy'),
    bi('ProbashiShield AI-তে আপনার পাসপোর্ট, চুক্তি ও ব্যক্তিগত তথ্যের সুরক্ষা, এনক্রিপশন ও ডেটা মুছে ফেলার নীতি।', 'How ProbashiShield AI protects migrant worker contracts, passport scans, and personal safety telemetry.'),
    '/privacy',
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:py-10">
        <div>
          <span className="font-latin inline-block rounded-full border border-safe/20 bg-safe/10 px-3 py-1 text-[11px] font-bold tracking-wider text-safe">
            PRIVACY & DATA PROTECTION
          </span>
          <h1 className="font-display mt-2.5 text-3xl font-bold text-ink sm:text-4xl">
            {bi('গোপনীয়তা নীতি (Privacy Policy)', 'Privacy Policy')}
          </h1>
          <p className="mt-1.5 text-xs text-ink/60">{bi('সর্বশেষ হালনাগাদ: ৭ ডিসেম্বর ২০২৬', 'Last updated: December 7, 2026')}</p>
        </div>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('১. আমরা কী তথ্য সংগ্রহ করি', '1. Information We Collect')}</h2>
          <p>
            {bi(
              'আপনি যখন চুক্তিপত্র অডিট, ডকুমেন্ট ভল্ট, পরিবার ট্র্যাকিং বা SOS ব্যবহার করেন, কেবল তখনই আপনার প্রদত্ত ইমেইল, ডকুমেন্ট ছবি/PDF, বেতন লেজার ও ঐচ্ছিক GPS অবস্থান নিরাপদে সংরক্ষণ করা হয়।',
              'We store only the email, uploaded contract/document images, wage records, and optional emergency GPS coordinates that you explicitly submit while using our tools.',
            )}
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('২. পাসপোর্ট ও নথিপত্রের সুরক্ষা', '2. Security & Private Storage')}</h2>
          <p>
            {bi(
              'আপলোড করা প্রতিটি নথি প্রাইভেট স্টোরেজে মালিক-ভিত্তিক অনুমোদনে রাখা হয় এবং SHA-256 হ্যাশ দিয়ে যাচাইযোগ্য থাকে। আপনার সম্মতি বা জরুরি SOS অনুরোধ ছাড়া কোনো তৃতীয় পক্ষ বা দালালের কাছে আপনার ব্যক্তিগত নথি প্রকাশ করা হয় না।',
              'Uploaded contracts and identity files are stored privately under strict owner-scoped access controls with SHA-256 integrity verification. We never sell worker data to brokers or third-party marketers.',
            )}
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/85">
          <h2 className="text-lg font-bold text-brand">{bi('৩. আপনার নিয়ন্ত্রণ ও তথ্য মুছে ফেলার অধিকার', '3. Your Control & Right to Delete')}</h2>
          <p>
            {bi(
              'আপনি যেকোনো সময় /vault এবং /audit ইতিহাস থেকে আপনার সংরক্ষিত ডকুমেন্ট বা অডিট রেকর্ড মুছে ফেলতে পারেন। অ্যাকাউন্ট বা ডেটা সংক্রান্ত সহায়তার জন্য প্রবাসী কল্যাণ ও দূতাবাস সহায়তা ডেস্ক অথবা এজেন্সি যোগাযোগ ফর্ম ব্যবহার করুন।',
              'You can delete saved documents from /vault and audit history entries at any time directly inside your dashboard.',
            )}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
