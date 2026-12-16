import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/ml'

export const dynamic = 'force-dynamic'

// Que producto del gestor es cada publicacion de Mercado Libre (para costo y dias de stock).
export async function GET() {
  try {
    const { data, error } = await adminDb().from('ml_vinculos').select('*')
    if (error) throw new Error(error.message)
    return NextResponse.json({ vinculos: data || [] })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { item_id, producto_id, unidades } = await req.json()
    if (typeof item_id !== 'string' || !item_id) return NextResponse.json({ error: 'Falta la publicacion' }, { status: 400 })
    const db = adminDb()
    if (!producto_id) await db.from('ml_vinculos').delete().eq('item_id', item_id)
    else {
      const { error } = await db.from('ml_vinculos').upsert({ item_id, producto_id: String(producto_id), unidades: Number(unidades) || 1 })
      if (error) throw new Error(error.message)
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
