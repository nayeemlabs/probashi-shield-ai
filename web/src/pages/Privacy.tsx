import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function Privacy() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('গোপনীয়তা ও ডেটা সুরক্ষা নীতি (PDPA 2026)', 'Privacy and Data Protection Policy (PDPA 2026)'),
    bi('ProbashiShield AI-তে আপনার পাসপোর্ট, চুক্তি ও ব্যক্তিগত তথ্যের সুরক্ষা, থার্ড-পার্টি প্রসেসর, রিটেনশন, ক্রস-বর্ডার ট্রান্সফার এবং ডেটা মুছে ফেলার পূর্ণাঙ্গ নীতি।', 'Full disclosure of data collection, third-party AI/cloud processors, retention, cross-border transfer, consent withdrawal, and right to erasure aligned with Bangladesh PDPA 2026.'),
    '/privacy',
  )

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="border-b border-rule pb-6">
            <h1 className="font-display text-ink">
              {bi('গোপনীয়তা ও ডেটা সুরক্ষা নীতি', 'Privacy and data protection policy')}
            </h1>
            <p className="lead mt-3 text-ink-2">
              {bi(
                'বাংলাদেশের Personal Data Protection Act, 2026 (Act No. 63 of 2026)-এর মূলনীতি অনুসরণ করে আপনার ব্যক্তিগত নথি, অবস্থান ও সম্মতির পূর্ণাঙ্গ বিবরণ।',
                'Transparent disclosure of how migrant worker documents, consent, cross-border AI processing, and deletion rights are handled in alignment with Bangladesh Personal Data Protection Act, 2026 (Act No. 63 of 2026).',
              )}
            </p>
            <p className="font-mono-fig mt-3 text-xs text-muted">
              {bi('সর্বশেষ হালনাগাদ: ১৫ ডিসেম্বর ২০২৬', 'Last updated: December 15, 2026')}
            </p>
          </div>

          <div className="mt-8 divide-y divide-rule border-b border-rule">
            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('১. আমরা কী তথ্য সংগ্রহ করি', '1. Information we collect')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'আপনি যখন চুক্তিপত্র যাচাই (/audit), নিরাপদ ভল্ট (/vault), পরিবার ট্র্যাকিং (/family) বা জরুরি SOS ব্যবহার করেন, কেবল তখনই আপনার স্বেচ্ছায় দেওয়া ইমেইল, চুক্তি বা ভিসার ছবি/PDF, বেতন-খরচের রেকর্ড এবং ঐচ্ছিক GPS লোকেশন সংরক্ষণ করা হয়। আপনার ব্যক্তিগত তথ্য কখনোই কোনো দালাল, এজেন্সি বা বিজ্ঞাপনদাতার কাছে বিক্রি করা হয় না।',
                  'We collect only the information you voluntarily submit when using contract audits (/audit), the document vault (/vault), family tracking (/family), or emergency SOS: your account email, uploaded contract or visa files, wage ledger entries, and optional GPS coordinates. Worker data is never sold to brokers, agencies, or advertisers.',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('২. থার্ড-পার্টি প্রসেসর ও AI সেবা', '2. Third-party processors and AI services')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'ছবির প্রথম ধাপের OCR (Tesseract.js) এবং ফটো ফরেনসিক (HTML5 Canvas ELA) সরাসরি আপনার নিজের ডিভাইসের ব্রাউজারেই চলে। এরপর বিশ্লেষণ ও নিরাপদ সংরক্ষণের জন্য নিচের থার্ড-পার্টি ক্লাউড ও AI প্রসেসর ব্যবহৃত হয়:',
                  'First-pass OCR (Tesseract.js) and photo forensics (HTML5 Canvas ELA) run locally inside your browser before upload. For secure storage, authentication, and AI document reasoning, we use the following third-party processors:',
                )}
              </p>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-ink-2">
                <li>
                  <strong className="font-medium text-ink">Cloudflare (Pages, Workers, R2, KV, Workers AI):</strong>{' '}
                  {bi('ওয়েব হোস্টিং, এজ API রাউটিং, মালিক-ভিত্তিক প্রাইভেট R2 ফাইল স্টোরেজ, রেট-লিমিট ও ফলব্যাক AI ইনফারেন্স।', 'Edge hosting, API routing, owner-scoped private R2 file storage, rate-limit caching, and fallback AI inference.')}
                </li>
                <li>
                  <strong className="font-medium text-ink">Google Firebase (Authentication &amp; Firestore):</strong>{' '}
                  {bi('লগইন প্রমাণীকরণ (RS256 JWT) এবং রোল-ভিত্তিক (RBAC) অডিট, ভল্ট ও SOS রেকর্ড সংরক্ষণ।', 'Account authentication (RS256 JWT) and role-based (RBAC) storage for audits, vault metadata, and SOS records.')}
                </li>
                <li>
                  <strong className="font-medium text-ink">Google Gemini API &amp; Groq API:</strong>{' '}
                  {bi('আরবি ও ইংরেজি চুক্তিপত্রের শর্ত বিশ্লেষণ এবং সহজ বাংলা সারাংশ তৈরির জন্য। প্রম্পট পাঠানোর আগে অপ্রয়োজনীয় ব্যক্তিগত পরিচয়পত্র নম্বর কমিয়ে (PII minimization) পাঠানো হয়।', 'Multimodal Arabic/English contract analysis and plain-Bangla summaries, with PII minimization applied prior to inference.')}
                </li>
              </ul>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৩. তথ্য সংরক্ষণের মেয়াদ (Retention Policy)', '3. Data retention schedule')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'আমরা তথ্য সংরক্ষণের ক্ষেত্রে স্বচ্ছ নীতি মেনে চলি: (ক) আপনার /vault ও /audit-এ রাখা নথিগুলো আপনি নিজে মুছে ফেলা বা অ্যাকাউন্ট ডিলিট করার আগ পর্যন্ত কেবল আপনার অ্যাকাউন্টের অধীনে প্রাইভেট থাকে; (খ) রেট-লিমিট ও পাবলিক OSINT সার্চের অস্থায়ী KV ক্যাশ কয়েক মিনিট থেকে সর্বোচ্চ ২৪ ঘণ্টার মধ্যে স্বয়ংক্রিয়ভাবে মুছে যায়; (গ) নিষ্ক্রিয় অবজেক্টগুলোর জন্য R2 ৯০-দিনের লাইফসাইকেল পার্জ পলিসি অবকাঠামোগত সুরক্ষা হিসেবে পর্যায়ক্রমে যুক্ত করা হচ্ছে এবং বর্তমান পাইলট ধাপে আপনি যেকোনো সময় নিজ হাতে তাৎক্ষণিক ডিলিট করতে পারবেন।',
                  'We follow an honest retention model: (a) files saved in /vault and /audit remain private under your account until you delete them or request account erasure; (b) ephemeral KV rate-limit and public OSINT cache entries expire automatically via TTL within minutes to 24 hours; (c) automated 90-day R2 object lifecycle expiry is being rolled out as an infrastructure safeguard alongside instant self-service deletion available today.',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৪. ক্রস-বর্ডার ডেটা ট্রান্সফার', '4. Cross-border data transfer')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'Cloudflare, Google Firebase, Gemini ও Groq-এর সার্ভার বাংলাদেশের বাইরে অবস্থিত হওয়ায় আপনার আপলোড করা নথি ও AI অনুরোধ TLS 1.3 এনক্রিপশনের মাধ্যমে সীমান্ত পেরিয়ে প্রসেস হয়। গন্তব্য দেশের (যেমন সৌদি আরবের PDPL) এবং বাংলাদেশের PDPA 2026-এর সাথে সামঞ্জস্য রেখে কেবল ন্যূনতম প্রয়োজনীয় তথ্য প্রসেস করা হয় এবং কঠোর RBAC অ্যাক্সেস কন্ট্রোল বজায় রাখা হয়।',
                  'Because Cloudflare, Google Firebase, Gemini, and Groq operate global cloud infrastructure outside Bangladesh, uploaded documents and AI requests are transmitted across borders over TLS 1.3. We apply strict RBAC access controls and data minimization aligned with Bangladesh PDPA 2026 and destination-corridor privacy principles (including Saudi PDPL).',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৫. স্পষ্ট সম্মতি ও সম্মতি প্রত্যাহার (Consent & Withdrawal)', '5. Explicit consent and withdrawal')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'কোনো চুক্তি, ভিসা বা GPS লোকেশন দেওয়া সম্পূর্ণ ঐচ্ছিক। আপনার স্পষ্ট সম্মতি বা সক্রিয় জরুরি SOS অনুরোধ ছাড়া কোনো তথ্য তৃতীয় পক্ষ, দালাল বা এজেন্সির কাছে প্রকাশ করা হয় না। আপনি যেকোনো সময় সম্মতি প্রত্যাহার করতে পারেন: ব্রাউজার থেকে লোকেশন অনুমতি বন্ধ করে, /vault থেকে নথি মুছে ফেলে, লগ-আউট করে অথবা অ্যাকাউন্ট মুছে ফেলার অনুরোধ পাঠিয়ে।',
                  'Submitting any contract, visa file, or emergency GPS location is strictly voluntary. We never disclose your personal documents or location to brokers, agencies, or third parties without your explicit consent or an active emergency SOS request triggered by you. You may withdraw consent at any time by revoking browser GPS access, deleting files in /vault, signing out, or requesting full account erasure.',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৬. তথ্য ও অ্যাকাউন্ট মুছে ফেলার অধিকার (Right to Erasure)', '6. Right to erasure and deletion timeline')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'আপনি যেকোনো সময় /vault এবং /audit পাতা থেকে নিজের সংরক্ষিত নথি ও অডিট রেকর্ড সাথে সাথে (তাৎক্ষণিক) মুছে ফেলতে পারেন। সম্পূর্ণ অ্যাকাউন্ট ও সংশ্লিষ্ট সব ডেটা মুছে ফেলতে /settings অথবা নিচের প্রাইভেসি ইমেইলে অনুরোধ করলে ৭ কর্মদিবসের মধ্যে প্রাইমারি ডেটা মুছে ফেলা হয় এবং সর্বোচ্চ ৩০ দিনের মধ্যে ব্যাকআপ রোটেশন সম্পন্ন হয়।',
                  'You can immediately delete individual documents and audit records inside /vault and /audit at any time. To request full account and profile erasure, use /settings or email our privacy contact below; primary records are erased within 7 business days and residual backup rotation completes within 30 days.',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৭. নিরাপত্তা ও ডেটা ব্রিচ নোটিফিকেশন', '7. Security controls and breach notification')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'সব সংযোগে HSTS ও TLS 1.3, Firestore RBAC, মালিক-ভিত্তিক R2 অ্যাক্সেস, SHA-256 হ্যাশ যাচাই এবং SSRF সুরক্ষা সক্রিয় আছে। কোনো অননুমোদিত অ্যাক্সেস বা ব্যক্তিগত ডেটা ব্রিচ শনাক্ত হলে ক্ষতিগ্রস্ত ব্যবহারকারীদের দ্রুত অবহিত করা হবে এবং প্রয়োজনীয় প্রতিরোধমূলক ব্যবস্থা নেওয়া হবে।',
                  'We enforce HSTS and TLS 1.3 transport encryption, Firestore RBAC, owner-scoped R2 object serving, SHA-256 integrity hashing, and SSRF protection. If a personal data breach affecting user records is detected, we will notify impacted users promptly and take remediation steps.',
                )}
              </p>
            </section>

            <section className="py-7">
              <h2 className="text-2xl text-ink">
                {bi('৮. প্রাইভেসি যোগাযোগ (Data Protection Contact)', '8. Privacy and data protection contact')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {bi(
                  'আপনার ডেটা অ্যাক্সেস, সংশোধন, সম্মতি প্রত্যাহার বা অ্যাকাউন্ট মুছে ফেলার অনুরোধের জন্য আমাদের ডেটা প্রটেকশন ডেস্কে যোগাযোগ করুন:',
                  'For data access, correction, consent withdrawal, or account erasure requests, contact our Data Protection desk:',
                )}
              </p>
              <dl className="mt-4 grid gap-4 border border-rule bg-paper-2 p-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">{bi('প্রাইভেসি ইমেইল (DPO ডেস্ক)', 'Privacy desk email')}</dt>
                  <dd className="font-mono-fig mt-1 text-ink">
                    <a href="mailto:privacy@probashishield.org" className="link-signal">
                      privacy@probashishield.org
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{bi('সিকিউরিটি ও ওপেন-সোর্স চ্যানেল', 'Security and open-source channel')}</dt>
                  <dd className="mt-1">
                    <a
                      href="https://github.com/nayeemlabs/probashi-shield-ai/security"
                      target="_blank"
                      rel="noreferrer"
                      className="link-signal"
                    >
                      github.com/nayeemlabs/probashi-shield-ai
                    </a>
                  </dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-4 text-sm">
                <Link to="/vault" className="link-signal font-medium">
                  {bi('নিরাপদ ভল্ট খুলুন (/vault)', 'Open document vault (/vault)')}
                </Link>
                <Link to="/terms" className="link-signal font-medium">
                  {bi('ব্যবহারের শর্তাবলি (/terms)', 'Terms of service (/terms)')}
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
