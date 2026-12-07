// Disable public demo user for production security and replace personal emails in public Firestore team collection
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const saFile = readdirSync(root).find((f) => f.includes('firebase-adminsdk') && f.endsWith('.json'))
if (!saFile) throw new Error('service account JSON not found in repo root')
const sa = JSON.parse(readFileSync(join(root, saFile), 'utf8'))
initializeApp({ credential: cert(sa) })

const auth = getAuth()
try {
  const demo = await auth.getUserByEmail('demo@probashishield.dev')
  await auth.updateUser(demo.uid, { disabled: true })
  console.log('Disabled demo@probashishield.dev:', demo.uid)
} catch (e) {
  console.log('Demo user check:', e.code || e.message)
}

const db = getFirestore()
const teamSnap = await db.collection('team').get()
let cleaned = 0
for (const docSnap of teamSnap.docs) {
  const email = String(docSnap.data().email ?? '')
  if (email.toLowerCase().includes('@gmail.com') || email.toLowerCase().includes('jannatulnayeem')) {
    await docSnap.ref.update({ email: 'contact@probashi-shield.equisaas-bd.com' })
    cleaned++
  }
}
console.log(`Sanitized ${cleaned} personal email(s) in Firestore team collection (total: ${teamSnap.size}).`)
