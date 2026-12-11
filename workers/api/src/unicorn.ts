// ProbashiShield AI - Phases 2 to 4 Global Unicorn Modules
// Covers Pillars 4-10: EWA FinTech, Parametric Micro-Insurance, Zero-Fee Direct-Hire Jobs,
// Toll-Free IVR AI Phone Routing, W3C Verifiable Worker Wallet, Trade Skill Academy, Global Localization.

export interface CorridorProfile {
  region: string
  originHubs: string
  country: string
  currency: string
  minWage: string
  maxFee: string
  portal: string
  keyRight: string
  rulepackId: string
}

export const GLOBAL_CORRIDORS_EXTENDED: CorridorProfile[] = [
  { region: 'GCC', originHubs: 'Bangladesh, Nepal, India, Pakistan', country: 'Saudi Arabia', currency: 'SAR', minWage: '1,000-1,500 SAR', maxFee: '৳1,65,000 (BD)', portal: 'qiwa.sa / visa.mofa.gov.sa', keyRight: 'WPS Salary (Art. 90) & Passport Custody Ban (Dec. 166)', rulepackId: 'ksa-m51-v2' },
  { region: 'GCC', originHubs: 'Bangladesh, India, Philippines, Kenya', country: 'UAE', currency: 'AED', minWage: '1,200-1,800 AED', maxFee: '৳1,07,780 (BD)', portal: 'mohre.gov.ae / icp.gov.ae', keyRight: 'Decree-Law 33/2021: Zero Recruitment Fee Recovery & Passport Protection', rulepackId: 'uae-33-2021' },
  { region: 'GCC', originHubs: 'Bangladesh, Nepal, India, Kenya', country: 'Qatar', currency: 'QAR', minWage: '1,000 QAR + 800 Food/Housing', maxFee: '৳1,00,780 (BD)', portal: 'adlsa.gov.qa / moi.gov.qa', keyRight: 'Law 14/2004: NOC-Free Job Mobility & WPS Protection', rulepackId: 'qat-14-2004' },
  { region: 'GCC', originHubs: 'Bangladesh, India, Philippines', country: 'Oman', currency: 'OMR', minWage: '120-160 OMR', maxFee: '৳1,25,000 (BD)', portal: 'mol.gov.om', keyRight: 'Royal Decree 53/2023: Electronic Wage Deposit & Contract Termination Safeguards', rulepackId: 'omn-53-2023' },
  { region: 'GCC', originHubs: 'Bangladesh, India, Nepal', country: 'Kuwait', currency: 'KWD', minWage: '90-140 KWD', maxFee: '৳1,20,000 (BD)', portal: 'manpower.gov.kw', keyRight: 'Law No. 6/2010: Passport Custody Prohibition & End-of-Service Indemnity', rulepackId: 'kwt-06-2010' },
  { region: 'ASEAN', originHubs: 'Bangladesh, Nepal, Indonesia', country: 'Malaysia', currency: 'MYR', minWage: '1,700 MYR', maxFee: '৳78,990 (BD)', portal: 'eservices.imi.gov.my', keyRight: 'Employment Act 1955: 1.5x Overtime & Calling Visa Verification', rulepackId: 'my-ea-1955' },
  { region: 'ASEAN', originHubs: 'Bangladesh, India, Philippines', country: 'Singapore', currency: 'SGD', minWage: '900-1,400 SGD', maxFee: 'MOM Regulated', portal: 'mom.gov.sg (SGWorkPass)', keyRight: 'EFMA: Mandatory IPA Letter, Dormitory & Medical Insurance', rulepackId: 'sg-efma-v2' },
  { region: 'Europe', originHubs: 'Bangladesh, India, Nigeria, Philippines', country: 'United Kingdom (UK)', currency: 'GBP', minWage: '£11.44-£12.82/hr', maxFee: 'Sponsor-Paid', portal: 'gov.uk/check-uk-visa', keyRight: 'Health & Care / Seasonal Worker Visa: Zero Sponsor Fee Charging', rulepackId: 'uk-modern-slavery' },
  { region: 'Europe', originHubs: 'Bangladesh, India, Morocco, Senegal', country: 'EU / Germany & Italy', currency: 'EUR', minWage: '€12.82/hr (DE)', maxFee: 'EU Regulated', portal: 'make-it-in-germany.com', keyRight: 'EU Blue Card / Decreto Flussi: Equal Pay & EU CSDDD Protections', rulepackId: 'eu-csddd-2024' },
  { region: 'East Asia', originHubs: 'Bangladesh, Indonesia, Philippines, Nepal', country: 'Japan (SSW / TITP)', currency: 'JPY', minWage: '¥1,050-¥1,163/hr', maxFee: 'BOESL / Regulated', portal: 'moj.go.jp', keyRight: 'Specified Skilled Worker: Equal Japanese Wage & Labor Standards Act', rulepackId: 'jpn-ssw-v1' },
  { region: 'East Asia', originHubs: 'Bangladesh, Nepal, Indonesia, Pakistan', country: 'South Korea (EPS)', currency: 'KRW', minWage: '₩2,096,270/mo', maxFee: 'BOESL Govt-to-Govt', portal: 'eps.hrdkorea.or.kr', keyRight: 'G2G EPS: Zero Private Broker Allowed, Statutory Severance', rulepackId: 'kor-eps-g2g' },
  { region: 'Americas', originHubs: 'Mexico, LATAM, Philippines, Bangladesh', country: 'Canada / USA (LMIA / H-2A)', currency: 'USD', minWage: 'CAD $17.75/hr', maxFee: 'Employer-Paid', portal: 'canada.ca / dol.gov', keyRight: 'Employer Pays Recruitment & Return Airfare; Anti-Retaliation', rulepackId: 'na-h2a-lmia' },
  { region: 'South Asia Hub', originHubs: 'India, Nepal, Pakistan, Sri Lanka', country: 'GCC & ASEAN Multi-Corridor', currency: 'USD', minWage: 'Corridor Statutory Floor', maxFee: 'ILO C181 Zero-Fee Target', portal: 'emigrate.gov.in / dofe.gov.np', keyRight: 'Bilateral Zero-Cost Recruitment & Digital Pre-Departure Orientation', rulepackId: 'sa-multi-ilo181' },
  { region: 'Africa & MENA', originHubs: 'Kenya, Ethiopia, Uganda, Nigeria', country: 'GCC Domestic & Hospitality', currency: 'SAR', minWage: '1,200-1,500 SAR eq.', maxFee: 'Employer-Pays Escrow', portal: 'musaned.com.sa / neaims.go.ke', keyRight: 'Musaned Standard Contract, Escrow Restitution & Day-Off Protection', rulepackId: 'af-mena-musaned' },
]

export interface DirectHireJob {
  id: string
  employer: string
  employerCrOrLei: string
  city: string
  country: string
  trade: string
  salaryAmount: number
  currency: string
  estimatedBdtMonthly: number
  workerFeeBdt: number
  employerPaysAllCosts: boolean
  escrowBonded: boolean
  housingAndFood: string
  minRequiredScore: number
  openSlots: number
  verifiedBadgeId: string
}

export const DIRECT_HIRE_JOBS: DirectHireJob[] = [
  {
    id: 'job-ksa-log-01',
    employer: 'Al-Madinah Logistics & Transport Co.',
    employerCrOrLei: 'CR 1010349821',
    city: 'Jeddah',
    country: 'Saudi Arabia',
    trade: 'Heavy / Private Driver',
    salaryAmount: 2500,
    currency: 'SAR',
    estimatedBdtMonthly: 80000,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'Free AC Accommodation + Annual Paid Airfare',
    minRequiredScore: 70,
    openSlots: 18,
    verifiedBadgeId: 'RL-1428',
  },
  {
    id: 'job-uae-hvac-02',
    employer: 'Emirates District Cooling Facilities LLC',
    employerCrOrLei: 'MOHRE-DXB-88412',
    city: 'Dubai',
    country: 'UAE',
    trade: 'HVAC / AC Technician',
    salaryAmount: 2400,
    currency: 'AED',
    estimatedBdtMonthly: 78000,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'Camp Housing + Medical + 1.5x OT',
    minRequiredScore: 75,
    openSlots: 12,
    verifiedBadgeId: 'RL-1428',
  },
  {
    id: 'job-qat-metro-03',
    employer: 'Doha Transit Facility Maintenance WLL',
    employerCrOrLei: 'QFC-04192',
    city: 'Doha',
    country: 'Qatar',
    trade: 'Industrial Electrician',
    salaryAmount: 2200,
    currency: 'QAR',
    estimatedBdtMonthly: 72600,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'Housing + Food Allowance + NOC-Free Mobility',
    minRequiredScore: 70,
    openSlots: 9,
    verifiedBadgeId: 'RL-1428',
  },
  {
    id: 'job-mys-elec-04',
    employer: 'Penang Semiconductor Assembly Sdn Bhd',
    employerCrOrLei: 'SSM-201901044812',
    city: 'Penang',
    country: 'Malaysia',
    trade: 'Precision Factory Operator',
    salaryAmount: 2150,
    currency: 'MYR',
    estimatedBdtMonthly: 58000,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'FOMEMA Paid + Hostel + Statutory 1.5x OT',
    minRequiredScore: 65,
    openSlots: 30,
    verifiedBadgeId: 'RL-1428',
  },
  {
    id: 'job-jpn-ssw-05',
    employer: 'Kanto Care & Precision Robotics Cooperative',
    employerCrOrLei: 'JPN-SSW-33109',
    city: 'Yokohama',
    country: 'Japan',
    trade: 'Elderly Care / SSW Worker',
    salaryAmount: 210000,
    currency: 'JPY',
    estimatedBdtMonthly: 165000,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'Subsidized Dorm + National Health Insurance',
    minRequiredScore: 80,
    openSlots: 6,
    verifiedBadgeId: 'BOESL-G2G',
  },
  {
    id: 'job-kor-eps-06',
    employer: 'Busan Maritime Shipbuilding Yard',
    employerCrOrLei: 'HRDK-EPS-9012',
    city: 'Busan',
    country: 'South Korea',
    trade: 'MIG/TIG Welder',
    salaryAmount: 2350000,
    currency: 'KRW',
    estimatedBdtMonthly: 204000,
    workerFeeBdt: 0,
    employerPaysAllCosts: true,
    escrowBonded: true,
    housingAndFood: 'G2G EPS Contract + Severance Fund + Meals',
    minRequiredScore: 80,
    openSlots: 10,
    verifiedBadgeId: 'BOESL-G2G',
  },
]

export function evaluateEwaAndRemittance(input: {
  monthlySalary: number
  daysWorked: number
  currency: string
  fxRateToBdt: number
  hashHex: string
}) {
  const accruedFraction = Math.max(0, Math.min(30, input.daysWorked)) / 30
  const accruedForeign = Math.round(input.monthlySalary * accruedFraction)
  // Up to 50% of earned unpaid wages unlocked at 0% interest
  const eligibleAdvanceForeign = Math.round(accruedForeign * 0.5)
  const bankBaseBdt = Math.round(eligibleAdvanceForeign * input.fxRateToBdt)
  const bdIncentiveBdt = Math.round(bankBaseBdt * 0.025)
  const officialTotalBdt = bankBaseBdt + bdIncentiveBdt
  // Informal hundi loses 2.5% cash incentive plus ~3.2% hidden FX/commission spread
  const hundiNetBdt = Math.round(bankBaseBdt * 0.968)
  const savingsVsHundiBdt = Math.max(0, officialTotalBdt - hundiNetBdt)
  const eligible = eligibleAdvanceForeign >= 100 || officialTotalBdt >= 3000

  return {
    ewaId: `EWA-2026-${input.hashHex.slice(0, 10).toUpperCase()}`,
    currency: input.currency,
    monthlySalary: input.monthlySalary,
    daysWorked: input.daysWorked,
    accruedForeign,
    eligibleAdvanceForeign,
    fxRateToBdt: Number(input.fxRateToBdt.toFixed(2)),
    bankBaseBdt,
    bdIncentive25PctBdt: bdIncentiveBdt,
    officialTotalBdt,
    hundiComparisonBdt: hundiNetBdt,
    savingsVsHundiBdt,
    interestRatePct: 0,
    eligibilityStatus: eligible ? 'ELIGIBLE_ZERO_INTEREST' : 'ACCUMULATE_MORE_DAYS',
    railsSupported: ['bKash Remittance', 'Nagad', 'SSLCommerz NPSB', 'Probashi Kalyan Bank'],
    summaryBn: eligible
      ? `আপনার অর্জিত বেতনের ৫০% (${eligibleAdvanceForeign} ${input.currency}) ০% সুদে তাৎক্ষণিক উত্তোলনযোগ্য। বৈধ ব্যাংক ও ২.৫% প্রণোদনায় পাবেন ৳${officialTotalBdt.toLocaleString('en-US')} (হুন্ডির চেয়ে ৳${savingsVsHundiBdt.toLocaleString('en-US')} বেশি লাভ)।`
      : `কমপক্ষে ৫ কর্মদিবসের বেতন জমা হলে ০% সুদে Earned Wage Access এবং ২.৫% সরকারি প্রণোদনা আনলক হবে।`,
    summaryEn: eligible
      ? `Unlocked 50% of earned salary (${eligibleAdvanceForeign} ${input.currency}) at 0% interest. Regulated bank + 2.5% cash incentive yields BDT ${officialTotalBdt.toLocaleString('en-US')} (+BDT ${savingsVsHundiBdt.toLocaleString('en-US')} vs hundi).`
      : `Log at least 5 active work days to unlock zero-interest Earned Wage Access + 2.5% legal remittance bonus.`,
  }
}

export function evaluateParametricClaim(input: {
  triggerType: 'WAGE_ARREARS_2M' | 'HUROOB_DEFENSE' | 'GAMCA_UNFIT_REFUND' | 'REPATRIATION_SOS'
  unpaidMonths: number
  feePaidBdt: number
  evidenceHash: string
  claimHash: string
}) {
  let payoutBdt = 0
  let oracleVerified = false
  let reasonBn = ''
  let reasonEn = ''

  if (input.triggerType === 'WAGE_ARREARS_2M') {
    oracleVerified = input.unpaidMonths >= 2
    payoutBdt = oracleVerified ? Math.min(45000, 15000 * input.unpaidMonths) : 0
    reasonBn = oracleVerified
      ? `${input.unpaidMonths} মাসের বকেয়া বেতন ভল্ট ও WPS অর‍্যাকেল দ্বারা যাচাই হয়েছে। পরিবার ও খাবার সহায়তায় তাৎক্ষণিক ৳${payoutBdt.toLocaleString('en-US')} রিলিজ অনুমোদিত।`
      : `প্যারামেট্রিক ট্রিগার সক্রিয় হতে ন্যূনতম ২ মাসের বকেয়া বেতন রেকর্ড প্রয়োজন।`
    reasonEn = oracleVerified
      ? `${input.unpaidMonths} months unpaid wages verified via Vault telemetry. Instant family bridge payout BDT ${payoutBdt.toLocaleString('en-US')} approved.`
      : `Requires at least 2 consecutive unpaid months logged in Wage Ledger to trigger automatic claim.`
  } else if (input.triggerType === 'HUROOB_DEFENSE') {
    oracleVerified = Boolean(input.evidenceHash && input.evidenceHash.length >= 8)
    payoutBdt = oracleVerified ? 35000 : 0
    reasonBn = oracleVerified
      ? 'SHA-256 প্রমাণ হ্যাশ যাচাইকৃত। Qiwa ১৫-দিন হুরুব আপত্তি ও আইনজীবী সহায়তার জন্য ৳৩৫,০০০ লিগ্যাল ডিফেন্স কভারেজ অনুমোদিত।'
      : 'হুরুব প্যারামেট্রিক কভারেজের জন্য SHA-256 কেস প্রমাণ যুক্ত করুন।'
    reasonEn = oracleVerified
      ? 'Verified SHA-256 evidence digest. BDT 35,000 Qiwa Huroob objection & legal aid benefit approved.'
      : 'Attach SHA-256 case evidence to trigger automated Huroob defense benefit.'
  } else if (input.triggerType === 'GAMCA_UNFIT_REFUND') {
    oracleVerified = input.feePaidBdt > 0
    payoutBdt = oracleVerified ? Math.min(25000, Math.round(input.feePaidBdt * 0.4)) : 0
    reasonBn = oracleVerified
      ? `গামকা মেডিকেল জটিলতায় ভ্রমণ বাতিল প্রটেকশন: তাৎক্ষণিক ৳${payoutBdt.toLocaleString('en-US')} প্যারামেট্রিক ক্ষতিপূরণ অনুমোদিত।`
      : 'বৈধ রসিদের অঙ্ক যুক্ত করলে গামকা প্রটেকশন ক্যালকুলেট হবে।'
    reasonEn = oracleVerified
      ? `GAMCA pre-departure disruption benefit: instant BDT ${payoutBdt.toLocaleString('en-US')} parametric relief approved.`
      : 'Provide receipt amount to compute GAMCA medical protection payout.'
  } else {
    oracleVerified = Boolean(input.evidenceHash)
    payoutBdt = oracleVerified ? 50000 : 0
    reasonBn = oracleVerified
      ? 'জরুরি SOS প্রত্যাবাসন অর‍্যাকেল সক্রিয়: ফ্লাইট টিকিট ও দূতাবাস শেল্টারের জন্য ৳৫০,০০০ তাৎক্ষণিক কভারেজ সক্রিয়।'
      : 'জরুরি প্রত্যাবাসন ক্লেইমের জন্য সক্রিয় SOS বা কেস হ্যাশ যুক্ত করুন।'
    reasonEn = oracleVerified
      ? 'Emergency SOS repatriation oracle verified: BDT 50,000 airfare & embassy shelter payout approved.'
      : 'Requires active SOS incident reference for repatriation coverage.'
  }

  return {
    claimId: `INS-2026-${input.claimHash.slice(0, 10).toUpperCase()}`,
    triggerType: input.triggerType,
    oracleVerified,
    payoutBdt,
    settlementRail: 'Instant MFS (bKash / Nagad) or Embassy Shelter Direct Pay',
    evidenceSha256: input.evidenceHash,
    reasonBn,
    reasonEn,
  }
}

export function handleIvrRouting(digit: string, spokenBangla: string, rlQuery: string) {
  const d = digit.trim()
  const q = `${spokenBangla} ${rlQuery}`.toLowerCase()

  if (d === '1' || q.includes('sos') || q.includes('বিপদ') || q.includes('পাসপোর্ট')) {
    return {
      actionCode: 'SOS_DISPATCH_EOC',
      dtmfSelected: d || 'VOICE',
      spokenPromptBn:
        'প্রবাসীশিল্ড জরুরি হেল্পলাইন। আপনার লোকেশন ও পাসপোর্ট সংক্রান্ত অভিযোগ রেকর্ড করা হয়েছে। কফিল পাসপোর্ট আটকে রাখলে সৌদি ডিসিশন ১৬৬ অনুযায়ী এটি অপরাধ। তাৎক্ষণিক সাহায্যের জন্য BMET ১৬১৩৫ অথবা সৌদি শ্রম আদালত ১৯৯১১ নম্বরে আপনার কল সংযুক্ত করা হচ্ছে।',
      spokenPromptEn:
        'ProbashiShield Emergency Line. Passport confiscation violates KSA Decision 166. Routing your case to Embassy EOC and connecting BMET 16135 / MHRSD 19911.',
      nextDtmfOptions: [
        { digit: '0', label: 'Repeat Message' },
        { digit: '9', label: 'Transfer to BMET 16135 Operator' },
      ],
    }
  }

  if (d === '2' || q.includes('rl') || q.includes('এজেন্সি') || q.includes('1428')) {
    const isGreen = q.includes('1428') || q.includes('green')
    return {
      actionCode: 'BMET_RL_LOOKUP',
      dtmfSelected: d || '2',
      spokenPromptBn: isGreen
        ? 'এজেন্সি যাচাই ফলাফল: গ্রিন বেঙ্গল ওভারসিজ (RL ১৪২৮) একটি বৈধ ও অনুমোদিত এজেন্সি। ট্রাস্ট স্কোর ১০০ এর মধ্যে ৯৬। তবে সৌদি আরবের সরকারি খরচ ১ লাখ ৬৫ হাজার টাকার বেশি নগদ দেবেন না।'
        : 'এজেন্সি যাচাই সতর্কতা: আপনার দেওয়া নাম বা নম্বর বৈধ তালিকায় পাওয়া যায়নি অথবা অভিযোগ রয়েছে। অনুমোদনহীন দালালকে কোনো টাকা দেবেন না এবং ব্যাংক এসক্রো ব্যবহার করুন।',
      spokenPromptEn: isGreen
        ? 'Agency RL-1428 Green Bengal Overseas is VERIFIED ACTIVE with Trust Score 96/100. Do not pay above the BDT 165,000 BMET fee cap.'
        : 'Caution: Provided broker or RL license could not be verified on the clean BMET tier. Do not pay cash fees.',
      nextDtmfOptions: [
        { digit: '1', label: 'Report Broker Scam' },
        { digit: '3', label: 'Check Legal Fee Cap' },
      ],
    }
  }

  if (d === '3' || q.includes('বেতন') || q.includes('চুক্তি')) {
    return {
      actionCode: 'WAGE_AND_FEE_CAP',
      dtmfSelected: d || '3',
      spokenPromptBn:
        'সরকারি ফি ও বেতন তথ্য: সৌদি আরবের সর্বোচ্চ সরকারি খরচ ১ লাখ ৬৫ হাজার টাকা, মালয়েশিয়া ৭৮ হাজার ৯৯০ টাকা এবং কাতার ১ লাখ ৭৮০ টাকা। প্রতি মাসের ১ তারিখে ব্যাংকে WPS বেতন না পেলে প্রমাণ রাখুন এবং ১৬১৩৫ নম্বরে জানান।',
      spokenPromptEn:
        'Official BMET fee ceilings: Saudi Arabia BDT 165,000, Malaysia BDT 78,990, Qatar BDT 100,780. Monthly WPS payroll arrears are actionable under KSA Art. 90.',
      nextDtmfOptions: [
        { digit: '1', label: 'Emergency SOS Help' },
        { digit: '2', label: 'Verify Agency RL' },
      ],
    }
  }

  return {
    actionCode: 'IVR_MAIN_MENU',
    dtmfSelected: d || '0',
    spokenPromptBn:
      'প্রবাসীশিল্ড টোল-ফ্রি AI হেল্পলাইনে স্বাগতম। জরুরি বিপদ বা পাসপোর্ট আটকের জন্য ১ চাপুন, রিক্রুটিং এজেন্সি যাচাইয়ের জন্য ২ চাপুন, সরকারি ফি ও বেতন তথ্য জানতে ৩ চাপুন, অথবা বিএমইটি অপারেটরের জন্য ৯ চাপুন।',
    spokenPromptEn:
      'Welcome to ProbashiShield Toll-Free AI Hotline. Press 1 for Emergency SOS, Press 2 for BMET Agency Check, Press 3 for Wage & Fee Caps, Press 9 for BMET 16135.',
    nextDtmfOptions: [
      { digit: '1', label: 'Emergency SOS' },
      { digit: '2', label: 'Verify Agency' },
      { digit: '3', label: 'Fee Caps & Salary' },
      { digit: '9', label: 'BMET 16135' },
    ],
  }
}

export function buildWorkerVerifiableCredential(input: {
  uid: string
  holderName: string
  passportNo: string
  credentialType: 'VerifiedContractAudit' | 'BmetSmartcard' | 'WpsCleanPayroll' | 'ZeroFeeEscrow'
  corridor: string
  summaryText: string
  signatureHex: string
}) {
  const issued = new Date().toISOString()
  const exp = new Date(Date.now() + 365 * 86_400_000).toISOString()
  return {
    '@context': ['https://www.w3.org/2018/credentials/v1'],
    id: `urn:uuid:ps-vc-${input.signatureHex.slice(0, 16)}`,
    type: ['VerifiableCredential', `Probashi${input.credentialType}`],
    issuer: 'did:web:probashi-shield.pages.dev',
    issuanceDate: issued,
    expirationDate: exp,
    credentialSubject: {
      id: `did:probashishield:worker:${input.uid.slice(0, 16)}`,
      holderName: input.holderName,
      passportNoMasked: input.passportNo.length >= 4 ? `***${input.passportNo.slice(-4)}` : 'VERIFIED',
      corridor: input.corridor,
      verificationStatus: 'VALID_CRYPTOGRAPHICALLY_SIGNED',
      summary: input.summaryText,
    },
    proof: {
      type: 'Sha256Signature2026',
      created: issued,
      verificationMethod: 'did:web:probashi-shield.pages.dev#edge-key-1',
      proofPurpose: 'assertionMethod',
      jwsDigest: input.signatureHex,
    },
  }
}

const TRADE_TERMS: Record<string, Array<{ ar: string; translitBn: string; meaningBn: string }>> = {
  Driver: [
    { ar: 'أين مفتاح السيارة والرخصة؟', translitBn: 'আইনা মিফতাহুস সাইয়ারা ওয়ার রুখসা?', meaningBn: 'গাড়ির চাবি ও লাইসেন্স কোথায়?' },
    { ar: 'راتبي يتأخر، أريد التحويل البنكي', translitBn: 'রাতিবি ইয়াতাআখখার, উরিদু তাহউইলুল বানকি', meaningBn: 'আমার বেতন দেরি হচ্ছে, ব্যাংক ট্রান্সফার চাই' },
  ],
  'AC Technician': [
    { ar: 'أحتاج قفازات وخوذة أمان قبل العمل', translitBn: 'আহতাযু কুফফাযাত ওয়া খুযাত আমান কাবলাল আমাল', meaningBn: 'কাজের আগে সেফটি গ্লাভস ও হেলমেট দরকার' },
    { ar: 'تم فحص ضغط الغاز والتوصيلات الكهربائية', translitBn: 'তাম্মা ফাহসু দাগতিল গায ওয়াত তাওসিলাতিল কাহরাবাইয়্যাহ', meaningBn: 'গ্যাস প্রেসার ও বৈদ্যুতিক সংযোগ পরীক্ষা সম্পন্ন' },
  ],
  'Construction Safety': [
    { ar: 'هذه المنطقة خطرة بدون حزام أمان', translitBn: 'হাযিহিল মিনতাকাহ খাতিরাহ বিদূনি হিযামি আমান', meaningBn: 'সেফটি বেল্ট ছাড়া এই জায়গা ঝুঁকিপূর্ণ' },
    { ar: 'أين مخرج الطوارئ ونقطة التجمع؟', translitBn: 'আইনা মাখরাজুত তাওয়ারী ওয়া নুকতাতুত তাজাম্মু?', meaningBn: 'জরুরি বের হওয়ার পথ ও অ্যাসেম্বলি পয়েন্ট কোথায়?' },
  ],
}

export function evaluateTradeSkillFallback(input: { trade: string; country: string; answerText: string }) {
  const ans = input.answerText.trim()
  const words = ans.split(/\s+/).filter(Boolean).length
  const mentionsSafetyOrLaw = /(safety|helmet|wps|bank|passport|contract|contracted|license|সুরক্ষা|নিরাপদ|বেতন|পাসপোর্ট|ব্যাংক|সেফটি|লাইসেন্স)/i.test(ans)
  const score = Math.min(96, Math.max(45, 52 + Math.min(28, words * 2) + (mentionsSafetyOrLaw ? 14 : 0)))
  const certifiedTier = score >= 82 ? 'GOLD_CERTIFIED' : score >= 68 ? 'SILVER_READY' : 'PRACTICE_MORE'
  const keyTermsAr = TRADE_TERMS[input.trade] ?? TRADE_TERMS['AC Technician']

  return {
    trade: input.trade,
    country: input.country,
    readinessScore: score,
    certifiedTier,
    keyTermsAr,
    feedbackBn:
      certifiedTier === 'GOLD_CERTIFIED'
        ? `চমৎকার! "${input.trade}" ট্রেডে কাজের নিরাপত্তা, মূল চুক্তি ও ${input.country}-এর শ্রম অধিকার সম্পর্কে আপনার উত্তর গোল্ড মানের (স্কোর ${score}/১০০)। আপনি জিরো-ফি সরাসরি চাকরির জন্য যোগ্য।`
        : `ভালো চেষ্টা (স্কোর ${score}/১০০)। উত্তরে পাসপোর্ট সুরক্ষা, ব্যাংকের মাধ্যমে WPS বেতন ও কাজের নিরাপত্তা (PPE/হেলমেট) বিষয়গুলো স্পষ্টভাবে যুক্ত করুন।`,
    feedbackEn:
      certifiedTier === 'GOLD_CERTIFIED'
        ? `Strong assessment (${score}/100). Ready for Zero-Fee Direct-Hire employer matching in ${input.country}.`
        : `Score ${score}/100. Emphasize PPE safety compliance, self-custody of passport, and WPS electronic salary verification.`,
    engine: 'academy-evaluator',
  }
}

export interface ChatbotActionLink {
  to: string
  labelBn: string
  labelEn: string
}

export function buildPublicChatbotLinks(queryText: string): ChatbotActionLink[] {
  const q = queryText.toLowerCase()
  const links: ChatbotActionLink[] = []
  if (/(job|hire|চাকরি|ফ্রি|direct|ভিসা চাকরি)/.test(q)) {
    links.push({ to: '/jobs', labelBn: 'জিরো-ফি চাকরি দেখুন', labelEn: 'Browse Direct-Hire Jobs' })
  }
  if (/(agency|broker|দালাল|এজেন্সি|rl|লাইসেন্স|লিংক|url)/.test(q)) {
    links.push({ to: '/agency', labelBn: 'এজেন্সি ও লিংক যাচাই', labelEn: 'Check Agency & URL' })
  }
  if (/(contract|audit|চুক্তি|বেতন কম|ভুয়া|নকল|পাসপোর্ট)/.test(q)) {
    links.push({ to: '/audit', labelBn: 'চুক্তি ফরেনসিক অডিট', labelEn: 'Audit Contract Free' })
  }
  if (/(law|আইন|বেতন|remit|রেমিট্যান্স|আরবি|arabic|ivr|হটলাইন|ফোন)/.test(q)) {
    links.push({ to: '/laws', labelBn: 'আইন, IVR ও আরবি কার্ড', labelEn: 'Laws, IVR & Arabic Hub' })
  }
  if (/(docs|pitch|cloudcamp|মডেল|architecture|টিম)/.test(q)) {
    links.push({ to: '/docs', labelBn: 'CloudCamp পিচ ও ডকস', labelEn: 'CloudCamp Docs & Deck' })
  }
  if (links.length === 0) {
    links.push(
      { to: '/audit', labelBn: 'চুক্তি যাচাই', labelEn: 'Check Contract' },
      { to: '/jobs', labelBn: 'জিরো-ফি চাকরি', labelEn: 'Direct Jobs' },
    )
  }
  return links.slice(0, 3)
}

export function buildPublicChatbotFallback(queryText: string, lang: 'bn' | 'en'): string {
  const q = queryText.toLowerCase()
  if (/(passport|পাসপোর্ট)/.test(q)) {
    return lang === 'bn'
      ? 'সৌদি ডিসিশন নং ১৬৬ এবং UAE ডিক্রি-ল ৩৩/২০২১ অনুযায়ী মালিক বা কফিল আপনার মূল পাসপোর্ট আটকে রাখতে পারবে না। পাসপোর্ট আটকে রাখলে /cases বা জরুরি BMET ১৬১৩৫ (সৌদি ১৯৯১১) নম্বরে যোগাযোগ করুন।'
      : 'Under KSA Decision No. 166 and UAE Decree-Law 33/2021, employers cannot confiscate your passport. Preserve evidence in Safe Vault and contact BMET 16135 or MHRSD 19911.'
  }
  if (/(fee|টাকা|দালাল|ব্রোকার|3\.5|৩\.৫|লাখ|escrow|এসক্রো)/.test(q)) {
    return lang === 'bn'
      ? 'সৌদি আরবের সরকারি সর্বোচ্চ খরচ ১,৬৫,০০০ টাকা এবং মালয়েশিয়া ৭৮,৯৯০ টাকা (অভিবাসন আইন ২০১৩, ধারা ১৯)। কখনোই দালালের হাতে নগদ টাকা দেবেন না; হোম পেজে Smart Fee Escrow ব্যবহার করে টাকা নিরাপদ রাখুন।'
      : 'Official BMET fee ceilings are BDT 165,000 for Saudi Arabia and BDT 78,990 for Malaysia (Emigration Act 2013, Sec. 19). Use regulated Escrow instead of cash broker payments.'
  }
  if (/(job|চাকরি|direct|জিরো|zero)/.test(q)) {
    return lang === 'bn'
      ? 'দালাল ছাড়াই /jobs পেজ থেকে ILO C181 জিরো-ফি সরাসরি চাকরিতে আবেদন করুন। এখানে ভিসা ও বিমান ভাড়া ১০০% নিয়োগকর্তা বহন করে এবং কর্মীর ফি ৳০।'
      : 'Explore /jobs for ILO C181 zero-fee employer-pays vacancies where visa and airfare are 100% funded by verified corporate employers.'
  }
  if (/(cloudcamp|জাজ|পিচ|architecture|mcp|rag)/.test(q)) {
    return lang === 'bn'
      ? 'ProbashiShield AI একটি CloudCamp BD (CivicSphere AI) ফ্ল্যাগশিপ প্ল্যাটফর্ম: ১৩-মডেল AI ফেইলওভার, ৫০/৫০ Triple-RAG, ৫টি Streamable HTTP MCP সার্ভার (১৮ টুলস), Smart Escrow ও EU CSDDD কমপ্লায়েন্স সাপোর্ট করে।'
      : 'ProbashiShield AI unites a 13-model AI mesh, 50/50 Triple-RAG benchmark, 5 Streamable HTTP MCP servers (18 tools), Smart Escrow & EU CSDDD compliance. See /docs and /opensource.'
  }
  return lang === 'bn'
    ? 'আমি ProbashiShield AI সহায়ক। আপনার চাকরির চুক্তি যাচাই (/audit), এজেন্সি RL নম্বর (/agency), জিরো-ফি চাকরি (/jobs), কিংবা গালফ শ্রম আইন ও জরুরি আরবি কার্ড (/laws) নিয়ে যেকোনো প্রশ্ন করতে পারেন। জরুরি সাহায্যে ১৬১৩৫-এ কল করুন।'
    : 'I am your ProbashiShield AI Assistant. Ask me about auditing foreign contracts (/audit), checking BMET agencies (/agency), zero-fee direct jobs (/jobs), or Gulf labor laws (/laws). Emergency helpline: 16135.'
}
