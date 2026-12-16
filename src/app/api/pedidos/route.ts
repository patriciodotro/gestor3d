import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'

// Pedidos de canales fuera de Mercado Libre (mayoristas, Instagram, WhatsApp...).
const CAMPOS = ['cliente', 'canal', 'detalle', 'total', 'sena', 'fecha_entrega', 'estado', 'notas'] as const

function limpiar(b: any) {
  const out: Record<string, any> = {}
  for (const k of CAMPOS) if (k in b) out[k] = b[k] === '' ? null : b[k]
  return out
}

export async function GET() {
  try {
    const { data, error } = await adminDb().from('pedidos').select('*').order('fecha_entrega', { ascending: true, nullsFirst: false })
    if (error) throw new Error(error.message)
    return NextResponse.json({ pedidos: data || [] })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    if (!b.cliente || typeof b.cliente !== 'string') return NextResponse.json({ error: 'Falta el cliente' }, { status: 400 })
    const { data, error } = await adminDb().from('pedidos').insert(limpiar(b)).select().single()
    if (error) throw new Error(error.message)
    return NextResponse.json({ pedido: data })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function PATCH(req: Request) {
  try {
    const b = await req.json()
    if (!b.id) return NextResponse.json({ error: 'Falta el id' }, { status: 400 })
    const { error } = await adminDb().from('pedidos').update(limpiar(b)).eq('id', b.id)
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Falta el id' }, { status: 400 })
    const { error } = await adminDb().from('pedidos').delete().eq('id', id)
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
