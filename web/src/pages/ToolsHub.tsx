import { Nav } from '../components/Nav'
import { Footer } from '../components/Footer'
import { GlobalToolsWorkbench } from '../components/GlobalToolsWorkbench'
import { usePrefs } from '../lib/prefs'
import { usePageSeo } from '../lib/seo'

export default function ToolsHub() {
  const { bi } = usePrefs()
  usePageSeo(
    bi('সব ফ্রি সেবা ও ১৯৫ দেশের দূতাবাস নম্বর (/tools)', 'All Free Migrant Services and 195-Country Hub (/tools)'),
    bi('১৯৫ দেশের বাংলাদেশ দূতাবাস, এজেন্সি ও শ্রম আইন ডাটাবেজসহ ২০০টি প্রবাসী সুরক্ষা ও AI টুলস লাইভ চালান।', 'Run 200 migrant protection tools backed by a 195-country diplomatic mission and labor-law directory.'),
    '/tools',
  )

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Nav />
      <main id="main" className="container flex-1 py-10 sm:py-14">
        <h1 className="visually-hidden">
          {bi('প্রবাসীশিল্ড ২০০+ ফ্রি সেবা ও ১৯৫ দেশের দূতাবাস হাব', 'ProbashiShield 200+ Free Migrant Services and 195-Country Hub')}
        </h1>
        <GlobalToolsWorkbench />
      </main>
      <Footer />
    </div>
  )
}
