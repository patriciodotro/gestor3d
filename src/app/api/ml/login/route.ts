import { NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { ML_AUTH, mlConfig } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Manda a la pantalla de autorizacion de Mercado Libre, con PKCE (el verificador queda en una cookie privada).
export async function GET() {
  try {
    const { clientId, redirectUri } = mlConfig()
    const verificador = randomBytes(48).toString('base64url')
    const desafio = createHash('sha256').update(verificador).digest('base64url')
    const estado = randomBytes(16).toString('hex')
    const url = `${ML_AUTH}?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&code_challenge=${desafio}&code_challenge_method=S256&state=${estado}`
    const res = NextResponse.redirect(url)
    const opts = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/api/ml', maxAge: 600 }
    res.cookies.set('ml_pkce', verificador, opts)
    res.cookies.set('ml_state', estado, opts)
    return res
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
