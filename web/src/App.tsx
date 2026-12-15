import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import Landing from './pages/Landing'

const Login = lazy(() => import('./pages/Login'))
const Audit = lazy(() => import('./pages/Audit'))
const Family = lazy(() => import('./pages/Family'))
const Eoc = lazy(() => import('./pages/Eoc'))
const Agency = lazy(() => import('./pages/Agency'))
const Laws = lazy(() => import('./pages/Laws'))
const Vault = lazy(() => import('./pages/Vault'))
const Admin = lazy(() => import('./pages/Admin'))
const Docs = lazy(() => import('./pages/Docs'))
const AdminDocs = lazy(() => import('./pages/AdminDocs'))
const Settings = lazy(() => import('./pages/Settings'))
const Workspace = lazy(() => import('./pages/Workspace'))
const Cases = lazy(() => import('./pages/Cases'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const OpenSourceHub = lazy(() => import('./pages/OpenSourceHub'))
const Demo = lazy(() => import('./pages/Demo'))
const BusinessModel = lazy(() => import('./pages/BusinessModel'))
const Jobs = lazy(() => import('./pages/Jobs'))
const ToolsHub = lazy(() => import('./pages/ToolsHub'))
const Verify = lazy(() => import('./pages/Verify'))
const PitchDeck = lazy(() => import('./pages/PitchDeck'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteSkeleton() {
  return (
    <div className="min-h-screen bg-paper text-ink" aria-busy="true">
      <div className="h-[68px] border-b border-rule bg-paper" />
      <div className="container space-y-5 py-10">
        <div className="h-8 w-64 animate-pulse border border-rule bg-paper-2" />
        <div className="h-4 w-96 max-w-full animate-pulse bg-paper-2" />
        <div className="grid gap-4 pt-2 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-32 animate-pulse border border-rule bg-paper-2" />
          ))}
        </div>
      </div>
    </div>
  )
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <RouteSkeleton />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="/register" element={<Login />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/pitch" element={<PitchDeck />} />
            <Route path="/pitch-deck" element={<PitchDeck />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/tools" element={<ToolsHub />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/business-model" element={<BusinessModel />} />
            <Route path="/audit" element={<RequireAuth><Audit /></RequireAuth>} />
            <Route path="/family" element={<RequireAuth><Family /></RequireAuth>} />
            <Route path="/eoc" element={<RequireAuth><Eoc /></RequireAuth>} />
            <Route path="/agency" element={<Agency />} />
            <Route path="/laws" element={<Laws />} />
            <Route path="/vault" element={<RequireAuth><Vault /></RequireAuth>} />
            <Route path="/app" element={<RequireAuth><Workspace /></RequireAuth>} />
            <Route path="/onboarding" element={<RequireAuth><Workspace /></RequireAuth>} />
            <Route path="/cases" element={<RequireAuth><Cases /></RequireAuth>} />
            <Route path="/console" element={<RequireAuth><Cases /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
            <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
            <Route path="/admin/docs" element={<RequireAuth><AdminDocs /></RequireAuth>} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/opensource" element={<OpenSourceHub />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
