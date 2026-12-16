// Ventas de un mes desde Mercado Libre, normalizadas y guardadas en Supabase (tabla ml_mes).
// Los meses cerrados quedan guardados; el mes en curso se vuelve a pedir si tiene mas de 15 minutos.
import { adminDb, mlGet, tipoEnvio, tokenValido } from './ml'

export type Venta = {
  id: string
  fecha: string
  estado: string               // paid | cancelled | ...
  total: number                // lo que pago el comprador por los productos
  cargoML: number              // sale_fee * cantidad (comision + cuotas + cargo fijo)
  items: { itemId: string; titulo: string; cantidad: number; precio: number; cargo: number }[]
  envioId: number | null
  envioTipo: string            // Flex | Despacho | Colecta | Full | Otro
  envioEstado: string | null
  envioVendedor: number        // lo que pago el vendedor por el envio (fuera de Flex)
  ciudad: string
  provincia: string            // nombre de la provincia del comprador
  provinciaId: string          // AR-C, AR-B, ...
  cp: string
  impuestos: { nombre: string; monto: number }[]  // retenciones/percepciones informadas por Mercado Pago, si vienen
}

export type Mes = { mes: string; ventas: Venta[]; actualizado: string }

async function enTandas<T, R>(lista: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []
  for (let i = 0; i < lista.length; i += n) out.push(...(await Promise.all(lista.slice(i, i + n).map(fn))))
  return out
}

function rango(mes: string) {
  const [y, m] = mes.split('-').map(Number)
  const desde = new Date(Date.UTC(y, m - 1, 1, 3)) // 00:00 hora argentina
  const hasta = new Date(Date.UTC(y, m, 1, 3))
  return { desde: desde.toISOString(), hasta: hasta.toISOString() }
}

async function pedirMes(mes: string): Promise<Venta[]> {
  const tok = await tokenValido()
  if (!tok) throw new Error('NO_CONECTADO')
  const t = tok.access_token
  const { desde, hasta } = rango(mes)
  const base = `/orders/search?seller=${tok.user_id}&sort=date_asc&order.date_created.from=${encodeURIComponent(desde)}&order.date_created.to=${encodeURIComponent(hasta)}&limit=50`

  const primera = await mlGet(base + '&offset=0', t)
  let ordenes: any[] = primera.results || []
  const total = Math.min(primera.paging?.total || 0, 1000)
  const offsets: number[] = []
  for (let o = 50; o < total; o += 50) offsets.push(o)
  const resto = await enTandas(offsets, 4, o => mlGet(`${base}&offset=${o}`, t).then(r => r.results || []).catch(() => []))
  ordenes = ordenes.concat(...resto)

  const envioIds = Array.from(new Set(ordenes.map(o => o.shipping?.id).filter(Boolean))) as number[]
  const envios = new Map<number, any>()
  await enTandas(envioIds, 10, async id => { const s = await mlGet(`/shipments/${id}`, t).catch(() => null); if (s) envios.set(id, s) })

  // Mercado Pago: retenciones y percepciones por pago (si la API las informa).
  const pagos = new Map<number, any>()
  const pagoIds = ordenes.flatMap(o => (o.payments || []).filter((p: any) => p.status === 'approved').map((p: any) => p.id))
  await enTandas(pagoIds, 10, async id => {
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store' }).catch(() => null)
    if (r && r.ok) pagos.set(id, await r.json())
  })

  return ordenes.map((o: any): Venta => {
    const s = o.shipping?.id ? envios.get(o.shipping.id) : null
    const tipo = tipoEnvio(s?.logistic_type || s?.logistic?.type)
    const items = (o.order_items || []).map((it: any) => ({
      itemId: it.item?.id || '',
      titulo: it.item?.title || 'Producto',
      cantidad: it.quantity || 1,
      precio: it.unit_price || 0,
      cargo: (it.sale_fee || 0) * (it.quantity || 1),
    }))
    const op = s?.shipping_option || {}
    const envioVendedor = tipo === 'Flex' ? 0 : Math.max(0, (op.list_cost || 0) - (op.cost || 0))
    const impuestos: { nombre: string; monto: number }[] = []
    for (const p of o.payments || []) {
      const mp = pagos.get(p.id)
      for (const c of mp?.charges_details || []) {
        if (c.type === 'tax' && c.amounts?.original) impuestos.push({ nombre: String(c.name || ''), monto: Number(c.amounts.original) })
      }
    }
    const dir = s?.receiver_address || {}
    return {
      id: String(o.id),
      fecha: o.date_created,
      estado: o.status,
      total: o.total_amount || items.reduce((a: number, i: any) => a + i.precio * i.cantidad, 0),
      cargoML: items.reduce((a: number, i: any) => a + i.cargo, 0),
      items,
      envioId: o.shipping?.id || null,
      envioTipo: s ? tipo : 'Otro',
      envioEstado: s?.status || null,
      envioVendedor,
      ciudad: dir.city?.name || '',
      provincia: dir.state?.name || '',
      provinciaId: dir.state?.id || '',
      cp: dir.zip_code || '',
      impuestos,
    }
  })
}

export async function ventasDelMes(mes: string, forzar = false): Promise<Mes> {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new Error('Mes invalido')
  const db = adminDb()
  const { data } = await db.from('ml_mes').select('data, updated_at').eq('mes', mes).maybeSingle()
  const ahora = new Date()
  const actual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`
  const cerrado = mes < actual
  if (data && !forzar) {
    const edad = Date.now() - new Date(data.updated_at).getTime()
    // Mes cerrado: queda fijo una vez actualizado 5 dias despues de terminar (por cancelaciones tardias).
    const [y, m] = mes.split('-').map(Number)
    const finMasCinco = Date.UTC(y, m, 6)
    const fijo = cerrado && new Date(data.updated_at).getTime() > finMasCinco
    if (fijo || (cerrado && edad < 6 * 3600e3) || (!cerrado && edad < 15 * 60e3)) {
      return { mes, ventas: data.data as Venta[], actualizado: data.updated_at }
    }
  }
  const ventas = await pedirMes(mes)
  const updated_at = new Date().toISOString()
  await db.from('ml_mes').upsert({ mes, data: ventas, updated_at })
  return { mes, ventas, actualizado: updated_at }
}

// Codigos de jurisdiccion de Convenio Multilateral a partir de la provincia de Mercado Libre.
const JUR: Record<string, string> = {
  'AR-C': '901', 'AR-B': '902', 'AR-K': '903', 'AR-X': '904', 'AR-W': '905', 'AR-H': '906', 'AR-U': '907', 'AR-E': '908',
  'AR-P': '909', 'AR-Y': '910', 'AR-L': '911', 'AR-F': '912', 'AR-M': '913', 'AR-N': '914', 'AR-Q': '915', 'AR-R': '916',
  'AR-A': '917', 'AR-J': '918', 'AR-D': '919', 'AR-Z': '920', 'AR-S': '921', 'AR-G': '922', 'AR-V': '923', 'AR-T': '924',
}
const POR_NOMBRE: [RegExp, string][] = [
  [/capital|ciudad aut|caba/i, '901'], [/buenos aires/i, '902'], [/catamarca/i, '903'], [/c[oó]rdoba/i, '904'], [/corrientes/i, '905'],
  [/chaco/i, '906'], [/chubut/i, '907'], [/entre r/i, '908'], [/formosa/i, '909'], [/jujuy/i, '910'], [/la pampa/i, '911'],
  [/la rioja/i, '912'], [/mendoza/i, '913'], [/misiones/i, '914'], [/neuqu/i, '915'], [/r[ií]o negro/i, '916'], [/salta/i, '917'],
  [/san juan/i, '918'], [/san luis/i, '919'], [/santa cruz/i, '920'], [/santa fe/i, '921'], [/santiago/i, '922'], [/tierra del fuego/i, '923'], [/tucum/i, '924'],
]
export function jurisdiccion(v: Venta) {
  if (JUR[v.provinciaId]) return JUR[v.provinciaId]
  const m = POR_NOMBRE.find(([re]) => re.test(v.provincia))
  return m ? m[1] : null
}
export function jurDeImpuesto(nombre: string) {
  if (/caba|ciudad|capital|agip/i.test(nombre)) return '901'
  if (/arba|buenos|bs_?as|pba/i.test(nombre)) return '902'
  const m = POR_NOMBRE.find(([re]) => re.test(nombre.replace(/_/g, ' ')))
  return m ? m[1] : null
}
