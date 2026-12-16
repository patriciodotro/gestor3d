import { NextResponse } from 'next/server'
import { ML_AUTH, mlConfig } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Manda a la pantalla de autorizacion de Mercado Libre.
export async function GET() {
  try {
    const { clientId, redirectUri } = mlConfig()
    const url = `${ML_AUTH}?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}`
    return NextResponse.redirect(url)
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
