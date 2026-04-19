import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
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
          <Route path="/dashboard" element={<DashboardRoute />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
