// Assign Firebase Auth Custom Claims for Role-Based Access Control (RBAC)
// Usage:
//   node tools/set-claims.mjs <email> <role> [orgId] [orgRole]
// Roles: admin | embassy | agency | worker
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

const [, , emailArg, roleArg = 'worker', orgIdArg, orgRoleArg] = process.argv
if (!emailArg) {
  console.error('Usage: node tools/set-claims.mjs <email> <admin|embassy|agency|worker> [orgId] [orgRole]')
  process.exit(1)
}

const VALID_ROLES = new Set(['admin', 'embassy', 'agency', 'worker'])
if (!VALID_ROLES.has(roleArg)) {
  console.error(`Invalid role "${roleArg}". Expected one of: admin, embassy, agency, worker`)
  process.exit(1)
}

const auth = getAuth()
const user = await auth.getUserByEmail(emailArg)
const claims = {
  role: roleArg,
  admin: roleArg === 'admin',
  embassy: roleArg === 'embassy' || roleArg === 'admin',
  ...(orgIdArg ? { orgId: orgIdArg } : {}),
  ...(orgRoleArg ? { orgRole: orgRoleArg } : {}),
}

await auth.setCustomUserClaims(user.uid, claims)
console.log(`Updated custom claims for ${emailArg} (${user.uid}):`, JSON.stringify(claims))
