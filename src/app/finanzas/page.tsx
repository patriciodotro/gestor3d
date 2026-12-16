'use client'
import { useEffect, useMemo, useState } from 'react'
import { traerProductos, stockCasa, type ProductoLite } from '@/lib/productosLite'
import { COSTOS_ML_DEFAULT, type CostosML } from '@/lib/mlCostos'
import { FLEX_DEFAULT, zonaDe, type ConfigFlex } from '@/lib/flex'
import { useVentas, ultimosMeses, nombreMes, SinConexion, type Venta } from '../mlDatos'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, input, $$, num, leerConfig } from '../ui'

type Vinculo = { item_id: string; producto_id: string; unidades: number }

// Numeros de un mes a partir de las ventas.
function calcular(ventas: Venta[], vinc: Map<string, Vinculo>, prods: Map<string, ProductoLite>, costos: CostosML, flex: ConfigFlex) {
  const validas = ventas.filter(v => v.estado !== 'cancelled')
  let bruto = 0, cargos = 0, envios = 0, costo = 0, sinCosto = 0, unidades = 0
  const flexVistos = new Set<number>()
  let flexBonif = 0, flexCadete = 0
  const porItem = new Map<string, { itemId: string; titulo: string; unidades: number; bruto: number; cargos: number; costo: number | null }>()
  for (const v of validas) {
    bruto += v.total; cargos += v.cargoML; envios += v.envioVendedor
    if (v.envioTipo === 'Flex' && v.envioId && !flexVistos.has(v.envioId)) {
      flexVistos.add(v.envioId)
      const z = zonaDe(flex, v.ciudad, v.provinciaId)
      if (z) { flexBonif += z.bonif; flexCadete += z.cadete }
    }
    for (const it of v.items) {
      unidades += it.cantidad
      const vi = vinc.get(it.itemId)
      const p = vi ? prods.get(vi.producto_id) : null
      const c = p?.costo_total != null ? p.costo_total * (vi!.unidades || 1) * it.cantidad : null
      if (c == null) sinCosto += it.precio * it.cantidad; else costo += c
      const fila = porItem.get(it.itemId) || { itemId: it.itemId, titulo: it.titulo, unidades: 0, bruto: 0, cargos: 0, costo: 0 as number | null }
      fila.unidades += it.cantidad; fila.bruto += it.precio * it.cantidad; fila.cargos += it.cargo
      fila.costo = c == null || fila.costo == null ? null : fila.costo + c
      porItem.set(it.itemId, fila)
    }
  }
  const iibb = (bruto * costos.iibb) / 100
  const flexNeto = flexBonif - flexCadete
  const neto = bruto - cargos - envios + flexNeto - iibb - costo
  return { validas, canceladas: ventas.length - validas.length, bruto, cargos, envios, flexBonif, flexCadete, flexNeto, iibb, costo, sinCosto, neto, unidades, porItem: Array.from(porItem.values()) }
}

export default function Finanzas() {
  const meses6 = useMemo(() => ultimosMeses(6), [])
  const [mes, setMes] = useState(meses6[5])
  const principal = useVentas([mes])
  const historia = useVentas(meses6)
  const [prods, setProds] = useState<ProductoLite[]>([])
  const [vinculos, setVinculos] = useState<Vinculo[]>([])
  const [costos, setCostos] = useState<CostosML>(COSTOS_ML_DEFAULT)
  const [flex, setFlex] = useState<ConfigFlex>(FLEX_DEFAULT)
  const [impMsg, setImpMsg] = useState('')
  const [soloSinVincular, setSoloSinVincular] = useState(false)

  useEffect(() => {
    traerProductos().then(setProds)
    fetch('/api/ml/vinculos', { cache: 'no-store' }).then(r => r.json()).then(j => setVinculos(j.vinculos || [])).catch(() => {})
    leerConfig('ml_costos', COSTOS_ML_DEFAULT).then(setCostos)
    leerConfig('flex', FLEX_DEFAULT).then(setFlex)
  }, [])

  const vinc = useMemo(() => new Map(vinculos.map(v => [v.item_id, v])), [vinculos])
  const prodMap = useMemo(() => new Map(prods.map(p => [p.id, p])), [prods])
  const r = useMemo(() => calcular(principal.porMes[mes] || [], vinc, prodMap, costos, flex), [principal.porMes, mes, vinc, prodMap, costos, flex])
  const evol = useMemo(() => meses6.map(m => ({ m, ...calcular(historia.porMes[m] || [], vinc, prodMap, costos, flex) })), [historia.porMes, meses6, vinc, prodMap, costos, flex])
  const maxEvol = Math.max(1, ...evol.map(e => e.bruto))

  // Ritmo de venta de los ultimos 30 dias por producto vinculado -> dias de stock.
  const ritmo = useMemo(() => {
    const desde = Date.now() - 30 * 864e5
    const m = new Map<string, number>()
    for (const k of Object.keys(historia.porMes)) for (const v of historia.porMes[k]) {
      if (v.estado === 'cancelled' || new Date(v.fecha).getTime() < desde) continue
      for (const it of v.items) { const vi = vinc.get(it.itemId); if (vi) m.set(vi.producto_id, (m.get(vi.producto_id) || 0) + it.cantidad * (vi.unidades || 1)) }
    }
    return m
  }, [historia.porMes, vinc])

  async function vincular(itemId: string, productoId: string) {
    setVinculos(prev => [...prev.filter(v => v.item_id !== itemId), ...(productoId ? [{ item_id: itemId, producto_id: productoId, unidades: 1 }] : [])])
    await fetch('/api/ml/vinculos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item_id: itemId, producto_id: productoId }) })
  }

  async function cargarImpuestos() {
    setImpMsg('Cargando…')
    const res = await fetch('/api/ml/impuestos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mes }) })
    const j = await res.json()
    setImpMsg(j.error ? j.error : `Listo: ${j.cantidad} ventas repartidas en ${Object.keys(j.ventas).length} provincias, comisiones y envíos cargados como gastos${Object.keys(j.percepciones || {}).length ? ' y percepciones' : ''}.`)
  }

  const conectado = principal.conectado
  const filasItems = r.porItem.filter(f => !soloSinVincular || !vinc.has(f.itemId)).sort((a, b) => b.bruto - a.bruto)
  const sinVincular = r.porItem.filter(f => !vinc.has(f.itemId)).length
  const pct = (n: number) => (r.bruto ? `${num((n / r.bruto) * 100, 1)}%` : '—')

  return (
    <Pagina titulo="Finanzas" subtitulo="Cuánto vendiste en Mercado Libre, cuánto se quedó ML, cuánto costó producir y cuánto te quedó a vos."
      acciones={<>
        <select value={mes} onChange={e => setMes(e.target.value)} style={{ ...input, width: 190 }}>{[...meses6].reverse().map(m => <option key={m} value={m}>{nombreMes(m)}</option>)}</select>
        <button style={btn()} onClick={() => { principal.recargar(); historia.recargar() }}>Actualizar</button>
      </>}>
      {!conectado ? <SinConexion /> : principal.error ? <Vacio>No se pudieron traer las ventas: {principal.error}</Vacio> : principal.cargando ? <Vacio>Trayendo ventas de {nombreMes(mes)}…</Vacio> : <>
        <Kpis>
          <Kpi titulo="Ventas brutas" valor={$$(r.bruto)} detalle={`${r.validas.length} ventas · ${r.unidades} unidades`} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
          <Kpi titulo="Se lleva Mercado Libre" valor={$$(r.cargos + r.envios)} detalle={`${pct(r.cargos + r.envios)} · comisiones, cuotas y envíos`} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
          <Kpi titulo="Costo de producción" valor={$$(r.costo)} detalle={r.sinCosto ? `Faltan vincular ventas por ${$$(r.sinCosto)}` : 'Todo vinculado'} />
          <Kpi titulo="Te quedó" valor={$$(r.neto)} detalle={r.sinCosto ? 'Estimado: faltan costos sin vincular' : `${pct(r.neto)} de lo vendido`} color={r.neto < 0 ? 'var(--color-accent-red)' : 'var(--color-accent-green)'} fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        </Kpis>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, alignItems: 'start' }}>
          <Seccion titulo="De la venta a tu bolsillo">
            {[
              ['Ventas brutas', r.bruto, ''],
              ['Comisión, cuotas y cargo fijo de ML', -r.cargos, pct(r.cargos)],
              ['Envíos que pagaste (no Flex)', -r.envios, pct(r.envios)],
              ['Flex: bonificación menos cadete', r.flexNeto, `${$$(r.flexBonif)} − ${$$(r.flexCadete)}`],
              [`Ingresos Brutos estimado (${costos.iibb}%)`, -r.iibb, ''],
              ['Costo de producción', -r.costo, pct(r.costo)],
            ].map(([t, v, d]) => (
              <div key={t as string} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
                <span>{t}<span style={{ color: 'var(--color-muted)', fontSize: 12 }}>{d ? ` · ${d}` : ''}</span></span>
                <b style={{ color: (v as number) < 0 ? 'var(--color-accent-red)' : undefined }}>{$$(v as number)}</b>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0 0', fontSize: 17, fontWeight: 700 }}><span>Te quedó</span><span>{$$(r.neto)}</span></div>
            {r.canceladas > 0 && <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '10px 0 0' }}>{r.canceladas} ventas canceladas no se cuentan.</p>}
          </Seccion>

          <Seccion titulo="Últimos 6 meses">
            {historia.cargando ? <span style={{ color: 'var(--color-muted)' }}>Cargando historia…</span> : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, alignItems: 'end', height: 180 }}>
                  {evol.map(e => (
                    <div key={e.m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }} title={`${nombreMes(e.m)}: vendido ${$$(e.bruto)}, te quedó ${$$(e.neto)}`}>
                      <span style={{ fontSize: 11, fontWeight: 600 }}>{e.bruto ? `${num(e.bruto / 1000)}k` : ''}</span>
                      <div style={{ width: '100%', maxWidth: 44, position: 'relative', height: `${(e.bruto / maxEvol) * 130}px`, background: '#FDE68A', borderRadius: '6px 6px 2px 2px' }}>
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${Math.max(0, e.neto / (e.bruto || 1)) * 100}%`, background: '#16A34A', borderRadius: '0 0 2px 2px' }} />
                      </div>
                      <span style={{ fontSize: 11, color: e.m === mes ? 'var(--color-text)' : 'var(--color-muted)', fontWeight: e.m === mes ? 700 : 400 }}>{new Date(e.m + '-15').toLocaleDateString('es-AR', { month: 'short' })}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--color-muted)', marginTop: 10 }}>
                  <span><span style={{ display: 'inline-block', width: 10, height: 10, background: '#FDE68A', borderRadius: 2, marginRight: 4 }} />Vendido</span>
                  <span><span style={{ display: 'inline-block', width: 10, height: 10, background: '#16A34A', borderRadius: 2, marginRight: 4 }} />Te quedó</span>
                </div>
              </>
            )}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13 }}>Pasar las ventas por provincia, comisiones y envíos de {nombreMes(mes)} a <b>Impuestos</b>:</div>
              <button style={{ ...btn('accent'), alignSelf: 'flex-start' }} onClick={cargarImpuestos}>Cargar en Impuestos</button>
              {impMsg && <span style={{ fontSize: 12, color: 'var(--color-text-2)' }}>{impMsg}</span>}
            </div>
          </Seccion>
        </div>

        <Seccion titulo="Ranking de publicaciones" pad={false} extra={
          <label style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
            {sinVincular > 0 && <Pill tono="amarillo">{sinVincular} sin vincular</Pill>}
            <input type="checkbox" checked={soloSinVincular} onChange={e => setSoloSinVincular(e.target.checked)} /> Solo sin vincular
          </label>}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 940 }}>
              <thead><tr style={{ background: 'var(--color-surface-2)', color: 'var(--color-muted)', fontSize: 12, textAlign: 'right' }}>
                <th style={{ padding: '10px 20px', textAlign: 'left' }}>Publicación</th><th style={{ padding: 10, textAlign: 'left' }}>Producto del gestor</th>
                <th style={{ padding: 10 }}>Unid.</th><th style={{ padding: 10 }}>Vendido</th><th style={{ padding: 10 }}>ML</th>
                <th style={{ padding: 10 }}>Costo</th><th style={{ padding: 10 }}>Ganancia</th><th style={{ padding: '10px 20px' }}>Días de stock</th></tr></thead>
              <tbody>
                {filasItems.length === 0 ? <tr><td colSpan={8} style={{ padding: 20, color: 'var(--color-muted)' }}>Sin ventas en {nombreMes(mes)}.</td></tr> : filasItems.map(f => {
                  const vi = vinc.get(f.itemId)
                  const p = vi ? prodMap.get(vi.producto_id) : undefined
                  const gan = f.costo == null ? null : f.bruto - f.cargos - f.costo - (f.bruto * costos.iibb) / 100
                  const porDia = p ? (ritmo.get(p.id) || 0) / 30 : 0
                  const dCasa = p && porDia ? stockCasa(p) / porDia : null
                  const dFull = p && porDia && p.stock_full ? p.stock_full / porDia : null
                  return (
                    <tr key={f.itemId} style={{ borderTop: '1px solid var(--color-border)', textAlign: 'right' }}>
                      <td style={{ padding: '10px 20px', textAlign: 'left', maxWidth: 280 }}><div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.titulo}</div><div style={{ fontSize: 11, color: 'var(--color-muted)' }}>{f.itemId}</div></td>
                      <td style={{ padding: 8, textAlign: 'left' }}>
                        <select value={vi?.producto_id || ''} onChange={e => vincular(f.itemId, e.target.value)} style={{ ...input, height: 34, width: 200, borderColor: vi ? 'var(--color-border)' : '#E8B400' }}>
                          <option value="">Vincular…</option>{prods.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: 10, fontWeight: 700 }}>{f.unidades}</td>
                      <td style={{ padding: 10 }}>{$$(f.bruto)}</td>
                      <td style={{ padding: 10, color: 'var(--color-muted)' }}>{$$(f.cargos)}</td>
                      <td style={{ padding: 10 }}>{f.costo == null ? '—' : $$(f.costo)}</td>
                      <td style={{ padding: 10, fontWeight: 700, color: gan != null && gan < 0 ? 'var(--color-accent-red)' : undefined }}>{gan == null ? '—' : $$(gan)}</td>
                      <td style={{ padding: '10px 20px' }}>
                        {!p ? '—' : !porDia ? <span style={{ color: 'var(--color-muted)' }}>Sin ventas 30 d</span> : <>
                          <Pill tono={dCasa! < 7 ? 'rojo' : dCasa! < 15 ? 'amarillo' : 'verde'}>Casa {num(dCasa!)} d</Pill>
                          {dFull != null && <div style={{ marginTop: 4 }}><Pill tono={dFull < 10 ? 'rojo' : 'violeta'}>Full {num(dFull)} d</Pill></div>}
                        </>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Seccion>
        <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: 0 }}>Vinculá cada publicación con su producto una sola vez: con eso salen el costo, la ganancia real y los días de stock (ritmo de los últimos 30 días). Ingresos Brutos y Flex son estimados con los porcentajes de Precios en ML y las zonas de Envíos Flex.</p>
      </>}
    </Pagina>
  )
}
