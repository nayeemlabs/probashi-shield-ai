import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { GlobalToolsWorkbench } from '../components/GlobalToolsWorkbench'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function ToolsHub() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('২০০টি ওয়ার্ল্ড-ক্লাস প্রবাসী সুরক্ষা ফিচার ও ১৯৫ দেশ ডাটাবেজ (/tools)', '200 Global Migrant Protection Features & 195-Country Hub (/tools)'),
    bi('১৯৫ দেশের বাংলাদেশ দূতাবাস, এজেন্সি ও শ্রম আইন ডাটাবেজসহ ২০০টি প্রবাসী সুরক্ষা ও AI টুলস লাইভ চালান।', 'Run 200 world-class visible migrant protection tools backed by a 195-country diplomatic mission and labor-law database.'),
    '/tools',
  )

  return (
    <div className="min-h-screen bg-mist">
      <Nav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
        <GlobalToolsWorkbench />
      </main>
      <Footer />
    </div>
  )
}
