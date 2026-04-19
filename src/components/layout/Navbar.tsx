import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@/auth/AuthProvider'
import AuthModal from '@/components/ui/AuthModal'
import { useViewport } from '@/hooks/useViewport'

function emailHandle(email?: string | null): string {
  if (!email) return ''
  const [handle] = email.split('@')
  return handle || email
}

export default function Navbar() {
  const { user, signOut } = useAuth()
  const [modal, setModal] = useState<'sign_in' | 'sign_up' | null>(null)
  const { isMobile } = useViewport()

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between"
        style={{
          height: isMobile ? '56px' : '64px',
          padding: isMobile ? '0 12px' : '0 32px',
          backgroundColor: 'rgba(6, 50, 78, 0.08)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          borderBottom: '1px solid rgba(144, 224, 239, 0.08)',
        }}
      >
        {/* Logo */}
        <a
          href="/"
          style={{
            color: 'rgba(255,255,255,0.80)',
            fontWeight: 700,
            fontSize: isMobile ? '0.68rem' : '0.82rem',
            letterSpacing: isMobile ? '0.14em' : '0.22em',
            textTransform: 'uppercase',
            textDecoration: 'none',
          }}
        >
          Earth Twin
        </a>

        {/* Auth area */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              {!isMobile && (
                <span style={{ color: 'rgba(52,211,153,0.80)', fontSize: '0.80rem', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {emailHandle(user.email)}
                </span>
              )}
              <button
                onClick={() => signOut()}
                style={{
                  color: 'rgba(248,113,113,0.75)',
                  fontSize: isMobile ? '0.74rem' : '0.875rem',
                  fontWeight: 500,
                  padding: isMobile ? '0.36rem 0.75rem' : '0.45rem 1rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(248,113,113,0.25)',
                  background: 'transparent',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s, color 0.2s',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'rgba(248,113,113,0.55)'
                  e.currentTarget.style.color = '#f87171'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'rgba(248,113,113,0.25)'
                  e.currentTarget.style.color = 'rgba(248,113,113,0.75)'
                }}
              >
                Sign Out
              </button>
            </>
          ) : isMobile ? (
            <button
              onClick={() => setModal('sign_in')}
              style={{
                backgroundColor: 'rgba(10, 120, 160, 0.55)',
                backdropFilter: 'blur(12px)',
                color: '#ffffff',
                padding: '0.36rem 0.82rem',
                borderRadius: '999px',
                fontSize: '0.74rem',
                fontWeight: 600,
                border: '1px solid rgba(144,224,239,0.30)',
                cursor: 'pointer',
                transition: 'background-color 0.2s, box-shadow 0.2s, border-color 0.2s',
                boxShadow: '0 0 12px rgba(72,202,228,0.22)',
              }}
            >
              Sign In
            </button>
          ) : (
            <>
              <button
                onClick={() => setModal('sign_up')}
                style={{
                  color: 'rgba(255,255,255,0.75)',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  padding: '0.45rem 1rem',
                  borderRadius: '999px',
                  border: '1px solid rgba(144,224,239,0.20)',
                  background: 'transparent',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s, color 0.2s',
                  backdropFilter: 'blur(8px)',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'rgba(144,224,239,0.50)'
                  e.currentTarget.style.color = '#ffffff'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'rgba(144,224,239,0.20)'
                  e.currentTarget.style.color = 'rgba(255,255,255,0.75)'
                }}
              >
                Sign in
              </button>
              <button
                onClick={() => setModal('sign_in')}
                style={{
                  backgroundColor: 'rgba(10, 120, 160, 0.55)',
                  backdropFilter: 'blur(12px)',
                  color: '#ffffff',
                  padding: '0.45rem 1.25rem',
                  borderRadius: '999px',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  border: '1px solid rgba(144,224,239,0.30)',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s, box-shadow 0.2s, border-color 0.2s',
                  boxShadow: '0 0 16px rgba(72,202,228,0.25)',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.backgroundColor = 'rgba(18, 150, 195, 0.70)'
                  e.currentTarget.style.boxShadow = '0 0 24px rgba(72,202,228,0.50)'
                  e.currentTarget.style.borderColor = 'rgba(144,224,239,0.55)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.backgroundColor = 'rgba(10, 120, 160, 0.55)'
                  e.currentTarget.style.boxShadow = '0 0 16px rgba(72,202,228,0.25)'
                  e.currentTarget.style.borderColor = 'rgba(144,224,239,0.30)'
                }}
              >
                Log in
              </button>
            </>
          )}
        </div>
      </nav>

      <AnimatePresence>
        {modal && (
          <AuthModal
            key={modal}
            initialMode={modal}
            onClose={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
