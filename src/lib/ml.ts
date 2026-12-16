// Cliente de Mercado Libre. Solo se usa del lado del servidor (rutas /api).
import { createClient } from '@supabase/supabase-js'

const ML_API = 'https://api.mercadolibre.com'
export const ML_AUTH = 'https://auth.mercadolibre.com.ar/authorization'

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY en Vercel')
  return createClient(url, key, { auth: { persistSession: false } })
}

export function mlConfig() {
  const clientId = process.env.ML_CLIENT_ID
  const clientSecret = process.env.ML_CLIENT_SECRET
  const redirectUri = process.env.ML_REDIRECT_URI
  if (!clientId || !clientSecret || !redirectUri) throw new Error('Faltan ML_CLIENT_ID, ML_CLIENT_SECRET o ML_REDIRECT_URI en Vercel')
  return { clientId, clientSecret, redirectUri }
}

type TokenRow = { user_id: number; access_token: string; refresh_token: string; expires_at: string }

async function guardarToken(t: { user_id: number; access_token: string; refresh_token: string; expires_in: number }) {
  const row = {
    id: 1,
    user_id: t.user_id,
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: new Date(Date.now() + (t.expires_in - 300) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }
  const { error } = await adminDb().from('ml_tokens').upsert(row)
  if (error) throw new Error('No se pudo guardar el token: ' + error.message)
  return row
}

async function pedirToken(params: Record<string, string>) {
  const res = await fetch(`${ML_API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(params),
    cache: 'no-store',
  })
  const data = await res.json()
  if (!res.ok) throw new Error('Mercado Libre rechazo el token: ' + (data.message || res.status))
  return data
}

export async function canjearCodigo(code: string, verificador?: string) {
  const { clientId, clientSecret, redirectUri } = mlConfig()
  const params: Record<string, string> = { grant_type: 'authorization_code', client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri }
  if (verificador) params.code_verifier = verificador
  const data = await pedirToken(params)
  return guardarToken(data)
}

// Devuelve un token valido, renovandolo si vencio. null si nunca se conecto.
export async function tokenValido(): Promise<TokenRow | null> {
  const { data } = await adminDb().from('ml_tokens').select('*').eq('id', 1).maybeSingle()
  if (!data) return null
  if (new Date(data.expires_at).getTime() > Date.now()) return data as TokenRow
  const { clientId, clientSecret } = mlConfig()
  const nuevo = await pedirToken({ grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: data.refresh_token })
  return guardarToken(nuevo)
}

export async function mlGet(path: string, token: string) {
  const res = await fetch(`${ML_API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
  if (!res.ok) throw new Error(`Mercado Libre ${res.status} en ${path.split('?')[0]}`)
  return res.json()
}

export async function mlRaw(path: string, token: string) {
  return fetch(`${ML_API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
}

// Tipo de envio a partir del logistic_type de Mercado Libre.
export function tipoEnvio(logistic: string | undefined) {
  switch (logistic) {
    case 'self_service': return 'Flex'
    case 'fulfillment': return 'Full'
    case 'cross_docking': return 'Colecta'
    case 'drop_off':
    case 'xd_drop_off': return 'Despacho'
    default: return 'Otro'
  }
}
