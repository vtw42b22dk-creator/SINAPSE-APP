import { HashRouter, Routes, Route } from 'react-router-dom'
import Hub from './pages/Hub'
import Projects from './pages/Projects'
import ProjectWorkspace from './pages/ProjectWorkspace'
import Synapse from './pages/Synapse'
import Calendar from './pages/Calendar'
import Tasks from './pages/Tasks'
import Journal from './pages/Journal'
import Wishlist from './pages/Wishlist'
import Finance from './pages/Finance'
import Vinted from './pages/Vinted'
import QuickAdd from './pages/QuickAdd'
import Focus from './pages/Focus'
import Brief from './pages/Brief'
import AuthGate from './components/AuthGate'
import SyncRoot from './components/SyncRoot'
import VintedLink from './components/VintedLink'
import AppShell from './components/AppShell'
import VoiceCommand from './components/VoiceCommand'
import RouteAccent from './lib/RouteAccent'
import { AuthProvider } from './lib/AuthContext'
import { ThemeProvider } from './lib/ThemeContext'
import { MOBILE_GLOBAL_CSS } from './lib/mobileUi'
import { MODULE_ACCENT_CSS } from './lib/theme'

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <RouteAccent />
          <style>{MOBILE_GLOBAL_CSS + MODULE_ACCENT_CSS}</style>
          <AuthGate>
            <SyncRoot>
            <VintedLink />
            <AppShell>
            <Routes>
              <Route path="/" element={<Hub />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:projectId" element={<ProjectWorkspace />} />
              <Route path="/projects/:projectId/:moduleId" element={<ProjectWorkspace />} />
              <Route path="/synapse" element={<Projects />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/tasks" element={<Tasks />} />
              <Route path="/journal" element={<Journal />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/finance" element={<Finance />} />
              <Route path="/vinted" element={<Vinted />} />
              <Route path="/vinted/:secao" element={<Vinted />} />
              <Route path="/quick" element={<QuickAdd />} />
              <Route path="/focus" element={<Focus />} />
              <Route path="/relatorio" element={<Brief />} />
            </Routes>
            </AppShell>
            <VoiceCommand />
            </SyncRoot>
          </AuthGate>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
