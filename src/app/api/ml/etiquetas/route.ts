import { NextResponse } from 'next/server'
import { mlRaw, tokenValido } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Devuelve un solo PDF con las etiquetas pedidas, en el orden recibido.
// Uso: /api/ml/etiquetas?ids=123,456
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').filter(x => /^\d+$/.test(x)).slice(0, 50)
  if (!ids.length) return NextResponse.json({ error: 'No hay envios para imprimir' }, { status: 400 })
  try {
    const tok = await tokenValido()
    if (!tok) return NextResponse.json({ error: 'Mercado Libre no esta conectado' }, { status: 401 })
    const res = await mlRaw(`/shipment_labels?shipment_ids=${ids.join(',')}&response_type=pdf`, tok.access_token)
    if (!res.ok) {
      const txt = await res.text()
      return NextResponse.json({ error: 'Mercado Libre no devolvio las etiquetas', detalle: txt.slice(0, 300) }, { status: res.status })
    }
    return new NextResponse(await res.arrayBuffer(), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="etiquetas.pdf"' },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
