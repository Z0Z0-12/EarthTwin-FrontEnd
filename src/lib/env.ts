const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const readEnv = (key: keyof ImportMetaEnv): string | undefined => {
  const value = import.meta.env[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export const getSupabaseUrl = () => readEnv('NEXT_PUBLIC_SUPABASE_URL')

export const getSupabasePublishableKey = () => readEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')

export const getApiBaseUrl = () => {
  const configured = readEnv('NEXT_PUBLIC_API_BASE_URL')
  const base = configured ? trimTrailingSlash(configured) : 'https://earth-twin-simulatin.onrender.com'
  return base.endsWith('/api/v1') ? base : `${base}/api/v1`
}
