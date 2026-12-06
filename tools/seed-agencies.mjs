// Idempotently seed verified BMET Agencies and Gulf Kafil Knowledge Graph into Firestore
// Usage: node tools/seed-agencies.mjs
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const saFile = readdirSync(root).find((f) => f.includes('firebase-adminsdk') && f.endsWith('.json'))
if (!saFile) throw new Error('service account JSON not found in repo root')
const sa = JSON.parse(readFileSync(join(root, saFile), 'utf8'))
initializeApp({ credential: cert(sa) })

const db = getFirestore()

const AGENCIES = [
  {
    id: 'AGY-GREEN-BENGAL',
    name: 'Green Bengal Overseas Ltd.',
    rlNumber: 'RL-1428',
    proprietor: 'Alhaj Md. Shafiqur Rahman',
    status: 'VERIFIED_ACTIVE',
    trustScore: 96,
    complaintCount: 0,
    wpsComplianceRate: 98.4,
    notesBn: 'বৈধ BMET লাইসেন্সপ্রাপ্ত, শূন্য প্রতারণা অভিযোগ ও সময়মতো WPS বেতন নিশ্চয়তা।',
    source: 'bmet_import',
    verification: { level: 'documents' },
  },
  {
    id: 'AGY-GULF-HORIZON',
    name: 'Gulf Horizon Overseas Agency',
    rlNumber: 'RL-0892',
    proprietor: 'Tariqul Islam Khan',
    status: 'UNDER_SURVEILLANCE',
    trustScore: 54,
    complaintCount: 19,
    wpsComplianceRate: 64.2,
    notesBn: 'অতিরিক্ত ফি ও পেশা অমিলের ১৯টি অভিযোগের কারণে BMET-এর নজরদারিতে।',
    source: 'bmet_import',
    verification: { level: 'documents' },
  },
  {
    id: 'AGY-HASAN-DALAL',
    name: 'Hasan Dalal / Al-Hasan Overseas (Unregistered)',
    rlNumber: null,
    proprietor: 'Hasan Ali (Sub-Agent Broker)',
    status: 'UNREGISTERED_FRAUD',
    trustScore: 12,
    complaintCount: 14,
    wpsComplianceRate: 15.0,
    notesBn: 'অননুমোদিত দালাল! ড্রাইভারের কথা বলে ক্লিনার ভিসা ও ৩.৫ লাখ টাকা হাতিয়ে নেওয়ার ১৪টি অভিযোগ রয়েছে।',
    source: 'crowd',
    verification: { level: 'unverified' },
  },
]

const KAFILS = [
  {
    id: 'KFL-AL-BASHAER',
    nameEn: 'Al-Bashaer General Trading & Contracting Est.',
    nameAr: 'مؤسسة البشائر للتجارة والمقاولات',
    crNumber: '1010729381',
    city: 'Riyadh',
    country: 'Saudi Arabia',
    trustScore: 18,
    wageWithholdingRisk: 'CRITICAL',
    complaintHistory: [
      'CMP-2025-081: Withheld 4 months salary for 6 Bangladeshi workers (Art. 90 breach)',
      'CMP-2025-112: Confiscated worker passports upon arrival at King Khalid Airport (Decision 166 breach)',
      'CMP-2026-004: Forceful reassignment from Heavy Driver to Farm Cleaning in Al-Kharj (Art. 38 breach)',
    ],
  },
  {
    id: 'KFL-AL-MADINAH-GOOD',
    nameEn: 'Al-Madinah Logistics & Cold Chain LLC',
    nameAr: 'شركة المدينة للخدمات اللوجستية',
    crNumber: '1010349821',
    city: 'Jeddah',
    country: 'Saudi Arabia',
    trustScore: 95,
    wageWithholdingRisk: 'LOW',
    complaintHistory: [],
  },
]

for (const a of AGENCIES) {
  await db.collection('agencies').doc(a.id).set(
    { ...a, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
}
for (const k of KAFILS) {
  await db.collection('kafils').doc(k.id).set(
    { ...k, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  )
}

console.log(`Seeded ${AGENCIES.length} agencies and ${KAFILS.length} kafils to Firestore.`)
