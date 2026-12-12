import { Link } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'

export function Footer() {
  const { t, lang, bi } = usePrefs()
  return (
    <footer className="no-print border-t border-line bg-white pt-10 pb-24 text-sm text-ink/70 md:pb-10">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <img src="/brand/logo-1024.png" alt="ProbashiShield AI" className="h-9 w-9 rounded-lg" />
            <div>
              <div className="font-bold text-brand">প্রবাসীশিল্ড এআই · ProbashiShield AI</div>
              <div className="text-xs text-ink/60">{t('footer.line1')}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <Link to="/audit" className="hover:text-brand">{bi('চুক্তি চেক', 'Check Contract')}</Link>
            <Link to="/agency" className="hover:text-brand">{bi('এজেন্সি চেক', 'Check Agency')}</Link>
            <Link to="/laws" className="hover:text-brand">{bi('আইন ও হেল্পলাইন', 'Laws & Help')}</Link>
            <Link to="/tools" className="hover:text-brand">{bi('সব সেবা', 'All Services')}</Link>
            <Link to="/jobs" className="hover:text-brand">{bi('দালাল ছাড়া চাকরি', 'Direct Jobs')}</Link>
            <Link to="/docs" className="hover:text-brand">{lang === 'bn' ? 'গাইড' : 'Guide'}</Link>
            <Link to="/opensource" className="hover:text-brand">{bi('ডেভেলপার API', 'Developers')}</Link>
            <Link to="/privacy" className="hover:text-brand">{bi('গোপনীয়তা', 'Privacy')}</Link>
            <Link to="/terms" className="hover:text-brand">{bi('শর্তাবলি', 'Terms')}</Link>
          </div>
        </div>
        <div className="mt-6 flex flex-col justify-between gap-2 border-t border-line pt-5 text-xs text-ink/50 sm:flex-row">
          <p>{t('footer.line2')}</p>
          <p className="font-latin">Team CLYBo · CloudCamp BD · Privacy-First Migrant Protection</p>
        </div>
      </div>
    </footer>
  )
}
