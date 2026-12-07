import { Link } from 'react-router-dom'
import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function NotFound() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('৪০৪ — পেজ পাওয়া যায়নি', '404 — Page Not Found'),
    bi('অনুরোধ করা পেজটি খুঁজে পাওয়া যায়নি।', 'The requested page could not be found.'),
    '/404',
    { noindex: true },
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Nav />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <span className="font-latin rounded-full border border-danger/25 bg-danger/10 px-3.5 py-1 text-xs font-extrabold text-danger">
          HTTP 404 · NOT FOUND
        </span>
        <h1 className="font-display mt-4 text-3xl font-bold text-ink sm:text-4xl">
          {bi('এই পেজটি পাওয়া যায়নি', 'Page Not Found')}
        </h1>
        <p className="mt-2 text-sm text-ink/70">
          {bi('আপনি যে ঠিকানায় যেতে চাইছেন তা সরানো হয়েছে বা ভুল। নিচের লিংকগুলো থেকে শুরু করুন:', 'The link may be broken or the page has been moved. Use the links below:')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/" className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">
            {bi('হোমে ফিরে যান', 'Go Home')}
          </Link>
          <Link to="/laws" className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:border-brand/40">
            {bi('আইন ও আরবি কার্ড', 'Laws & Arabic Cards')}
          </Link>
          <Link to="/agency" className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:border-brand/40">
            {bi('এজেন্সি যাচাই', 'Verify Agency')}
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
