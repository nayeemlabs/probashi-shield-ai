// Create a throwaway demo account for judges.
// Usage: node tools/create-demo-user.mjs
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const saFile = readdirSync(root).find((f) => f.includes('firebase-adminsdk') && f.endsWith('.json'))
if (!saFile) throw new Error('service account JSON not found in repo root')
const sa = JSON.parse(readFileSync(join(root, saFile), 'utf8'))
initializeApp({ credential: cert(sa) })

const email = 'demo@probashishield.dev'
const password = 'Demo2026!'
try {
  const u = await getAuth().createUser({ email, password, displayName: 'Demo Judge' })
  console.log('created', u.uid, email)
} catch (e) {
  if (e.code === 'auth/email-already-exists') {
    await getAuth().updateUser((await getAuth().getUserByEmail(email)).uid, { password })
    console.log('exists — password reset', email)
  } else throw e
}
console.log('login:', email, '/', password)
