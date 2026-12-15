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
    { to: '/pitch', label: bi('পিচ ডেক', 'Pitch Deck') },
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
              <img
                src="/brand/logo-v10.svg"
                alt=""
                width={44}
                height={56}
                className="h-13 w-11 shrink-0 object-contain"
              />
              <div className="flex flex-col justify-center">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-xl leading-none font-bold text-ink sm:text-2xl">
                    {bi('প্রবাসীশিল্ড', 'ProbashiShield')}
                  </span>
                  <span className="font-mono-fig border border-accent bg-accent px-1.5 py-[2px] text-[10px] leading-none font-semibold text-accent-ink">
                    AI
                  </span>
                </div>
                <span className="mt-1 text-xs leading-none text-muted">
                  {bi('প্রবাসী চুক্তি ও নিরাপত্তা', 'Migrant Protection Ledger')}
                </span>
              </div>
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
