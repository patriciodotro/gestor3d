import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

// Muestras de filamento: cuales ya estan impresas y cuales se agregaron a mano a la lista.
const CAMPOS = ['marca', 'material', 'acabado', 'color', 'hecha', 'notas'] as const

export async function GET() {
  try {
    const { data, error } = await adminDb().from('muestras').select('*').order('created_at')
    if (error) throw new Error(error.message)
    return NextResponse.json({ muestras: data || [] })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}

// Crea o actualiza por la combinacion marca + material + acabado + color.
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const fila: Record<string, any> = {}
    for (const k of CAMPOS) if (k in b) fila[k] = b[k]
    for (const k of ['marca', 'material', 'acabado', 'color']) fila[k] = String(fila[k] || '').trim()
    if (!fila.color) return NextResponse.json({ error: 'Falta el color' }, { status: 400 })
    if ('hecha' in b) fila.fecha_hecha = b.hecha ? new Date().toISOString() : null
    const { data, error } = await adminDb().from('muestras').upsert(fila, { onConflict: 'marca,material,acabado,color' }).select().single()
    if (error) throw new Error(error.message)
    return NextResponse.json({ muestra: data })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Falta el id' }, { status: 400 })
    const { error } = await adminDb().from('muestras').delete().eq('id', id)
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}
