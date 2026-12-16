'use client'
import { useEffect, useMemo, useState } from 'react'
import { traerProductos, type ProductoLite } from '@/lib/productosLite'
import { COSTOS_ML_DEFAULT, desglose, precioSugerido, type CostosML } from '@/lib/mlCostos'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, input, label, $$, num, leerConfig, guardarConfig } from '../ui'

const CAMPOS: { k: keyof CostosML; t: string; suf: string }[] = [
  { k: 'comision', t: 'Cargo por vender', suf: '%' },
  { k: 'cuotas', t: 'Costo de cuotas', suf: '%' },
  { k: 'iibb', t: 'Ingresos Brutos', suf: '%' },
  { k: 'fijo', t: 'Cargo fijo por unidad', suf: '$' },
  { k: 'umbral', t: 'Envío gratis desde', suf: '$' },
  { k: 'envio', t: 'Envío que pagás (arriba del umbral)', suf: '$' },
  { k: 'margen', t: 'Ganancia objetivo', suf: '%' },
]

export default function Precios() {
  const [productos, setProductos] = useState<ProductoLite[]>([])
  const [c, setC] = useState<CostosML>(COSTOS_ML_DEFAULT)
  const [cargando, setCargando] = useState(true)
  const [guardado, setGuardado] = useState('')
  const [orden, setOrden] = useState<'margen' | 'nombre'>('margen')

  useEffect(() => {
    Promise.all([traerProductos(), leerConfig('ml_costos', COSTOS_ML_DEFAULT)]).then(([p, cfg]) => { setProductos(p); setC(cfg); setCargando(false) })
  }, [])

  async function guardar() {
    try { await guardarConfig('ml_costos', c); setGuardado('Guardado ✓') } catch { setGuardado('No se pudo guardar') }
    setTimeout(() => setGuardado(''), 2500)
  }

  const filas = useMemo(() => {
    const out = productos.map(p => {
      const costo = p.costo_total || 0
      const precio = p.precio_mercadolibre || 0
      const d = precio ? desglose(precio, costo, c) : null
      return { p, costo, precio, d, sug: costo ? precioSugerido(costo, c) : null }
    })
    return out.sort((a, b) => (orden === 'nombre' ? a.p.nombre.localeCompare(b.p.nombre) : (a.d?.margen ?? 999) - (b.d?.margen ?? 999)))
  }, [productos, c, orden])

  const conPrecio = filas.filter(f => f.d)
  const perdida = conPrecio.filter(f => f.d!.ganancia < 0)
  const bajoObj = conPrecio.filter(f => f.d!.margen < c.margen && f.d!.ganancia >= 0)
  const margenProm = conPrecio.length ? conPrecio.reduce((s, f) => s + f.d!.margen, 0) / conPrecio.length : 0

  return (
    <Pagina titulo="Precios en Mercado Libre" subtitulo="Cuánto te queda de verdad en cada venta después de comisión, cuotas, cargo fijo, envío e Ingresos Brutos, y a qué precio publicar para llegar a tu ganancia objetivo.">
      <Kpis>
        <Kpi titulo="Ganancia promedio" valor={`${num(margenProm, 1)}%`} detalle="Sobre el precio de venta" fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        <Kpi titulo="Pierden plata" valor={perdida.length} color={perdida.length ? 'var(--color-accent-red)' : undefined} detalle="Ganancia negativa" />
        <Kpi titulo="Debajo del objetivo" valor={bajoObj.length} detalle={`Menos de ${c.margen}%`} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
        <Kpi titulo="Sin precio de ML" valor={filas.length - conPrecio.length} detalle="Cargalo en Productos" />
      </Kpis>

      <Seccion titulo="Costos de Mercado Libre" extra={<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{guardado}</span><button style={btn('primary')} onClick={guardar}>Guardar</button></div>}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
          {CAMPOS.map(f => (
            <div key={f.k}>
              <span style={label}>{f.t} ({f.suf})</span>
              <input type="number" step="any" style={input} value={c[f.k]} onChange={e => setC({ ...c, [f.k]: Number(e.target.value) })} />
            </div>
          ))}
        </div>
        <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '12px 0 0' }}>Valores sacados de tu facturación de noviembre: cargo por vender 14,35%, cuotas 8,9% y un cargo fijo de unos $2.900 a $3.300 por unidad. Si una publicación no ofrece cuotas, el costo real es menor.</p>
      </Seccion>

      {cargando ? <Vacio>Cargando…</Vacio> : (
        <Seccion titulo="Producto por producto" pad={false} extra={
          <select value={orden} onChange={e => setOrden(e.target.value as any)} style={{ ...input, width: 200, height: 36 }}>
            <option value="margen">Peor ganancia primero</option><option value="nombre">Por nombre</option>
          </select>}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 860 }}>
              <thead>
                <tr style={{ background: 'var(--color-surface-2)', color: 'var(--color-muted)', fontSize: 12, textAlign: 'right' }}>
                  <th style={{ padding: '10px 20px', textAlign: 'left' }}>Producto</th>
                  <th style={{ padding: 10 }}>Costo</th><th style={{ padding: 10 }}>Precio ML</th>
                  <th style={{ padding: 10 }}>Se lleva ML</th><th style={{ padding: 10 }}>IIBB</th>
                  <th style={{ padding: 10 }}>Te queda</th><th style={{ padding: 10 }}>Ganancia</th>
                  <th style={{ padding: '10px 20px' }}>Precio sugerido</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ p, costo, precio, d, sug }) => (
                  <tr key={p.id} style={{ borderTop: '1px solid var(--color-border)', textAlign: 'right' }}>
                    <td style={{ padding: '10px 20px', textAlign: 'left', fontWeight: 600 }}>{p.nombre}</td>
                    <td style={{ padding: 10 }}>{costo ? $$(costo) : '—'}</td>
                    <td style={{ padding: 10 }}>{precio ? $$(precio) : '—'}</td>
                    <td style={{ padding: 10, color: 'var(--color-muted)' }}>{d ? $$(d.cargosML) : '—'}</td>
                    <td style={{ padding: 10, color: 'var(--color-muted)' }}>{d ? $$(d.iibb) : '—'}</td>
                    <td style={{ padding: 10, fontWeight: 700, color: d && d.ganancia < 0 ? 'var(--color-accent-red)' : undefined }}>{d ? $$(d.ganancia) : '—'}</td>
                    <td style={{ padding: 10 }}>{d ? <Pill tono={d.ganancia < 0 ? 'rojo' : d.margen < c.margen ? 'amarillo' : 'verde'}>{num(d.margen, 1)}%</Pill> : '—'}</td>
                    <td style={{ padding: '10px 20px', fontWeight: 700 }}>
                      {sug ? $$(sug) : costo ? 'Revisá los %' : <span style={{ color: 'var(--color-muted)', fontWeight: 400 }}>Falta costo</span>}
                      {sug && precio ? <div style={{ fontSize: 11, fontWeight: 500, color: sug > precio ? 'var(--color-accent-red)' : 'var(--color-accent-green)' }}>{sug > precio ? `subir ${$$(sug - precio)}` : `podés bajar ${$$(precio - sug)}`}</div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Seccion>
      )}
    </Pagina>
  )
}
