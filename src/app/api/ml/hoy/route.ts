import { NextResponse } from 'next/server'
import { adminDb, mlGet, tipoEnvio, tokenValido } from '@/lib/ml'

export const dynamic = 'force-dynamic'

export type Envio = {
  shipmentId: number
  corto: string        // ultimos 5 digitos, los que van en negrita en la etiqueta
  prefijo: string      // resto del numero
  tipo: string         // Flex | Despacho | Colecta | Full | Otro
  estado: string
  subestado: string | null
  limite: string | null
  comprador: string
  apodo: string
  ventas: string[]
  items: { titulo: string; variante: string; cantidad: number }[]
  etiquetado: boolean
}

// Junta todo lo que la pantalla Hoy necesita de Mercado Libre.
export async function GET() {
  try {
    const tok = await tokenValido()
    if (!tok) return NextResponse.json({ conectado: false })
    const t = tok.access_token
    const uid = tok.user_id

    const desde = new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString()
    const [ordenes, usuario, preguntas] = await Promise.all([
      mlGet(`/orders/search?seller=${uid}&sort=date_desc&limit=50&order.date_created.from=${encodeURIComponent(desde)}`, t),
      mlGet(`/users/${uid}`, t),
      mlGet(`/questions/search?seller_id=${uid}&status=UNANSWERED&api_version=4&limit=1`, t).catch(() => ({ total: null })),
    ])

    // Agrupar ordenes por envio (un paquete puede tener varias ventas).
    const porEnvio = new Map<number, any[]>()
    for (const o of ordenes.results || []) {
      if (o.status === 'cancelled') continue
      const sid = o.shipping?.id
      if (!sid) continue
      porEnvio.set(sid, [...(porEnvio.get(sid) || []), o])
    }

    const ids = Array.from(porEnvio.keys())
    const envios = (await Promise.all(ids.map(id => mlGet(`/shipments/${id}`, t).catch(() => null)))).filter(Boolean)

    const { data: marcas } = await adminDb().from('ml_etiquetado').select('shipment_id, etiquetado').in('shipment_id', ids.length ? ids : [0])
    const etiq = new Map((marcas || []).map((m: any) => [Number(m.shipment_id), m.etiquetado]))

    const pendientes: Envio[] = []
    let enFull = 0
    for (const s of envios as any[]) {
      const tipo = tipoEnvio(s.logistic_type || s.logistic?.type)
      const ords = porEnvio.get(s.id) || []
      if (tipo === 'Full') { if (s.status === 'ready_to_ship' || s.status === 'pending') enFull++; continue }
      if (s.status !== 'ready_to_ship' && s.status !== 'pending') continue
      const num = String(s.id)
      const items = ords.flatMap((o: any) => (o.order_items || []).map((it: any) => ({
        titulo: it.item?.title || 'Producto',
        variante: (it.item?.variation_attributes || []).map((v: any) => v.value_name).filter(Boolean).join(' / '),
        cantidad: it.quantity || 1,
      })))
      const b = ords[0]?.buyer || {}
      pendientes.push({
        shipmentId: s.id,
        corto: num.slice(-5),
        prefijo: num.slice(0, -5),
        tipo,
        estado: s.status,
        subestado: s.substatus || null,
        limite: s.shipping_option?.estimated_handling_limit?.date || s.lead_time?.estimated_handling_limit?.date || null,
        comprador: s.receiver_address?.receiver_name || [b.first_name, b.last_name].filter(Boolean).join(' ') || b.nickname || '',
        apodo: b.nickname || '',
        ventas: ords.map((o: any) => String(o.pack_id || o.id)),
        items,
        etiquetado: etiq.get(s.id) || false,
      })
    }
    pendientes.sort((a, b) => (a.limite || '').localeCompare(b.limite || ''))

    const rep = usuario.seller_reputation || {}
    return NextResponse.json({
      conectado: true,
      apodo: usuario.nickname,
      envios: pendientes,
      enFull,
      cuenta: {
        nivel: rep.level_id || null,
        medalla: rep.power_seller_status || null,
        reclamos: rep.metrics?.claims?.rate ?? null,
        cancelaciones: rep.metrics?.cancellations?.rate ?? null,
        demoras: rep.metrics?.delayed_handling_time?.rate ?? null,
        preguntas: preguntas.total ?? null,
      },
      actualizado: new Date().toISOString(),
    })
  } catch (e: any) {
    return NextResponse.json({ conectado: true, error: e.message }, { status: 500 })
  }
}
