'use client'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, input, $$ } from '../ui'

type Insumo = { id: string; nombre: string; categoria: string; unidad?: string; costo_por_pieza?: number; stock?: number | null; stock_minimo?: number | null; proveedor?: string | null }
type Filamento = { id: string; material?: string; tipo?: string; marca?: string; color?: string; nivel?: string; en_uso?: boolean }

type Item = { clave: string; tipo: 'Filamento' | 'Insumo'; nombre: string; detalle: string; cantidad: number; unidad: string; precio?: number; proveedor?: string; insumoId?: string }

export default function Compras() {
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [filamentos, setFilamentos] = useState<Filamento[]>([])
  const [cargando, setCargando] = useState(true)
  const [tildados, setTildados] = useState<Record<string, boolean>>({})
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    Promise.all([supabase.from('insumos').select('*'), supabase.from('filamentos').select('*')]).then(([a, b]) => {
      setInsumos((a.data || []) as Insumo[]); setFilamentos((b.data || []) as Filamento[]); setCargando(false)
    })
  }, [])

  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    // Filamento: se agrupa por material + color. Si de ese color no queda ningun rollo "Lleno" o "Medio", va a la lista.
    const grupos = new Map<string, Filamento[]>()
    filamentos.forEach(f => {
      const k = [f.material, f.tipo, f.color].filter(Boolean).join(' ')
      grupos.set(k, [...(grupos.get(k) || []), f])
    })
    grupos.forEach((fs, k) => {
      const buenos = fs.filter(f => ['Cerrado', 'Lleno', 'Tres cuartos'].includes(f.nivel || '')).length
      const bajos = fs.filter(f => ['Poco', 'Vacío', 'Vacio'].includes(f.nivel || '')).length
      if (bajos > 0 && buenos === 0) out.push({ clave: 'f-' + k, tipo: 'Filamento', nombre: k || 'Filamento', detalle: `${bajos} rollo${bajos > 1 ? 's' : ''} por acabarse, sin rollos llenos de repuesto · ${fs[0].marca || ''}`, cantidad: 1, unidad: 'rollo' })
    })
    insumos.forEach(i => {
      const min = i.stock_minimo || 0
      if (!min || i.stock == null || i.stock >= min) return
      const falta = Math.max(1, min * 2 - (i.stock || 0))
      out.push({ clave: 'i-' + i.id, tipo: 'Insumo', nombre: i.nombre, detalle: `Quedan ${i.stock} de mínimo ${min}`, cantidad: falta, unidad: i.unidad || 'u', precio: i.costo_por_pieza, proveedor: i.proveedor || undefined, insumoId: i.id })
    })
    return out
  }, [insumos, filamentos])

  const total = items.reduce((s, i) => s + (i.precio || 0) * i.cantidad, 0)

  function copiar() {
    const txt = 'Lista de compras\n' + items.map(i => `- ${i.cantidad} ${i.unidad} ${i.nombre}${i.proveedor ? ` (${i.proveedor})` : ''}`).join('\n')
    navigator.clipboard.writeText(txt).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })
  }

  async function guardarProveedor(id: string, proveedor: string) {
    setInsumos(prev => prev.map(i => (i.id === id ? { ...i, proveedor } : i)))
    await supabase.from('insumos').update({ proveedor: proveedor || null }).eq('id', id)
  }

  // Al tildar un insumo como comprado se suma lo comprado al stock.
  async function comprado(it: Item) {
    setTildados(t => ({ ...t, [it.clave]: !t[it.clave] }))
    if (it.insumoId && !tildados[it.clave]) {
      const ins = insumos.find(i => i.id === it.insumoId)
      if (!ins) return
      const nuevo = (ins.stock || 0) + it.cantidad
      await supabase.from('insumos').update({ stock: nuevo }).eq('id', ins.id)
    }
  }

  return (
    <Pagina titulo="Lista de compras" subtitulo="Se arma sola con los insumos debajo del mínimo y los colores de filamento que se están terminando."
      acciones={<button style={btn('primary')} onClick={copiar} disabled={!items.length}>{copiado ? 'Copiada ✓' : 'Copiar lista'}</button>}>
      <Kpis>
        <Kpi titulo="Para comprar" valor={items.length} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
        <Kpi titulo="Filamentos" valor={items.filter(i => i.tipo === 'Filamento').length} detalle="Colores sin rollo lleno" />
        <Kpi titulo="Insumos" valor={items.filter(i => i.tipo === 'Insumo').length} detalle="Debajo del mínimo" />
        <Kpi titulo="Costo estimado" valor={$$(total)} detalle="Insumos con precio cargado" fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
      </Kpis>
      {cargando ? <Vacio>Cargando…</Vacio> : items.length === 0 ? <Vacio>No falta nada. Si esperabas ver algo, revisá que los insumos tengan cargado el stock y el mínimo.</Vacio> : (
        <Seccion titulo="Qué comprar" pad={false}>
          {items.map(it => (
            <div key={it.clave} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 20px', borderTop: '1px solid var(--color-border)', opacity: tildados[it.clave] ? 0.45 : 1 }}>
              <input type="checkbox" checked={!!tildados[it.clave]} onChange={() => comprado(it)} style={{ width: 20, height: 20 }} aria-label="Comprado" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, textDecoration: tildados[it.clave] ? 'line-through' : 'none' }}>{it.cantidad} {it.unidad} · {it.nombre}</div>
                <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{it.detalle}{it.precio ? ` · último precio ${$$(it.precio)} c/u` : ''}</div>
              </div>
              {it.insumoId && <input placeholder="Proveedor" defaultValue={it.proveedor || ''} onBlur={e => guardarProveedor(it.insumoId!, e.target.value)} style={{ ...input, width: 180, height: 36 }} />}
              <Pill tono={it.tipo === 'Filamento' ? 'violeta' : 'naranja'}>{it.tipo}</Pill>
            </div>
          ))}
        </Seccion>
      )}
      <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: 0 }}>Al tildar un insumo como comprado se suma esa cantidad a su stock. Los filamentos nuevos se cargan en Filamentos.</p>
    </Pagina>
  )
}
