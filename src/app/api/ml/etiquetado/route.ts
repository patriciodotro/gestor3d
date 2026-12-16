import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Marca o desmarca un envio como etiquetado en el checklist.
export async function POST(req: Request) {
  try {
    const { shipmentId, etiquetado } = await req.json()
    if (!Number.isFinite(Number(shipmentId))) return NextResponse.json({ error: 'Envio invalido' }, { status: 400 })
    const { error } = await adminDb().from('ml_etiquetado').upsert({
      shipment_id: Number(shipmentId), etiquetado: !!etiquetado, updated_at: new Date().toISOString(),
    })
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
