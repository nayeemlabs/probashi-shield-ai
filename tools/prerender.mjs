// tools/prerender.mjs - Generates route-specific pre-rendered HTML & 404.html in web/dist/
// Cloudflare Pages serves <route>.html at /<route> with HTTP 200 (Pretty URLs) and 404.html with HTTP 404.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.resolve(__dirname, '../web/dist')
const indexPath = path.join(distDir, 'index.html')

if (!fs.existsSync(indexPath)) {
  console.error('prerender.mjs: web/dist/index.html not found. Run vite build first.')
  process.exit(1)
}

const template = fs.readFileSync(indexPath, 'utf8')
const SITE = 'https://probashi-shield.equisaas-bd.com'

function escHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function renderShell({ h1, badge, lead, sections, links }) {
  const navLinks = [
    { href: '/', label: 'হোম (Home)' },
    { href: '/tools', label: '২০০+ ফিচার ও ১৯৫ দেশ (Tools)' },
    { href: '/audit', label: 'চুক্তি যাচাই (Audit)' },
    { href: '/agency', label: 'এজেন্সি যাচাই (Agency)' },
    { href: '/verify', label: 'QR যাচাই (Verify)' },
    { href: '/laws', label: 'আইন ও হেল্পলাইন (Laws)' },
    { href: '/docs', label: 'ডকুমেন্টেশন (Docs)' },
  ]
  const extraLinks = links?.length ? links : navLinks
  return `<div style="min-height:100vh;background:#f5f0e6;color:#24201c;font-family:'Geist','Noto Sans Bengali',system-ui,sans-serif">
  <header style="border-bottom:1px solid #d2cac0;background:#f5f0e6;padding:14px 16px">
    <div style="max-width:1120px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
      <a href="/" style="font-weight:600;font-size:18px;color:#24201c;text-decoration:none">প্রবাসীশিল্ড এআই | ProbashiShield AI</a>
      <nav aria-label="Primary navigation" style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;font-weight:500">
        ${navLinks.map((l) => `<a href="${l.href}" style="color:#443e38;text-decoration:none">${escHtml(l.label)}</a>`).join('')}
      </nav>
    </div>
  </header>
  <main style="max-width:960px;margin:0 auto;padding:36px 16px 48px">
    <h1 style="margin:0 0 12px;font-size:32px;line-height:1.2;font-weight:400;color:#24201c">${escHtml(h1)}</h1>
    <p style="margin:0 0 28px;font-size:16px;line-height:1.65;color:#443e38">${escHtml(lead)}</p>
    <div style="display:grid;gap:16px">
      ${sections
      .map(
        (sec) => `<section style="background:#efe8db;border:1px solid #d2cac0;padding:20px">
        <h2 style="margin:0 0 8px;font-size:19px;font-weight:500;color:#24201c">${escHtml(sec.h2)}</h2>
        <p style="margin:0;font-size:14px;line-height:1.65;color:#443e38">${escHtml(sec.body)}</p>
        ${sec.items?.length
            ? `<ul style="margin:10px 0 0;padding-left:18px;color:#443e38;font-size:14px;line-height:1.6">${sec.items
              .map((it) => `<li>${escHtml(it)}</li>`)
              .join('')}</ul>`
            : ''
          }
      </section>`,
      )
      .join('')}
    </div>
    <section style="margin-top:24px;padding-top:20px;border-top:1px solid #d2cac0">
      <h2 style="margin:0 0 10px;font-size:16px;font-weight:500;color:#24201c">গুরুত্বপূর্ণ পেজ</h2>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        ${extraLinks
      .map(
        (l) =>
          `<a href="${l.href}" style="display:inline-block;padding:8px 14px;border:1px solid #24201c;background:#f5f0e6;color:#24201c;font-size:13px;font-weight:500;text-decoration:none">${escHtml(l.label)}</a>`,
      )
      .join('')}
      </div>
    </section>
  </main>
  <footer style="border-top:1px solid #d2cac0;background:#efe8db;padding:20px 16px;text-align:center;font-size:12px;color:#625c55">
    প্রবাসীশিল্ড এআই, ২৪/৭ প্রবাসী নিরাপত্তা ও আইনি সহায়তা | <a href="/privacy" style="color:#2b4bb8">গোপনীয়তা</a> | <a href="/terms" style="color:#2b4bb8">শর্তাবলি</a>
  </footer>
</div>`
}

const ROUTES = [
  {
    routePath: '/',
    file: 'index.html',
    title: 'প্রবাসীশিল্ড এআই | ProbashiShield AI - ২৪/৭ প্রবাসী নিরাপত্তা ও চুক্তি যাচাই',
    description:
      '১.২ কোটি বাংলাদেশি প্রবাসী শ্রমিকের AI আইনি অভিভাবক: আরবি/ইংরেজি চুক্তিপত্র জালিয়াতি শনাক্ত (ELA + OCR + Triple-RAG), BMET এজেন্সি যাচাই, পাসপোর্ট MRZ ও ২.৫% রেমিট্যান্স ক্যালকুলেটর।',
    canonical: `${SITE}/`,
    noindex: false,
    shell: {
      badge: 'v2.0 GLOBAL GUARDIAN · 195 COUNTRIES · 200 LIVE FEATURES',
      h1: '২৪/৭ প্রবাসী নিরাপত্তা, ১৯৫ দেশ ও ২০০+ লাইভ AI টুলস (ProbashiShield AI)',
      lead: 'পৃথিবীর ১৯৫টি দেশের বাংলাদেশ দূতাবাস, ২০০টি লাইভ AI ও ফিনটেক টুল, আরবি/ইংরেজি চুক্তি ফরেনসিক, BMET এজেন্সি যাচাই ও জরুরি GPS SOS সেবা এখন একই প্ল্যাটফর্মে।',
      sections: [
        {
          h2: '১. চাকরির চুক্তিপত্র ও পাসপোর্ট ফরেনসিক যাচাই',
          body: 'ফটো এডিটিং শনাক্তকরণ (ELA Forensics), বাংলা/আরবি OCR এবং Triple-RAG গালফ শ্রম আইন বিশ্লেষণের মাধ্যমে ভুয়া ভিসা, কম বেতন বা পাসপোর্ট আটকের বেআইনি শর্ত আগে থেকেই চিহ্নিত করা হয়।',
        },
        {
          h2: '২. BMET এজেন্সি, কফিল যাচাই ও ২.৫% রেমিট্যান্স গাইড',
          body: 'লাইসেন্স নম্বর দিয়ে এজেন্সির রেকর্ড, কফিল অভিযোগ ইতিহাস, আরবি ইমার্জেন্সি ভয়েস কার্ড, Qiwa/হুরুব নির্দেশিকা এবং সরকারি ২.৫% নগদ প্রণোদনাসহ রেমিট্যান্স হিসাব দেখুন।',
        },
      ],
    },
  },
  {
    routePath: '/agency',
    file: 'agency.html',
    title: 'BMET এজেন্সি, কফিল যাচাই ও প্রতারণা রিপোর্ট - ProbashiShield AI',
    description:
      'RL নম্বর ও কফিল CR নম্বর দিয়ে পাইলট এজেন্সি ট্রাস্ট স্কোর এবং কমিউনিটি প্রতারণা রিপোর্ট যাচাই করুন।',
    canonical: `${SITE}/agency`,
    noindex: false,
    shell: {
      badge: 'LIVE GLOBAL OSINT + BMET REGISTRY',
      h1: 'গ্লোবাল এজেন্সি, নিয়োগকর্তা ও ডোমেইন যাচাই কেন্দ্র',
      lead: 'যেকোনো আন্তর্জাতিক কোম্পানি, ওয়েবসাইট ডোমেইন, BMET RL নম্বর বা কফিলের নাম লিখে ৬টি লাইভ পাবলিক রেজিস্ট্রি (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OpenStreetMap) ও পাইলট রেকর্ড একসাথে যাচাই করুন।',
      sections: [
        {
          h2: 'এজেন্সি ট্রাস্ট স্কোর বনাম WPS কমপ্লায়েন্স',
          body: 'প্রতিটি নথিভুক্ত এজেন্সির লাইসেন্স স্ট্যাটাস, ওয়েজ প্রোটেকশন সিস্টেম (WPS) কমপ্লায়েন্স হার এবং পূর্ববর্তী অভিযোগের সংখ্যা তুলনা করুন।',
          items: [
            'BMET লাইসেন্স ও পাইলট স্যাম্পল প্রোফাইল (যেমন RL-1428, RL-0892)',
            'কফিল/নিয়োগকর্তার CR নম্বর যাচাই এবং বেতন বকেয়া সতর্কতা',
            'কমিউনিটি থেকে আসা যাচাইকৃত প্রতারণা ও দালাল রিপোর্ট',
          ],
        },
        {
          h2: 'দালাল বা প্রতারক এজেন্সি রিপোর্ট ও ভেরিফায়েড ব্যাজ',
          body: 'প্রবাসী কর্মীরা সন্দেহজনক দালাল বা অতিরিক্ত ফি দাবির তথ্য রিপোর্ট করতে পারেন এবং নৈতিক এজেন্সিগুলো ভেরিফায়েড পার্টনার ব্যাজের জন্য আবেদন করতে পারে।',
        },
      ],
    },
  },
  {
    routePath: '/laws',
    file: 'laws.html',
    title: 'গালফ শ্রম আইন, আরবি কার্ড ও ২.৫% রেমিট্যান্স - ProbashiShield AI',
    description:
      '২৪/৭ AI প্রবাসী অভিভাবক, সৌদি, সংযুক্ত আরব আমিরাত ও কাতারের শ্রম আইন, আরবি ইমার্জেন্সি ভয়েস কার্ড, Qiwa/হুরুব গাইড ও ২.৫% রেমিট্যান্স ক্যালকুলেটর।',
    canonical: `${SITE}/laws`,
    noindex: false,
    shell: {
      badge: 'GULF LABOR LAW CORPUS & REMITTANCE TOOLS',
      h1: 'গালফ শ্রম আইন, আরবি কার্ড ও ২.৫% রেমিট্যান্স ক্যালকুলেটর',
      lead: 'সৌদি আরব (Royal Decree M/51), সংযুক্ত আরব আমিরাত (Federal Decree-Law 33/2021), কাতার (Law 14/2004 WPS) এবং বাংলাদেশ অভিবাসন আইন ২০১৩ সম্পর্কিত নির্ভরযোগ্য আইনি তথ্য, Qiwa ও হুরুব সুরক্ষা গাইড এবং জরুরি আরবি ভয়েস কার্ড।',
      sections: [
        {
          h2: 'যাচাইকৃত গালফ ও বাংলাদেশের শ্রম আইন ধারা',
          body: 'চুক্তি পরিবর্তন নিষিদ্ধ (সৌদি ধারা ৩৮), সময়মতো WPS ব্যাংক বেতন (সৌদি ধারা ৯০ ও কাতার ধারা ৬৬), পাসপোর্ট আটক নিষিদ্ধ (সৌদি সিদ্ধান্ত ১৬৬ ও ইউএই ধারা ১৪), সবেতন ছুটি (সৌদি ধারা ১০৯) এবং অতিরিক্ত অভিবাসন ফি নিষিদ্ধ (বাংলাদেশ আইন ২০১৩)।',
        },
        {
          h2: 'জরুরি আরবি ভয়েস কার্ড, দূতাবাস হটলাইন ও ২.৫% রেমিট্যান্স',
          body: 'পুলিশ, হাসপাতাল বা শ্রম আদালতে দেখানোর জন্য বাংলা উচ্চারণসহ আরবি কার্ড, সৌদি/ইউএই/কাতার/ওমান বাংলাদেশ দূতাবাসের ২৪/৭ হেল্পলাইন এবং সরকারি ২.৫% প্রণোদনাসহ বৈধ রেমিট্যান্স হিসাব।',
        },
      ],
    },
  },
  {
    routePath: '/pitch',
    file: 'pitch.html',
    title: '৩-মিনিটের অফিসিয়াল পিচ ডেক - ProbashiShield AI',
    description:
      'ক্লাউডক্যাম্প বাংলাদেশ ২০২৬ ফাইনালিস্ট ৩-মিনিটের ইন্টারেক্টিভ ওয়েব পিচ ডেক: ইনোভেশন, টেকনিক্যাল আর্কিটেকচার, বিজনেস মডেল, এথিক্যাল এআই ও গ্লোবাল স্কেলেবিলিটি।',
    canonical: `${SITE}/pitch`,
    noindex: false,
    shell: {
      badge: '3-MINUTE COMPETITION PITCH DECK · TEAM CLYBO',
      h1: 'প্রবাসীশিল্ড এআই: ৩-মিনিটের অফিসিয়াল পিচ ডেক',
      lead: '১.২ কোটি প্রবাসী কর্মী ও $৩৫.৫৬ বিলিয়ন বার্ষিক রেমিট্যান্স সুরক্ষায় বাংলা-ফার্স্ট এআই আইনি অভিভাবক। ইনোভেশন, টেকনিক্যাল আর্কিটেকচার, বিজনেস মডেল, এথিক্যাল এআই ও স্কেলেবিলিটি।',
      sections: [
        {
          h2: '৫টি জাজিং ক্রাইটেরিয়া কভারেজ (১৮০ সেকেন্ড)',
          body: 'ইনোভেশন (২০%), টেকনিক্যাল এক্সিকিউশন (২০%), বিজনেস মডেল ও গ্লোবাল রেডিনেস (২০%), রিয়েল-ওয়ার্ল্ড ইম্প্যাক্ট ও এথিক্যাল এআই (২০%) এবং স্কেলেবিলিটি (১০%)।',
        },
        {
          h2: 'লাইভ প্রমাণ ও রিসার্চ ডেটা',
          body: 'Bangladesh Bank FY26 $35.56B, BMET 1.13M কর্মী, ILO ৳৪.১৭ লাখ গড় খরচ, ৫০/৫০ Triple-RAG বেঞ্চমার্ক, ২৮/২৮ স্মোক টেস্ট ও ২৩টি Figma স্ক্রিন।',
        },
      ],
    },
  },
  {
    routePath: '/pitch-deck',
    file: 'pitch-deck.html',
    title: '৩-মিনিটের অফিসিয়াল পিচ ডেক - ProbashiShield AI',
    description:
      'ক্লাউডক্যাম্প বাংলাদেশ ২০২৬ ফাইনালিস্ট ৩-মিনিটের ইন্টারেক্টিভ ওয়েব পিচ ডেক (ProbashiShield AI)।',
    canonical: `${SITE}/pitch`,
    noindex: false,
    shell: {
      badge: '3-MINUTE COMPETITION PITCH DECK · TEAM CLYBO',
      h1: 'প্রবাসীশিল্ড এআই: ৩-মিনিটের অফিসিয়াল পিচ ডেক',
      lead: '১.২ কোটি প্রবাসী কর্মীর জন্য বাংলা-ফার্স্ট এআই সুরক্ষা প্ল্যাটফর্ম।',
      sections: [
        {
          h2: '৫টি জাজিং ক্রাইটেরিয়া ও লাইভ ডেমো',
          body: 'প্রবাসীশিল্ড এআই-এর ১০ স্লাইডের ইন্টারঅ্যাক্টিভ বাংলা-ইংরেজি পিচ ডেক।',
        },
      ],
    },
  },
  {
    routePath: '/docs',
    file: 'docs.html',
    title: 'ডকুমেন্টেশন ও পিচ ডেক - ProbashiShield AI',
    description:
      'ProbashiShield AI প্রবাসী সুরক্ষা প্ল্যাটফর্মের কার্যপদ্ধতি, নিরাপত্তা আর্কিটেকচার, আইনগত কাঠামো ও পিচ ডেক ওভারভিউ।',
    canonical: `${SITE}/docs`,
    noindex: false,
    shell: {
      badge: 'PLATFORM OVERVIEW & DOCUMENTATION',
      h1: 'ডকুমেন্টেশন ও পিচ ডেক (Documentation & Pitch Deck)',
      lead: 'ProbashiShield AI কীভাবে বাংলাদেশি অভিবাসী শ্রমিকদের ভিসা ও চাকরির চুক্তিপত্র যাচাই, ডকুমেন্ট ভল্ট সুরক্ষা এবং প্রবাসে জরুরি সহায়তা নিশ্চিত করে তার সম্পূর্ণ বিবরণ।',
      sections: [
        {
          h2: 'মডিউল ও নিরাপত্তা বৈশিষ্ট্য (Platform Modules)',
          body: 'প্রি-ডিপার্চার চুক্তিপত্র ফরেনসিক অডিট, BMET এজেন্সি ও কফিল যাচাই, এনক্রিপ্টেড ডকুমেন্ট ভল্ট, ৭-ধাপের ডিপার্চার চেকলিস্ট, পারিবারিক নিরাপদ চেক-ইন এবং দূতাবাস ইওসি ড্যাশবোর্ড।',
        },
        {
          h2: 'প্রাতিষ্ঠানিক যোগাযোগ ও টিম (Contact)',
          body: 'যেকোনো এনজিও, বিএমইটি পার্টনার বা প্রযুক্তিগত অনুসন্ধানের জন্য যোগাযোগ করুন: contact@probashi-shield.equisaas-bd.com।',
        },
      ],
    },
  },
  {
    routePath: '/opensource',
    file: 'opensource.html',
    title: 'ওপেন-সোর্স (MIT) ও লাইভ API স্যান্ডবক্স - ProbashiShield AI',
    description:
      'ProbashiShield AI MIT ওপেন-সোর্স কোড, লাইভ ৬-সোর্স OSINT API প্লেগ্রাউন্ড, ILO সূচক ও ডাউনলোডযোগ্য আইন রুলপ্যাক।',
    canonical: `${SITE}/opensource`,
    noindex: false,
    shell: {
      badge: 'MIT LICENSED · OPEN-SOURCE CORE',
      h1: 'ওপেন-সোর্স কোড, লাইভ OSINT API ও জাজিং ব্লুপ্রিন্ট',
      lead: 'ProbashiShield AI একটি MIT-লাইসেন্সকৃত ওপেন-সোর্স প্ল্যাটফর্ম যা ১৯০+ দেশের কর্মী, এনজিও ও সাপ্লাই-চেইন অডিটরদের জন্য লাইভ পাবলিক রেজিস্ট্রি ও আইনি যাচাই সেবা দেয়।',
      sections: [
        {
          h2: 'লাইভ ওপেন-সোর্স API প্লেগ্রাউন্ড ও JSON রুলপ্যাক',
          body: 'GLEIF, RDAP ডোমেইন এজ, Cloudflare DNS, Wikidata, Wikipedia, OpenStreetMap, World Bank ও লাইভ FX API বিনামূল্যে টেস্ট করুন এবং ১২+ ILO/জাতীয় শ্রম আইন রুলপ্যাক ডাউনলোড করুন।',
        },
        {
          h2: 'গ্লোবাল রেডিনেস ও এথিক্যাল AI আর্কিটেকচার',
          body: 'শ্রমিকদের জন্য ১০০% ফ্রি ওপেন-কোর, B2B সাপ্লাই-চেইন কমপ্লায়েন্স SaaS, ব্যাখ্যাযোগ্য আইনি উদ্ধৃতি এবং ব্রাউজার-ফার্স্ট গোপনীয়তা সুরক্ষা।',
        },
      ],
    },
  },
  {
    routePath: '/privacy',
    file: 'privacy.html',
    title: 'গোপনীয়তা নীতি (Privacy Policy) - ProbashiShield AI',
    description:
      'ProbashiShield AI-তে আপনার পাসপোর্ট, চুক্তি ও ব্যক্তিগত তথ্যের সুরক্ষা, এনক্রিপশন ও ডেটা মুছে ফেলার নীতি।',
    canonical: `${SITE}/privacy`,
    noindex: false,
    shell: {
      badge: 'PRIVACY & DATA PROTECTION',
      h1: 'গোপনীয়তা নীতি (Privacy Policy)',
      lead: 'প্রবাসী শ্রমিকদের ব্যক্তিগত নথি, পাসপোর্ট স্ক্যান, চাকরির চুক্তি এবং লোকেশন তথ্যের নিরাপত্তা নিশ্চিত করা আমাদের সর্বোচ্চ অগ্রাধিকার।',
      sections: [
        {
          h2: '১. আমরা কী ধরনের তথ্য সংগ্রহ করি',
          body: 'শুধুমাত্র অ্যাকাউন্ট অথেনটিকেশন (নাম/ইমেইল), ব্যবহারকারীর নিজস্ব উদ্যোগে আপলোড করা চুক্তি বা ভল্ট ডকুমেন্ট এবং জরুরি SOS বা চেক-ইন সক্রিয় করলে লোকেশন তথ্য প্রক্রিয়াকরণ করা হয়।',
        },
        {
          h2: '২. তথ্য সুরক্ষা ও ডেটা মুছে ফেলার অধিকার',
          body: 'সমস্ত ডেটা HTTPS (TLS) ও অ্যাক্সেস কন্ট্রোলড ক্লাউড স্টোরেজে সংরক্ষিত থাকে। ব্যবহারকারী যেকোনো সময় নথি ও অ্যাকাউন্ট তথ্য মুছে ফেলার অনুরোধ করতে পারেন: contact@probashi-shield.equisaas-bd.com।',
        },
      ],
    },
  },
  {
    routePath: '/terms',
    file: 'terms.html',
    title: 'ব্যবহারের শর্তাবলি (Terms of Service) - ProbashiShield AI',
    description:
      'ProbashiShield AI ব্যবহারের শর্তাবলি, AI আইনি সহায়তা সীমাবদ্ধতা এবং এজেন্সি মডারেশন নীতি।',
    canonical: `${SITE}/terms`,
    noindex: false,
    shell: {
      badge: 'TERMS OF SERVICE',
      h1: 'ব্যবহারের শর্তাবলি (Terms of Service)',
      lead: 'ProbashiShield AI ওয়েবসাইট ও সেবা ব্যবহারের নিয়মাবলি, AI যাচাইয়ের তথ্যমূলক প্রকৃতি এবং দায়িত্বশীল ব্যবহারের নির্দেশিকা।',
      sections: [
        {
          h2: '১. তথ্যমূলক আইনি সহায়তা (Non-Legal-Advice Disclaimer)',
          body: 'চুক্তিপত্র অডিট, ট্রাস্ট স্কোর এবং AI শ্রম আইন ব্যাখ্যা প্রবাসী শ্রমিকদের সচেতনতামূলক সহায়তার জন্য প্রদান করা হয়; এটি কোনো অনুমোদিত আইনজীবী বা আদালতের বিকল্প নয়।',
        },
        {
          h2: '২. দায়িত্বশীল ব্যবহার ও মডারেশন নীতি',
          body: 'মিথ্যা অভিযোগ, মানহানিকর তথ্য বা ভুয়া নথি আপলোড নিষিদ্ধ। এজেন্সি রিপোর্ট প্রশাসনিক পর্যালোচনার পর প্রকাশিত হয়।',
        },
      ],
    },
  },
  // Auth-gated & noindex routes (prevent soft-follow indexing on direct crawls)
  {
    routePath: '/login',
    file: 'login.html',
    title: 'লগইন / অ্যাকাউন্ট - ProbashiShield AI',
    description: 'চুক্তি যাচাই, ডকুমেন্ট ভল্ট, পরিবার ট্র্যাকিং ও SOS সেবার জন্য লগইন করুন।',
    canonical: `${SITE}/login`,
    noindex: true,
    shell: {
      badge: 'AUTHENTICATION REQUIRED',
      h1: 'লগইন বা নতুন অ্যাকাউন্ট খুলুন',
      lead: 'আপনার ব্যক্তিগত প্রবাসী সুরক্ষা অ্যাকাউন্টে প্রবেশ করুন অথবা পাসওয়ার্ড রিসেট করুন।',
      sections: [
        {
          h2: 'নিরাপদ প্রবেশ ও পাসওয়ার্ড নীতি',
          body: 'অ্যাকাউন্ট সুরক্ষার জন্য কমপক্ষে ৮ অক্ষরের (অক্ষর ও সংখ্যাসহ) শক্তিশালী পাসওয়ার্ড অথবা Google Sign-In ব্যবহার করুন।',
        },
      ],
    },
  },
  {
    routePath: '/audit',
    file: 'audit.html',
    title: 'চুক্তি ও ভিসা ফরেনসিক অডিট - ProbashiShield AI',
    description: 'আরবি/ইংরেজি চুক্তি ও পাসপোর্ট MRZ যাচাইয়ের জন্য নিরাপদ কর্মক্ষেত্র।',
    canonical: `${SITE}/audit`,
    noindex: true,
    shell: {
      badge: 'LOGIN REQUIRED',
      h1: 'চুক্তি ও ভিসা ফরেনসিক অডিট (লগইন প্রয়োজন)',
      lead: 'ব্যক্তিগত চাকরির চুক্তিপত্র, ভিসা এবং পাসপোর্ট স্ক্যান যাচাই করতে অনুগ্রহ করে আপনার অ্যাকাউন্টে লগইন করুন।',
      sections: [
        {
          h2: 'নিরাপদ ব্যক্তিগত নথি যাচাই',
          body: 'ব্যবহারকারীর পাসপোর্ট এবং চুক্তি সুরক্ষিত রাখতে ফরেনসিক অডিট সুবিধাটি শুধুমাত্র লগইন করা অ্যাকাউন্টের জন্য উন্মুক্ত।',
        },
      ],
      links: [
        { href: '/login', label: 'লগইন পেজে যান (Go to Login)' },
        { href: '/laws', label: 'পাবলিক শ্রম আইন দেখুন (Laws)' },
        { href: '/agency', label: 'এজেন্সি যাচাই (Agency Hub)' },
      ],
    },
  },
  // Real 404 fallback page served by Cloudflare Pages with HTTP 404
  {
    routePath: '/tools',
    file: 'tools.html',
    title: '২০০+ প্রবাসী টুলস ও ১৯৫ দেশের দূতাবাস ডিরেক্টরি - ProbashiShield AI',
    description:
      'বিশ্বের ১৯৫টি দেশের বাংলাদেশ দূতাবাস ও কনস্যুলেট ডিরেক্টরি, BMET ফি সীমা, EU CSDDD ও প্রবাসীদের ২০০টি লাইভ AI, ফিনটেক ও ভেরিফিকেশন টুলস।',
    canonical: `${SITE}/tools`,
    noindex: false,
    shell: {
      badge: '195 COUNTRIES · 61 MISSIONS · 200 CAPABILITIES',
      h1: '২০০+ প্রবাসী টুলস ও ১৯৫-দেশের দূতাবাস ডিরেক্টরি',
      lead: 'ইউরোপ, আমেরিকা, মধ্যপ্রাচ্য, মালয়েশিয়া ও এশিয়াসহ ১৯৫টি দেশের বৈধ শ্রম ও দূতাবাস তথ্য এবং ১০টি পিলারে ২০০টি লাইভ টুল।',
      sections: [
        {
          h2: '১৯৫ দেশের কূটনৈতিক মিশন ও বৈধ ফি সীমা',
          body: '৬১টি আবাসিক বাংলাদেশ দূতাবাস, ১৩৪টি সমবর্তী মিশন এবং প্রতিটি দেশের মুদ্রা, গড় দক্ষ কর্মী বেতন ও অফিসিয়াল BMET/জিরো-ফি নীতিমালা।',
        },
        {
          h2: '১০টি পিলারে ২০০টি লাইভ AI ও ফিনটেক টুল',
          body: 'চুক্তি ফরেনসিক, এসক্রো পেমেন্ট হিসাব, পকেট ভিসা ভেরিফিকেশন, পাসপোর্ট MRZ চেক এবং দূতাবাস জরুরি ডসিয়ার এক ক্লিকেই রান করুন।',
        },
      ],
    },
  },
  {
    routePath: '/verify',
    file: 'verify.html',
    title: 'পাবলিক QR, এসক্রো, CSDDD ও RL সার্টিফিকেট যাচাই - ProbashiShield AI',
    description:
      'কোনো লগইন ছাড়াই ১ সেকেন্ডে এসক্রো রেফারেন্স (ESC-*), ইউরোপিয়ান CSDDD অডিট (CSDDD-*), ও এজেন্সি RL লাইসেন্স যাচাই করুন।',
    canonical: `${SITE}/verify`,
    noindex: false,
    shell: {
      badge: '1-SECOND ZERO-LOGIN VERIFIER',
      h1: 'পাবলিক QR, এসক্রো ও RL সার্টিফিকেট যাচাই কেন্দ্র',
      lead: 'সৌদি, মালয়েশিয়া, ইউরোপ বা আমেরিকায় যাওয়ার আগে এজেন্সি লাইসেন্স, স্মার্ট এসক্রো হ্যাশ ও কমপ্লায়েন্স সার্টিফিকেটের বৈধতা যাচাই করুন।',
      sections: [
        {
          h2: 'তাৎক্ষণিক পাবলিক ভেরিফিকেশন',
          body: 'ESC-2026-AABBCCDD এসক্রো হ্যাশ, CSDDD-2026-EU1 সাপ্লাই-চেইন অডিট অথবা RL-1428 লাইসেন্স নম্বর লিখে সরাসরি লাইভ স্ট্যাটাস দেখুন।',
        },
      ],
    },
  },
  {
    routePath: '/404',
    file: '404.html',
    title: '৪০৪ - পেজ পাওয়া যায়নি | ProbashiShield AI',
    description: 'অনুরোধ করা পেজটি খুঁজে পাওয়া যায়নি।',
    canonical: `${SITE}/404`,
    noindex: true,
    shell: {
      badge: 'HTTP 404 · PAGE NOT FOUND',
      h1: 'এই পেজটি পাওয়া যায়নি (404 Not Found)',
      lead: 'আপনি যে URL-এ প্রবেশ করেছেন সেটি সঠিক নয় অথবা পেজটি সরানো হয়েছে। নিচের লিংকগুলো ব্যবহার করে সঠিক পেজে ফিরে যান।',
      sections: [
        {
          h2: 'প্রয়োজনীয় গন্তব্য',
          body: 'প্রবাসীশিল্ড হোমপেজ, BMET এজেন্সি যাচাই, গালফ শ্রম আইন অথবা গোপনীয়তা নীতিতে যেতে পারেন।',
        },
      ],
    },
  },
]

// Also generate lightweight noindex shells for private SPA routes so direct hits carry noindex
const PRIVATE_ROUTES = [
  { routePath: '/vault', file: 'vault.html', title: 'ডকুমেন্ট ভল্ট ও চেকলিস্ট - ProbashiShield AI' },
  { routePath: '/family', file: 'family.html', title: 'পরিবার ও নিরাপদ অবস্থান ট্র্যাকিং - ProbashiShield AI' },
  { routePath: '/eoc', file: 'eoc.html', title: 'দূতাবাস জরুরি সেবা কেন্দ্র - ProbashiShield AI' },
  { routePath: '/app', file: 'app.html', title: 'এজেন্সি ও এনজিও ওয়ার্কস্পেস - ProbashiShield AI' },
  { routePath: '/onboarding', file: 'onboarding.html', title: 'এজেন্সি অনবোর্ডিং - ProbashiShield AI' },
  { routePath: '/cases', file: 'cases.html', title: 'মামলা ব্যবস্থাপনা ও প্রমাণ ভল্ট - ProbashiShield AI' },
  { routePath: '/console', file: 'console.html', title: 'দূতাবাস কনসোল - ProbashiShield AI' },
  { routePath: '/admin', file: 'admin.html', title: 'অ্যাডমিন কন্ট্রোল প্যানেল - ProbashiShield AI' },
  { routePath: '/admin/docs', file: 'admin/docs.html', title: 'অ্যাডমিন ডকস এডিটর - ProbashiShield AI' },
  { routePath: '/settings', file: 'settings.html', title: 'অ্যাকাউন্ট সেটিংস - ProbashiShield AI' },
  { routePath: '/register', file: 'register.html', title: 'অ্যাকাউন্ট তৈরি (৪ রোল) - ProbashiShield AI' },
]

ROUTES.push(
  {
    routePath: '/demo',
    file: 'demo.html',
    title: '৬০-সেকেন্ড লাইভ জাজ ও কর্মী ডেমো - ProbashiShield AI',
    description: 'কোনো লগইন ছাড়াই Triple-RAG চুক্তি ফরেনসিক, বেতন চুরি বিশ্লেষণ ও সিনথেটিক প্রোফাইল পরীক্ষা করুন।',
    canonical: `${SITE}/demo`,
    noindex: false,
    shell: {
      badge: '60-SECOND INTERACTIVE DEMO · ZERO LOGIN REQUIRED',
      h1: 'প্রবাসীশিল্ড লাইভ ফরেনসিক ডেমো (PS-2026-8841)',
      lead: 'কোনো অ্যাকাউন্ট না খুলেই Triple-RAG চুক্তি অডিট, স্ট্যাচুটরি ধারা মিলানো এবং বেতন-চুরি গ্রাফ দেখুন।',
      sections: [
        { h2: 'ভুয়া চুক্তি শনাক্ত (Fraud Trap)', body: '৬৮% বেতন কমানো, ড্রাইভার থেকে ক্লিনার পেশা পরিবর্তন এবং পাসপোর্ট জব্দ শর্ত তাৎক্ষণিক ধরা পড়ে।' },
        { h2: 'বৈধ চুক্তি (Zero False Positive)', body: 'Green Bengal RL-1428 ও Al-Madinah Logistics-এর বৈধ WPS চুক্তি ১০০% নিরাপদ হিসেবে চিহ্নিত হয়।' },
      ],
    },
  },
  {
    routePath: '/jobs',
    file: 'jobs.html',
    title: 'জিরো-ফি সরাসরি বিদেশি চাকরি (Direct-Hire) - ProbashiShield AI',
    description: 'দালাল ছাড়াই ILO C181 মানদণ্ডে নিয়োগকর্তা-খরচে (Worker Fee BDT 0) সরাসরি বৈধ বিদেশি চাকরিতে আবেদন করুন।',
    canonical: `${SITE}/jobs`,
    noindex: false,
    shell: {
      badge: 'ILO C181 ZERO-FEE DIRECT-HIRE MARKETPLACE',
      h1: 'জিরো-ফি সরাসরি বিদেশি চাকরি (দালালমুক্ত পোর্টাল)',
      lead: 'প্রতিটি নিয়োগকর্তা সরকারি ও ব্যাংক এসক্রো বন্ডেড। ভিসা, মেডিকেল ও বিমান ভাড়া ১০০% নিয়োগকর্তা বহন করবে।',
      sections: [
        { h2: 'দালালমুক্ত Employer-Pays মডেল', body: 'শ্রমিকের কাছ থেকে ১ টাকাও নেওয়া নিষিদ্ধ; verified CR/LEI কোম্পানি সরাসরি প্রার্থী নির্বাচন করে।' },
        { h2: '১৪টি গ্লোবাল অভিবাসন করিডোর', body: 'সৌদি আরব, আমিরাত, কাতার, মালয়েশিয়া, জাপান ও দক্ষিণ কোরিয়ার বৈধ পদ।' },
      ],
    },
  },
  {
    routePath: '/business-model',
    file: 'business-model.html',
    title: 'বিজনেস মডেল, প্রাইসিং ও SaaS রোডম্যাপ - ProbashiShield AI',
    description: 'শ্রমিকদের জন্য আজীবন ৳০ ফ্রি। B2B এজেন্সি SaaS, ভেরিফায়েড ট্রাস্ট ব্যাজ এবং গ্লোবাল ESG কমপ্লায়েন্স।',
    canonical: `${SITE}/business-model`,
    noindex: false,
    shell: {
      badge: 'REVENUE ARCHITECTURE & EXECUTION PLAN',
      h1: 'শ্রমিকদের জন্য আজীবন ৳০ ফ্রি - B2B ও গ্লোবাল কমপ্লায়েন্স SaaS',
      lead: 'নতুন এজেন্সি পাইলট ৯০ দিন ৳০; B2B প্রো ৳১৫,০০০/মাস ও B2C QR ডসিয়ার ৳২৯৯ (৯৮% মার্জিন)।',
      sections: [
        { h2: 'স্বচ্ছ পাইলট স্টেজ ডিসক্লোজার', body: 'বর্তমানে প্রি-রেভিনিউ পাইলট স্টেজে (Realized Revenue: ৳০) পরিচালিত হচ্ছে।' },
      ],
    },
  },
)

for (const priv of PRIVATE_ROUTES) {
  ROUTES.push({
    routePath: priv.routePath,
    file: priv.file,
    title: priv.title,
    description: 'এই নিরাপদ সেবাটি ব্যবহার করতে অনুগ্রহ করে ProbashiShield AI অ্যাকাউন্টে লগইন করুন।',
    canonical: `${SITE}${priv.routePath}`,
    noindex: true,
    shell: {
      badge: 'PROTECTED WORKSPACE · LOGIN REQUIRED',
      h1: priv.title,
      lead: 'ব্যক্তিগত নথি ও সুরক্ষা তথ্য দেখতে লগইন প্রয়োজন।',
      sections: [
        {
          h2: 'নিরাপদ প্রবেশ',
          body: 'প্রবেশ করতে লগইন পেজ ব্যবহার করুন অথবা পাবলিক শ্রম আইন ও এজেন্সি যাচাই পেজ দেখুন।',
        },
      ],
      links: [
        { href: '/login', label: 'লগইন করুন (Sign In)' },
        { href: '/', label: 'হোমপেজ (Home)' },
      ],
    },
  })
}

function buildHtml(entry) {
  const robots = entry.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  let html = template

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(entry.title)}</title>`)
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escHtml(entry.description)}" />`,
  )
  html = html.replace(
    /<meta name="robots" content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${robots}" />`,
  )
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escHtml(entry.canonical)}" />`,
  )
  html = html.replace(
    /<link rel="alternate" hreflang="bn-BD" href="[^"]*"\s*\/?>/,
    `<link rel="alternate" hreflang="bn-BD" href="${escHtml(entry.canonical)}" />`,
  )
  html = html.replace(
    /<link rel="alternate" hreflang="en" href="[^"]*"\s*\/?>/,
    `<link rel="alternate" hreflang="en" href="${escHtml(entry.canonical)}" />`,
  )
  html = html.replace(
    /<link rel="alternate" hreflang="x-default" href="[^"]*"\s*\/?>/,
    `<link rel="alternate" hreflang="x-default" href="${escHtml(entry.canonical)}" />`,
  )
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escHtml(entry.canonical)}" />`,
  )
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escHtml(entry.title)}" />`,
  )
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escHtml(entry.description)}" />`,
  )
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escHtml(entry.title)}" />`,
  )
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escHtml(entry.description)}" />`,
  )
  if (entry.noindex) {
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/i, '')
  }
  html = html.replace(
    /<div id="root">\s*<\/div>/i,
    `<div id="root">${renderShell(entry.shell)}</div>`,
  )

  return html
}

for (const entry of ROUTES) {
  const outPath = path.join(distDir, entry.file)
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, buildHtml(entry), 'utf8')
}

console.log(`prerender.mjs: generated ${ROUTES.length} static HTML routes (including 404.html) in ${distDir}`)
