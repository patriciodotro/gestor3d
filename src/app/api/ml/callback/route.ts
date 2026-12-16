import { NextResponse } from 'next/server'
import { canjearCodigo } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Mercado Libre vuelve aca con ?code=... despues de autorizar.
export async function GET(req: Request) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  if (!code) return NextResponse.redirect(new URL('/?ml=error', url.origin))
  try {
    await canjearCodigo(code)
    return NextResponse.redirect(new URL('/?ml=conectado', url.origin))
  } catch (e: any) {
    return NextResponse.redirect(new URL('/?ml=error&detalle=' + encodeURIComponent(e.message), url.origin))
  }
}
