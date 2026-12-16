import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Mercado Libre avisa aca cada venta o cambio de envio.
// Por ahora solo confirma la recepcion; en la Fase 2 va a descontar stock.
export async function POST() {
  return NextResponse.json({ ok: true })
}
