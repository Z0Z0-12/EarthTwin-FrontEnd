import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
import AboutPage from './pages/AboutPage.tsx'
import DemoPage from './pages/DemoPage.tsx'
import ContactPage from './pages/ContactPage.tsx'
import { AuthProvider } from './auth/AuthProvider.tsx'

function DashboardRoute() {
  const navigate = useNavigate()
  return <DashboardPage onBack={() => navigate('/')} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"          element={<App />} />
          <Route path="/about"     element={<AboutPage />} />
          <Route path="/demo"      element={<DemoPage />} />
          <Route path="/contact"   element={<ContactPage />} />
          <Route path="/dashboard" element={<DashboardRoute />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
