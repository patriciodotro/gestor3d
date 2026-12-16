import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'

// Configuraciones del gestor (monotributo, costos de ML, zonas Flex, vinculos de publicaciones).
const PERMITIDOS = /^(monotributo|ml_costos|flex|ml_vinculos)$/

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!PERMITIDOS.test(id)) return NextResponse.json({ error: 'Configuracion invalida' }, { status: 400 })
  try {
    const { data, error } = await adminDb().from('app_config').select('data').eq('id', id).maybeSingle()
    if (error) throw new Error(error.message)
    return NextResponse.json({ data: data?.data ?? null })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const { id, data } = await req.json()
    if (typeof id !== 'string' || !PERMITIDOS.test(id) || typeof data !== 'object' || data === null) {
      return NextResponse.json({ error: 'Configuracion invalida' }, { status: 400 })
    }
    const { error } = await adminDb().from('app_config').upsert({ id, data, updated_at: new Date().toISOString() })
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
