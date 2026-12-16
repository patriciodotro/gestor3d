import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { canjearCodigo } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Mercado Libre vuelve aca con ?code=... despues de autorizar.
export async function GET(req: Request) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  if (!code) return NextResponse.redirect(new URL('/?ml=error', url.origin))
  const c = cookies()
  const estado = c.get('ml_state')?.value
  if (estado && url.searchParams.get('state') !== estado) return NextResponse.redirect(new URL('/?ml=error&detalle=estado', url.origin))
  try {
    await canjearCodigo(code, c.get('ml_pkce')?.value)
    return NextResponse.redirect(new URL('/?ml=conectado', url.origin))
  } catch (e: any) {
    return NextResponse.redirect(new URL('/?ml=error&detalle=' + encodeURIComponent(e.message), url.origin))
  }
}
