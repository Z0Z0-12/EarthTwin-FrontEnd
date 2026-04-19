import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '@/auth/AuthProvider'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useViewport } from '@/hooks/useViewport'

interface Props {
  initialMode?: 'sign_in' | 'sign_up'
  onClose: () => void
}

export default function AuthModal({ initialMode = 'sign_in', onClose }: Props) {
  const { signInWithPassword, signUpWithPassword } = useAuth()
  const { isMobile } = useViewport()

  const [mode,     setMode]     = useState<'sign_in' | 'sign_up'>(initialMode)
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const [notice,   setNotice]   = useState<string | null>(null)

  const reset = () => { setError(null); setNotice(null) }

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) return
    setLoading(true); reset()
    try {
      if (mode === 'sign_in') {
        await signInWithPassword(email.trim(), password)
        onClose()
      } else {
        const { needsEmailConfirmation } = await signUpWithPassword(email.trim(), password)
        if (needsEmailConfirmation) {
          setNotice('Check your email to confirm your account, then sign in.')
          setMode('sign_in')
        } else {
          onClose()
        }
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 12px', borderRadius: '8px', boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(144,224,239,0.18)',
    color: 'rgba(255,255,255,0.85)', fontSize: '0.70rem', outline: 'none',
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.70)', backdropFilter: 'blur(8px)',
      }}
      onClick={e => { if (e.target === e.currentTarget) { reset(); onClose() } }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{
          background: 'rgba(4,22,38,0.97)',
          border: '1px solid rgba(144,224,239,0.18)',
          borderRadius: '20px',
          padding: isMobile ? '22px 18px' : '36px 32px',
          width: isMobile ? 'calc(100vw - 24px)' : '360px',
          maxWidth: '360px',
          boxShadow: '0 32px 96px rgba(0,0,0,0.75)',
        }}
      >
        <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '6px' }}>
          Earth Twin
        </div>
        <h2 style={{ color: '#fff', fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 8px' }}>
          {mode === 'sign_in' ? 'Welcome back' : 'Create account'}
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.38)', fontSize: '0.65rem', lineHeight: 1.65, margin: '0 0 24px' }}>
          {mode === 'sign_in'
            ? 'Sign in to access your saved simulations and projects.'
            : 'Create an account to save simulations and generate reports.'}
        </p>

        <div style={{ marginBottom: '14px' }}>
          <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '6px' }}>Email</div>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder="you@example.com"
            style={inputStyle}
            autoFocus
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <div style={{ color: 'rgba(144,224,239,0.50)', fontSize: '0.58rem', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '6px' }}>Password</div>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder="Minimum 6 characters"
            style={inputStyle}
          />
        </div>

        {!isSupabaseConfigured && (
          <div style={{ color: '#fbbf24', fontSize: '0.62rem', lineHeight: 1.6, marginBottom: '12px' }}>
            Supabase is not configured. Add the environment variables to enable auth.
          </div>
        )}

        {notice && <div style={{ color: '#34d399', fontSize: '0.62rem', marginBottom: '12px', lineHeight: 1.5 }}>{notice}</div>}
        {error  && <div style={{ color: '#f87171', fontSize: '0.62rem', marginBottom: '12px' }}>{error}</div>}

        <button
          onClick={() => { setMode(mode === 'sign_in' ? 'sign_up' : 'sign_in'); reset() }}
          style={{ background: 'transparent', border: 'none', padding: 0, color: 'rgba(144,224,239,0.65)', fontSize: '0.62rem', cursor: 'pointer', marginBottom: '16px' }}
        >
          {mode === 'sign_in' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => { reset(); onClose() }}
            style={{ flex: 1, padding: '11px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.50)', fontSize: '0.65rem', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !email.trim() || !password.trim() || !isSupabaseConfigured}
            style={{
              flex: 2, padding: '11px', borderRadius: '10px', fontSize: '0.65rem', fontWeight: 700,
              background: 'linear-gradient(135deg, rgba(52,211,153,0.22) 0%, rgba(52,211,153,0.10) 100%)',
              border: '1px solid rgba(52,211,153,0.40)', color: '#34d399',
              cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.6 : 1,
              transition: 'opacity 0.2s',
            }}
          >
            {loading ? 'Working…' : mode === 'sign_in' ? 'Sign In' : 'Create Account'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
