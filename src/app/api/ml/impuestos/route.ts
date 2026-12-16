import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/ml'
import { jurDeImpuesto, jurisdiccion, ventasDelMes } from '@/lib/mlVentas'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const SEDE = '902'
const MARCA = 'Automático ML'

// POST /api/ml/impuestos { mes } — carga en la herramienta de Impuestos (cm_docs, periodo pAAAA-MM):
// ventas por provincia del comprador, comisiones y envios de ML como gastos, y percepciones si Mercado Pago las informa.
// Solo reemplaza lo que el propio gestor cargo antes (marcado "Automático ML"); lo cargado a mano queda.
export async function POST(req: Request) {
  try {
    const { mes } = await req.json()
    if (!/^\d{4}-\d{2}$/.test(mes || '')) return NextResponse.json({ error: 'Mes invalido' }, { status: 400 })
    const { ventas } = await ventasDelMes(mes, true)
    const validas = ventas.filter(v => v.estado !== 'cancelled')

    const porJur: Record<string, number> = {}
    const percep: Record<string, number> = {}
    let sinProvincia = 0, comisiones = 0, envios = 0
    for (const v of validas) {
      const j = jurisdiccion(v)
      if (j) porJur[j] = (porJur[j] || 0) + v.total; else sinProvincia += v.total
      comisiones += v.cargoML
      envios += v.envioVendedor
      for (const imp of v.impuestos) { const jj = jurDeImpuesto(imp.nombre); if (jj && /iibb|ingresos|brutos|perc|sirtac|arba|agip/i.test(imp.nombre)) percep[jj] = (percep[jj] || 0) + imp.monto }
    }
    // Lo que no trae provincia se asigna a la sede.
    if (sinProvincia) porJur[SEDE] = (porJur[SEDE] || 0) + sinProvincia
    const redondear = (n: number) => Math.round(n * 100) / 100

    const db = adminDb()
    const id = 'p' + mes
    const { data: doc } = await db.from('cm_docs').select('data').eq('id', id).maybeSingle()
    const p: any = doc?.data || { ventas: {}, gastos: [], arca: '', done: false, doneDate: '' }
    if (p.done) return NextResponse.json({ error: 'Ese mes ya está marcado como presentado; no se modifica.' }, { status: 409 })

    const auto: string[] = p.auto_ml || []
    p.ventas = p.ventas || {}
    // Ventas: se pisan solo las provincias que el gestor cargo antes o que estaban vacias.
    for (const [j, v] of Object.entries(porJur)) if (!p.ventas[j] || auto.includes('v' + j)) p.ventas[j] = String(redondear(v))
    p.gastos = (p.gastos || []).filter((g: any) => g.desc !== MARCA)
    if (comisiones) p.gastos.push({ desc: MARCA, tipo: 'comisiones', jur: SEDE, monto: redondear(comisiones) })
    if (envios) p.gastos.push({ desc: MARCA, tipo: 'envios', jur: SEDE, monto: redondear(envios) })
    p.ded = p.ded || {}
    for (const [j, v] of Object.entries(percep)) {
      p.ded[j] = p.ded[j] || {}
      if (!p.ded[j].percep || auto.includes('d' + j)) p.ded[j].percep = String(redondear(v))
    }
    p.auto_ml = [...Object.keys(porJur).map(j => 'v' + j), ...Object.keys(percep).map(j => 'd' + j)]
    p.auto_ml_fecha = new Date().toISOString()

    const { error } = await db.from('cm_docs').upsert({ id, data: p, updated_at: new Date().toISOString() })
    if (error) throw new Error(error.message)
    return NextResponse.json({ ok: true, ventas: porJur, comisiones: redondear(comisiones), envios: redondear(envios), percepciones: percep, cantidad: validas.length })
  } catch (e: any) {
    if (e.message === 'NO_CONECTADO') return NextResponse.json({ error: 'Mercado Libre no está conectado' }, { status: 400 })
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
