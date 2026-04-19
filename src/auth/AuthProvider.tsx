import { createContext, useContext, useEffect, useState } from 'react'
import type { PropsWithChildren } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

type SignUpResult = {
  needsEmailConfirmation: boolean
}

type AuthContextValue = {
  accessToken: string | null
  isAuthReady: boolean
  session: Session | null
  user: User | null
  signInWithPassword: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  signUpWithPassword: (email: string, password: string) => Promise<SignUpResult>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAuthReady, setIsAuthReady] = useState(!supabase)

  useEffect(() => {
    if (!supabase) {
      setIsAuthReady(true)
      return
    }

    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setIsAuthReady(true)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setIsAuthReady(true)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const value: AuthContextValue = {
    accessToken: session?.access_token ?? null,
    isAuthReady,
    session,
    user: session?.user ?? null,
    async signInWithPassword(email, password) {
      if (!supabase) throw new Error('Supabase auth is not configured for this frontend.')
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signOut() {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
    async signUpWithPassword(email, password) {
      if (!supabase) throw new Error('Supabase auth is not configured for this frontend.')
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) throw error
      return { needsEmailConfirmation: !data.session }
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
