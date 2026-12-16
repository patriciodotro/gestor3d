'use client'
import { useEffect, useState } from 'react'
import { Pagina, Kpis, Kpi, Pill, Vacio, btn, card, input, label, $$ } from '../ui'

type Pedido = { id?: string; cliente: string; canal: string; detalle: string; total: number | null; sena: number | null; fecha_entrega: string | null; estado: string; notas?: string | null }

const CANALES = ['Instagram', 'WhatsApp', 'Mayorista', 'Feria', 'Tienda online', 'Otro']
const ESTADOS: { id: string; tono: string }[] = [
  { id: 'Nuevo', tono: 'azul' }, { id: 'En producción', tono: 'amarillo' }, { id: 'Listo', tono: 'violeta' },
  { id: 'Entregado', tono: 'verde' }, { id: 'Cancelado', tono: 'gris' },
]
const vacio: Pedido = { cliente: '', canal: 'Instagram', detalle: '', total: null, sena: null, fecha_entrega: null, estado: 'Nuevo', notas: '' }

const hoyISO = () => new Date().toISOString().slice(0, 10)
const fechaCorta = (d: string | null) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Sin fecha')

export default function Pedidos() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ficha, setFicha] = useState<Pedido | null>(null)
  const [verCerrados, setVerCerrados] = useState(false)

  async function cargar() {
    const r = await fetch('/api/pedidos', { cache: 'no-store' })
    const j = await r.json()
    if (j.error) setError(j.error); else setPedidos(j.pedidos)
    setCargando(false)
  }
  useEffect(() => { cargar() }, [])

  async function guardar() {
    if (!ficha?.cliente.trim()) return
    const r = await fetch('/api/pedidos', { method: ficha.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ficha) })
    const j = await r.json()
    if (j.error) { setError(j.error); return }
    setFicha(null); cargar()
  }
  async function cambiarEstado(p: Pedido, estado: string) {
    setPedidos(prev => prev.map(x => (x.id === p.id ? { ...x, estado } : x)))
    await fetch('/api/pedidos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id, estado }) })
  }
  async function borrar(p: Pedido) {
    if (!p.id || !confirm(`¿Borrar el pedido de ${p.cliente}?`)) return
    await fetch(`/api/pedidos?id=${p.id}`, { method: 'DELETE' }); setFicha(null); cargar()
  }

  const abiertos = pedidos.filter(p => p.estado !== 'Entregado' && p.estado !== 'Cancelado')
  const hoy = hoyISO()
  const atrasados = abiertos.filter(p => p.fecha_entrega && p.fecha_entrega < hoy)
  const semana = abiertos.filter(p => p.fecha_entrega && p.fecha_entrega >= hoy && p.fecha_entrega <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10))
  const porCobrar = abiertos.reduce((s, p) => s + Math.max(0, (p.total || 0) - (p.sena || 0)), 0)
  const lista = verCerrados ? pedidos : abiertos

  return (
    <Pagina titulo="Pedidos de otros canales" subtitulo="Lo que vendés fuera de Mercado Libre: Instagram, WhatsApp, mayoristas, ferias. Con seña, fecha de entrega y saldo a cobrar."
      acciones={<button style={btn('primary')} onClick={() => setFicha({ ...vacio })}>+ Nuevo pedido</button>}>
      {error && <div style={{ ...card, padding: '12px 16px', background: 'var(--color-accent-red-bg)', color: 'var(--color-accent-red)' }}>{error.includes('pedidos') ? 'Falta crear la tabla de pedidos en Supabase.' : error}</div>}
      <Kpis>
        <Kpi titulo="Abiertos" valor={abiertos.length} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
        <Kpi titulo="Para esta semana" valor={semana.length} detalle="Próximos 7 días" fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
        <Kpi titulo="Atrasados" valor={atrasados.length} color={atrasados.length ? 'var(--color-accent-red)' : undefined} />
        <Kpi titulo="Saldo por cobrar" valor={$$(porCobrar)} detalle="Total menos señas" fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
      </Kpis>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <label style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={verCerrados} onChange={e => setVerCerrados(e.target.checked)} /> Mostrar entregados y cancelados
        </label>
      </div>

      {cargando ? <Vacio>Cargando…</Vacio> : lista.length === 0 ? <Vacio>No hay pedidos abiertos. Cargá uno con “+ Nuevo pedido”.</Vacio> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {lista.map(p => {
            const est = ESTADOS.find(e => e.id === p.estado) || ESTADOS[0]
            const atrasado = p.fecha_entrega && p.fecha_entrega < hoy && abiertos.includes(p)
            const saldo = Math.max(0, (p.total || 0) - (p.sena || 0))
            return (
              <div key={p.id} style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, borderTop: `4px solid ${atrasado ? '#DC2626' : 'var(--color-accent)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ cursor: 'pointer' }} onClick={() => setFicha({ ...p })}>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{p.cliente}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{p.canal}</div>
                  </div>
                  <Pill tono={est.tono}>{p.estado}</Pill>
                </div>
                <div style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{p.detalle || <span style={{ color: 'var(--color-muted)' }}>Sin detalle</span>}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: atrasado ? 'var(--color-accent-red)' : 'var(--color-text-2)', fontWeight: atrasado ? 700 : 500 }}>Entrega: {fechaCorta(p.fecha_entrega)}</span>
                  <span>{p.total ? <>Saldo <b>{$$(saldo)}</b></> : ''}</span>
                </div>
                <select value={p.estado} onChange={e => cambiarEstado(p, e.target.value)} style={{ ...input, height: 36 }}>
                  {ESTADOS.map(e => <option key={e.id}>{e.id}</option>)}
                </select>
              </div>
            )
          })}
        </div>
      )}

      {ficha && (
        <div onClick={() => setFicha(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ ...card, width: 520, maxWidth: '100%', padding: 24, display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>{ficha.id ? 'Editar pedido' : 'Nuevo pedido'}</h2>
            <div><span style={label}>Cliente</span><input style={input} value={ficha.cliente} onChange={e => setFicha({ ...ficha, cliente: e.target.value })} autoFocus /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div><span style={label}>Canal</span><select style={input} value={ficha.canal} onChange={e => setFicha({ ...ficha, canal: e.target.value })}>{CANALES.map(c => <option key={c}>{c}</option>)}</select></div>
              <div><span style={label}>Fecha de entrega</span><input type="date" style={input} value={ficha.fecha_entrega || ''} onChange={e => setFicha({ ...ficha, fecha_entrega: e.target.value || null })} /></div>
            </div>
            <div><span style={label}>Qué lleva</span><textarea style={{ ...input, height: 90, padding: 10 }} value={ficha.detalle} onChange={e => setFicha({ ...ficha, detalle: e.target.value })} placeholder="Ej.: 20 llaveros Lana, colores surtidos" /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div><span style={label}>Total</span><input type="number" style={input} value={ficha.total ?? ''} onChange={e => setFicha({ ...ficha, total: e.target.value === '' ? null : Number(e.target.value) })} /></div>
              <div><span style={label}>Seña</span><input type="number" style={input} value={ficha.sena ?? ''} onChange={e => setFicha({ ...ficha, sena: e.target.value === '' ? null : Number(e.target.value) })} /></div>
              <div><span style={label}>Estado</span><select style={input} value={ficha.estado} onChange={e => setFicha({ ...ficha, estado: e.target.value })}>{ESTADOS.map(s => <option key={s.id}>{s.id}</option>)}</select></div>
            </div>
            <div><span style={label}>Notas</span><input style={input} value={ficha.notas || ''} onChange={e => setFicha({ ...ficha, notas: e.target.value })} /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
              {ficha.id ? <button style={btn('danger')} onClick={() => borrar(ficha)}>Borrar</button> : <span />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button style={btn()} onClick={() => setFicha(null)}>Cancelar</button>
                <button style={btn('primary')} onClick={guardar}>Guardar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Pagina>
  )
}
