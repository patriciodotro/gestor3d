'use client'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { traerProductos, filamentoDe, stockCasa, calcularTareas, type ProductoLite, type Tarea } from '@/lib/productosLite'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, card, num } from '../ui'

type Campo = 'stock_listo' | 'stock_empacado' | 'stock_full' | 'stock_minimo'

export default function Produccion() {
  const [productos, setProductos] = useState<ProductoLite[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filtro, setFiltro] = useState('')

  useEffect(() => { traerProductos().then(p => { setProductos(p); setCargando(false) }) }, [])

  async function cambiar(p: ProductoLite, campo: Campo, valor: number) {
    const v = Math.max(0, Math.round(valor))
    setProductos(prev => prev.map(x => (x.id === p.id ? { ...x, [campo]: v } : x)))
    const { error } = await supabase.from('productos').update({ [campo]: v }).eq('id', p.id)
    if (error) { setError('No se pudo guardar: ' + error.message); setProductos(prev => prev.map(x => (x.id === p.id ? p : x))) }
  }

  // Marcar una tarea como hecha mueve el stock: producir suma a "listo", empacar pasa de listo a empacado.
  async function completar(t: Tarea) {
    if (t.tipo === 'Producir') await cambiar(t.p, 'stock_listo', (t.p.stock_listo || 0) + t.cantidad)
    else {
      const listo = (t.p.stock_listo || 0) - t.cantidad
      const emp = (t.p.stock_empacado || 0) + t.cantidad
      setProductos(prev => prev.map(x => (x.id === t.p.id ? { ...x, stock_listo: listo, stock_empacado: emp } : x)))
      const { error } = await supabase.from('productos').update({ stock_listo: listo, stock_empacado: emp }).eq('id', t.p.id)
      if (error) setError('No se pudo guardar: ' + error.message)
    }
  }

  const tareas = useMemo(() => calcularTareas(productos), [productos])
  const grupos = useMemo(() => {
    const m = new Map<string, Tarea[]>()
    tareas.filter(t => t.tipo === 'Producir').forEach(t => m.set(t.filamento, [...(m.get(t.filamento) || []), t]))
    return Array.from(m.entries()).sort((a, b) => b[1].length - a[1].length)
  }, [tareas])
  const empacar = tareas.filter(t => t.tipo === 'Empacar')
  const minutosTotal = tareas.reduce((s, t) => s + t.minutos, 0)
  const conMinimo = productos.filter(p => (p.stock_minimo || 0) > 0)
  const bajo = conMinimo.filter(p => stockCasa(p) < (p.stock_minimo || 0))
  const visibles = productos.filter(p => !filtro || p.nombre.toLowerCase().includes(filtro.toLowerCase()))

  return (
    <Pagina titulo="Producción" subtitulo="Qué imprimir y qué empacar, calculado con el stock y el mínimo de cada producto. La cola sale agrupada por filamento para cambiar menos de rollo.">
      {error && <div style={{ ...card, padding: '12px 16px', background: 'var(--color-accent-red-bg)', color: 'var(--color-accent-red)' }}>{error}</div>}
      <Kpis>
        <Kpi titulo="Para imprimir" valor={num(tareas.filter(t => t.tipo === 'Producir').reduce((s, t) => s + t.cantidad, 0))} detalle={`${Math.floor(minutosTotal / 60)} h ${minutosTotal % 60} min de impresión`} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
        <Kpi titulo="Para empacar" valor={num(empacar.reduce((s, t) => s + t.cantidad, 0))} detalle="Unidades listas sin empacar" fondo="linear-gradient(135deg,#E0F2F1,#fff)" />
        <Kpi titulo="Bajo el mínimo" valor={bajo.length} detalle={`de ${conMinimo.length} productos con mínimo`} color={bajo.length ? 'var(--color-accent-red)' : undefined} />
        <Kpi titulo="En Full" valor={num(productos.reduce((s, p) => s + (p.stock_full || 0), 0))} detalle="Unidades en el depósito de ML" />
      </Kpis>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, alignItems: 'start' }}>
        <Seccion titulo="Cola de impresión" extra={<span style={{ fontSize: 13, color: 'var(--color-muted)' }}>Agrupada por filamento</span>}>
          {cargando ? 'Cargando…' : grupos.length === 0 ? <span style={{ color: 'var(--color-muted)' }}>No hay nada para imprimir. Cargá el mínimo de cada producto abajo para que el gestor calcule las tareas.</span> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {grupos.map(([fil, ts]) => (
                <div key={fil} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--color-accent)' }} />{fil}
                    <span style={{ fontSize: 12, color: 'var(--color-muted)', fontWeight: 400 }}>{ts.length} producto{ts.length === 1 ? '' : 's'}</span>
                  </div>
                  {ts.map(t => (
                    <div key={t.p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: 'var(--color-surface-2)' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600 }}>{t.cantidad} × {t.p.nombre}</div>
                        <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{Math.floor(t.minutos / 60)} h {t.minutos % 60} min · {(t.p.gramos || 0) * t.cantidad} g · en casa {stockCasa(t.p)} de mín. {t.p.stock_minimo}</div>
                      </div>
                      <button style={btn('accent')} onClick={() => completar(t)}>Impreso</button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Seccion>

        <Seccion titulo="Para empacar">
          {empacar.length === 0 ? <span style={{ color: 'var(--color-muted)' }}>Nada para empacar.</span> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {empacar.map(t => (
                <div key={t.p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: 'var(--color-surface-2)' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{t.cantidad} × {t.p.nombre}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>Listos {t.p.stock_listo} · empacados {t.p.stock_empacado} de mín. {t.p.stock_minimo}</div>
                  </div>
                  <button style={btn()} onClick={() => completar(t)}>Empacado</button>
                </div>
              ))}
            </div>
          )}
        </Seccion>
      </div>

      <Seccion titulo="Stock por producto" pad={false} extra={<input placeholder="Buscar producto…" value={filtro} onChange={e => setFiltro(e.target.value)} style={{ height: 36, padding: '0 12px', border: '1px solid var(--color-border)', borderRadius: 10, fontFamily: 'inherit' }} />}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 720 }}>
            <thead>
              <tr style={{ background: 'var(--color-surface-2)', color: 'var(--color-muted)', fontSize: 12, textAlign: 'left' }}>
                <th style={{ padding: '10px 20px' }}>Producto</th>
                <th style={{ padding: 10 }}>Listo sin empacar</th>
                <th style={{ padding: 10 }}>Empacado</th>
                <th style={{ padding: 10 }}>En Full</th>
                <th style={{ padding: 10 }}>Mínimo en casa</th>
                <th style={{ padding: 10 }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map(p => {
                const casa = stockCasa(p), min = p.stock_minimo || 0
                return (
                  <tr key={p.id} style={{ borderTop: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '8px 20px' }}><div style={{ fontWeight: 600 }}>{p.nombre}</div><div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{filamentoDe(p)}</div></td>
                    {(['stock_listo', 'stock_empacado', 'stock_full', 'stock_minimo'] as Campo[]).map(c => (
                      <td key={c} style={{ padding: 8 }}><Contador valor={(p[c] as number) || 0} onChange={v => cambiar(p, c, v)} /></td>
                    ))}
                    <td style={{ padding: 8 }}>{!min ? <Pill>Sin mínimo</Pill> : casa < min ? <Pill tono="rojo">Faltan {min - casa}</Pill> : <Pill tono="verde">OK</Pill>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!cargando && productos.length === 0 && <Vacio>Todavía no hay productos cargados.</Vacio>}
        </div>
      </Seccion>
    </Pagina>
  )
}

function Contador({ valor, onChange }: { valor: number; onChange: (v: number) => void }) {
  const b: React.CSSProperties = { width: 30, height: 32, border: '1px solid var(--color-border)', background: 'var(--color-surface)', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <button style={b} onClick={() => onChange(valor - 1)} aria-label="Restar">−</button>
      <input type="number" value={valor} onChange={e => onChange(Number(e.target.value))} aria-label="Cantidad"
        style={{ width: 54, height: 32, textAlign: 'center', border: '1px solid var(--color-border)', borderRadius: 8, fontFamily: 'inherit', fontWeight: 600 }} />
      <button style={b} onClick={() => onChange(valor + 1)} aria-label="Sumar">+</button>
    </div>
  )
}
