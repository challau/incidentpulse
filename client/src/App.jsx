import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/Auth'
const Workspace = lazy(() => import('./layouts/Workspace'))
import Landing from './pages/Landing'
const Auth = lazy(() => import('./pages/Auth'))
const Lists = lazy(() => import('./pages/Lists'))
const Incident = lazy(() => import('./pages/Incident'))
const Settings = lazy(() => import('./pages/Settings'))
import { Boundary, Problem } from './pages/Problem'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Monitor = lazy(() => import('./pages/Monitor'))
export default function App() {
  return (
    <Boundary>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<main className="empty">Loading…</main>}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/register" element={<Auth key="register" signup />} />
              <Route path="/login" element={<Auth key="login" />} />
              <Route element={<Workspace />}>
                <Route path="/dashboard" element={<Dashboard key="overview" />} />
                <Route path="/analytics" element={<Dashboard key="analytics" analytics />} />
                <Route path="/monitors" element={<Lists key="monitors" />} />
                <Route path="/monitors/:id" element={<Monitor />} />
                <Route path="/incidents" element={<Lists key="incidents" incidents />} />
                <Route path="/incidents/:id" element={<Incident />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<Problem />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </Boundary>
  )
}
