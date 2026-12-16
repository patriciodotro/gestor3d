import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

// Registro de mantenimientos por impresora. Las horas desde el ultimo se calculan con el historial de Bambu.
export async function GET() {
  try {
    const { data, error } = await adminDb().from('mantenimientos').select('*').order('fecha', { ascending: false })
    if (error) throw new Error(error.message)
    return NextResponse.json({ mantenimientos: data || [] })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}

export async function POST(req: Request) {
  try {
    const b = await req.json()
    if (!b.impresora_id) return NextResponse.json({ error: 'Falta la impresora' }, { status: 400 })
    const fecha = b.fecha ? new Date(b.fecha).toISOString() : new Date().toISOString()
    const { data, error } = await adminDb().from('mantenimientos').insert({ impresora_id: String(b.impresora_id), fecha, notas: b.notas || null }).select().single()
    if (error) throw new Error(error.message)
    return NextResponse.json({ mantenimiento: data })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Falta el id' }, { status: 400 })
    const { error } = await adminDb().from('mantenimientos').delete().eq('id', id)
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}
