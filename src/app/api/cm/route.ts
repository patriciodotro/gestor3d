import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'

// Datos de la herramienta de Convenio Multilateral: config y un documento por periodo (pAAAA-MM).
export async function GET() {
  try {
    const { data, error } = await adminDb().from('cm_docs').select('id, data')
    if (error) throw new Error(error.message)
    return NextResponse.json({ docs: data || [] })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const { id, data } = await req.json()
    if (typeof id !== 'string' || !/^(config|p\d{4}-\d{2})$/.test(id) || typeof data !== 'object' || data === null) {
      return NextResponse.json({ error: 'Documento invalido' }, { status: 400 })
    }
    const { error } = await adminDb().from('cm_docs').upsert({ id, data, updated_at: new Date().toISOString() })
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
