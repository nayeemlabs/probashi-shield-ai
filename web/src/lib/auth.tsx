import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { auth, db } from './firebase'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'

export interface UserClaims {
  role: 'admin' | 'embassy' | 'agency' | 'worker'
  admin: boolean
  embassy: boolean
  orgId?: string
  orgRole?: 'owner' | 'admin' | 'staff' | 'viewer'
}

const DEFAULT_CLAIMS: UserClaims = { role: 'worker', admin: false, embassy: false }

interface AuthCtx {
  user: User | null
  claims: UserClaims
  isAdmin: boolean
  isEmbassy: boolean
  loading: boolean
  signInEmail: (email: string, password: string) => Promise<void>
  signUpEmail: (email: string, password: string) => Promise<void>
  resetPassword: (email: string) => Promise<void>
  signInGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refreshClaims: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

function parseClaims(raw: Record<string, unknown>): UserClaims {
  const admin = raw.admin === true || raw.role === 'admin'
  const embassy = admin || raw.embassy === true || raw.role === 'embassy'
  const rawRole = typeof raw.role === 'string' ? raw.role : admin ? 'admin' : embassy ? 'embassy' : 'worker'
  const role = (['admin', 'embassy', 'agency', 'worker'].includes(rawRole) ? rawRole : 'worker') as UserClaims['role']
  const orgId = typeof raw.orgId === 'string' ? raw.orgId : undefined
  const rawOrgRole = typeof raw.orgRole === 'string' ? raw.orgRole : undefined
  const orgRole = (rawOrgRole && ['owner', 'admin', 'staff', 'viewer'].includes(rawOrgRole) ? rawOrgRole : undefined) as UserClaims['orgRole']
  return { role, admin, embassy, orgId, orgRole }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [claims, setClaims] = useState<UserClaims>(DEFAULT_CLAIMS)
  const [loading, setLoading] = useState(true)

  async function syncClaims(u: User | null, force = false) {
    if (!u) {
      setClaims(DEFAULT_CLAIMS)
      return
    }
    try {
      const res = await u.getIdTokenResult(force)
      setClaims(parseClaims(res.claims))
    } catch {
      setClaims(DEFAULT_CLAIMS)
    }
  }

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u)
    await syncClaims(u, false)
    setLoading(false)
    if (u) {
      try {
        const ref = doc(db, 'users', u.uid)
        const snap = await getDoc(ref)
        const data = snap.data() ?? {}
        const photo = data.photoURL || u.photoURL || null
        if (!snap.exists() || data.photoURL !== photo || data.email !== u.email) {
          await setDoc(ref, { uid: u.uid, email: u.email, name: u.displayName, photoURL: photo, updatedAt: serverTimestamp() }, { merge: true })
        }
      } catch { /* non-blocking */ }
    }
  }), [])

  const value: AuthCtx = {
    user,
    claims,
    isAdmin: claims.admin,
    isEmbassy: claims.embassy,
    loading,
    signInEmail: async (email, password) => {
      await signInWithEmailAndPassword(auth, email, password)
    },
    signUpEmail: async (email, password) => {
      await createUserWithEmailAndPassword(auth, email, password)
    },
    resetPassword: async (email) => {
      await sendPasswordResetEmail(auth, email)
    },
    signInGoogle: async () => {
      await signInWithPopup(auth, new GoogleAuthProvider())
    },
    signOut: () => fbSignOut(auth),
    refreshClaims: () => syncClaims(user, true),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
