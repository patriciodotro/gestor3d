import { NextResponse } from 'next/server'
import { ventasDelMes } from '@/lib/mlVentas'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// GET /api/ml/ventas?meses=2026-11,2026-12[&forzar=1]
export async function GET(req: Request) {
  const u = new URL(req.url)
  const meses = (u.searchParams.get('meses') || '').split(',').filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 6)
  if (!meses.length) return NextResponse.json({ error: 'Faltan meses' }, { status: 400 })
  try {
    const out = []
    for (const m of meses) out.push(await ventasDelMes(m, u.searchParams.get('forzar') === '1'))
    return NextResponse.json({ conectado: true, meses: out })
  } catch (e: any) {
    if (e.message === 'NO_CONECTADO') return NextResponse.json({ conectado: false })
    return NextResponse.json({ conectado: true, error: e.message }, { status: 500 })
  }
}
