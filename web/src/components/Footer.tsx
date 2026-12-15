import { Link } from 'react-router-dom'
import { usePrefs } from '../lib/prefs'

export function Footer() {
  const { t, lang, bi, digits } = usePrefs()

  const links = [
    { to: '/audit', label: bi('চুক্তি চেক', 'Check Contract') },
    { to: '/agency', label: bi('এজেন্সি চেক', 'Check Agency') },
    { to: '/laws', label: bi('আইন ও হেল্পলাইন', 'Laws and Help') },
    { to: '/tools', label: bi('সব সেবা', 'All Services') },
    { to: '/jobs', label: bi('সরাসরি চাকরি', 'Direct Jobs') },
    { to: '/verify', label: bi('সার্টিফিকেট চেক', 'Verify License') },
    { to: '/docs', label: lang === 'bn' ? 'ব্যবহার গাইড' : 'Guide' },
    { to: '/opensource', label: bi('ডেভেলপার API', 'Developers') },
    { to: '/privacy', label: bi('গোপনীয়তা', 'Privacy') },
    { to: '/terms', label: bi('শর্তাবলি', 'Terms') },
  ]

  return (
    <footer className="no-print border-t border-rule bg-paper-2 pt-10 pb-[calc(6rem+env(safe-area-inset-bottom))] text-sm text-ink-2 sm:pt-12 md:pb-12">
      <div className="container">
        <div className="grid gap-8 md:grid-cols-12 md:items-start desktop:gap-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-rule bg-paper p-1">
                <img
                  src="/brand/logo-1024.png"
                  alt=""
                  width={26}
                  height={26}
                  className="h-6 w-6 object-contain"
                />
              </span>
              <span className="font-display text-xl text-ink">
                {bi('প্রবাসীশিল্ড এআই', 'ProbashiShield AI')}
              </span>
            </div>
            <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-ink-2">
              {t('footer.line1')} {t('footer.line2')}
            </p>
          </div>

          <nav
            aria-label={bi('ফুটার লিংক', 'Footer links')}
            className="grid grid-cols-2 gap-2 md:col-span-7 md:flex md:flex-wrap md:justify-end md:gap-x-6 md:gap-y-3"
          >
            {links.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex min-h-[44px] items-center whitespace-nowrap text-sm text-ink-2 no-underline transition-colors hover:text-accent hover:underline md:min-h-[36px] lg:min-h-0"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-rule pt-5 text-xs text-muted sm:flex-row">
          <p>
            {bi(
              `জরুরি সরকারি প্রবাসী হেল্পলাইন ${digits('16135')} (বাংলাদেশ, ${digits('24')} ঘণ্টা খোলা)।`,
              'Bangladesh official migrant helpline 16135 (24/7).',
            )}
          </p>
          <p>{bi('টিম ক্লাইবো, ক্লাউডক্যাম্প বাংলাদেশ, প্রাইভেসি-ফার্স্ট ওপেন সোর্স প্রজেক্ট।', 'Team CLYBo, CloudCamp BD, privacy-first open-source public utility.')}</p>
        </div>
      </div>
    </footer>
  )
}
