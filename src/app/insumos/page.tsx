'use client'
import { useEffect, useState } from 'react'
import { supabase, type Insumo } from '@/lib/supabase'

const fmt = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)

const CAT = [
  { value: 'impresion', label: 'Impresión', color: 'var(--color-accent-blue)', bg: 'var(--color-accent-blue-bg)' },
  { value: 'post_procesado', label: 'Post-procesado', color: 'var(--color-accent-purple)', bg: 'var(--color-accent-purple-bg)' },
  { value: 'packaging', label: 'Packaging', color: 'var(--color-accent-orange)', bg: 'var(--color-accent-orange-bg)' },
] as const

const S = {
  input: { width: '100%', height: 40, padding: '0 12px', fontSize: 14, border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-input-bg)', color: 'var(--color-text)', fontFamily: 'inherit' } as React.CSSProperties,
  label: { fontSize: 12, color: 'var(--color-muted)', display: 'block', marginBottom: 4, fontWeight: 500 } as React.CSSProperties,
  card: { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 16 } as React.CSSProperties,
  btn: (v: 'default' | 'primary' | 'danger' = 'default') => ({
    height: 40, padding: '0 16px', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
    border: v === 'primary' ? 'none' : v === 'danger' ? 'none' : '1px solid var(--color-border-hover)',
    background: v === 'primary' ? 'var(--color-brand)' : v === 'danger' ? 'transparent' : 'var(--color-surface)',
    color: v === 'primary' ? '#fff' : v === 'danger' ? 'var(--color-accent-red)' : 'var(--color-text)',
  } as React.CSSProperties),
}

type Form = { nombre: string; categoria: Insumo['categoria']; costo_por_pieza: number; unidad: string; activo_por_defecto: boolean; stock: string; stock_minimo: string }
const emptyForm = (): Form => ({ nombre: '', categoria: 'packaging', costo_por_pieza: 0, unidad: 'unidad', activo_por_defecto: false, stock: '', stock_minimo: '' })
const num = (v: string) => (v.trim() === '' ? null : Number(v))

export default function InsumosPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [filtroCat, setFiltroCat] = useState<string>('todos')
  const [soloBajos, setSoloBajos] = useState(false)
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState<Insumo | null>(null)
  const [form, setForm] = useState<Form>(emptyForm())
  const [guardando, setGuardando] = useState(false)
  const [borrar, setBorrar] = useState(false)
  const [ingreso, setIngreso] = useState<{ id: string; cant: string } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => { cargar() }, [])

  async function cargar() {
    setLoading(true)
    const { data } = await supabase.from('insumos').select('*').order('categoria').order('nombre')
    setInsumos(data || [])
    setLoading(false)
  }

  function abrirNuevo() { setForm(emptyForm()); setEditando(null); setBorrar(false); setModal(true) }
  function abrirEditar(i: Insumo) {
    setForm({
      nombre: i.nombre, categoria: i.categoria, costo_por_pieza: i.costo_por_pieza, unidad: i.unidad, activo_por_defecto: i.activo_por_defecto,
      stock: i.stock == null ? '' : String(i.stock), stock_minimo: i.stock_minimo == null ? '' : String(i.stock_minimo),
    })
    setEditando(i); setBorrar(false); setModal(true)
  }

  async function guardar() {
    if (!form.nombre.trim()) return
    setGuardando(true)
    const datos = { ...form, stock: num(form.stock), stock_minimo: num(form.stock_minimo) }
    const res = editando
      ? await supabase.from('insumos').update(datos).eq('id', editando.id)
      : await supabase.from('insumos').insert(datos)
    if (res.error) setAviso('No se pudo guardar: ' + res.error.message)
    await cargar()
    setGuardando(false)
    setModal(false)
  }

  async function eliminar(id: string) {
    await supabase.from('insumos').delete().eq('id', id)
    setInsumos(prev => prev.filter(i => i.id !== id))
    setModal(false)
  }

  async function cambiarStock(ins: Insumo, delta: number) {
    const nuevo = Math.max(0, (ins.stock ?? 0) + delta)
    setInsumos(prev => prev.map(i => (i.id === ins.id ? { ...i, stock: nuevo } : i)))
    const { error } = await supabase.from('insumos').update({ stock: nuevo }).eq('id', ins.id)
    if (error) {
      setInsumos(prev => prev.map(i => (i.id === ins.id ? { ...i, stock: ins.stock } : i)))
      setAviso('No se pudo actualizar el stock: ' + error.message)
    }
  }

  const bajo = (i: Insumo) => i.stock != null && i.stock_minimo != null && i.stock <= i.stock_minimo
  const conStock = insumos.filter(i => i.stock != null)
  const bajos = insumos.filter(bajo)
  const filtrados = insumos.filter(i => (filtroCat === 'todos' || i.categoria === filtroCat) && (!soloBajos || bajo(i)))

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>Insumos y empaque</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--color-muted)' }}>Lo que usás para imprimir, terminar y empacar. Con el stock cargado, el gestor te avisa cuando se acaba.</p>
        </div>
        <button style={{ ...S.btn('primary'), height: 44, padding: '0 20px', fontSize: 14 }} onClick={abrirNuevo}>+ Nuevo insumo</button>
      </header>

      {aviso && (
        <div style={{ ...S.card, padding: '12px 16px', background: 'var(--color-accent-red-bg)', color: 'var(--color-accent-red)', display: 'flex', justifyContent: 'space-between' }}>
          {aviso}<button onClick={() => setAviso(null)} style={{ border: 'none', background: 'none', color: 'inherit', cursor: 'pointer' }}>×</button>
        </div>
      )}

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <Kpi titulo="Insumos cargados" valor={insumos.length} detalle={`${conStock.length} con control de stock`} onClick={() => { setSoloBajos(false); setFiltroCat('todos') }} />
        <Kpi titulo="Por reponer" valor={bajos.length} detalle={bajos.length ? 'Están en el mínimo o debajo' : 'Todo en orden'} color={bajos.length ? 'var(--color-accent-red)' : 'var(--color-accent-green)'} onClick={() => setSoloBajos(!soloBajos)} activo={soloBajos} />
        <Kpi titulo="Packaging" valor={insumos.filter(i => i.categoria === 'packaging').length} detalle="Cajas, bolsas, stickers…" onClick={() => setFiltroCat(filtroCat === 'packaging' ? 'todos' : 'packaging')} activo={filtroCat === 'packaging'} />
      </section>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[{ value: 'todos', label: 'Todos' }, ...CAT].map(c => (
          <button key={c.value} onClick={() => setFiltroCat(c.value)} style={{
            padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit',
            border: filtroCat === c.value ? '1px solid var(--color-brand)' : '1px solid var(--color-border)',
            background: filtroCat === c.value ? 'var(--color-brand)' : 'var(--color-surface)',
            color: filtroCat === c.value ? '#fff' : 'var(--color-text)',
          }}>{c.label}</button>
        ))}
        {soloBajos && <span style={{ alignSelf: 'center', fontSize: 13, color: 'var(--color-accent-red)' }}>Mostrando solo los que hay que reponer</span>}
      </div>

      {loading ? <p style={{ color: 'var(--color-muted)' }}>Cargando…</p> : filtrados.length === 0 ? (
        <div style={{ ...S.card, padding: 28, color: 'var(--color-muted)' }}>No hay insumos con este filtro.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
          {filtrados.map(ins => {
            const cat = CAT.find(c => c.value === ins.categoria) || CAT[0]
            const tieneStock = ins.stock != null
            const minimo = ins.stock_minimo ?? 0
            const ref = Math.max(minimo * 2, ins.stock ?? 0, 1)
            const pct = tieneStock ? Math.min(100, ((ins.stock ?? 0) / ref) * 100) : 0
            const esBajo = bajo(ins)
            return (
              <div key={ins.id} onClick={() => abrirEditar(ins)} style={{ ...S.card, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, cursor: 'pointer', borderColor: esBajo ? '#F3C4C4' : 'var(--color-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{ins.nombre}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>{fmt(ins.costo_por_pieza)} por {ins.unidad}</div>
                  </div>
                  <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: cat.bg, color: cat.color, whiteSpace: 'nowrap' }}>{cat.label}</span>
                </div>

                {tieneStock ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: esBajo ? 'var(--color-accent-red)' : 'var(--color-text)' }}>
                        {ins.stock} <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-muted)' }}>{ins.unidad}</span>
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: esBajo ? 'var(--color-accent-red-bg)' : 'var(--color-accent-green-bg)', color: esBajo ? 'var(--color-accent-red)' : 'var(--color-accent-green)' }}>
                        {ins.stock_minimo == null ? 'Sin mínimo' : esBajo ? `Reponer (mín. ${minimo})` : `Mín. ${minimo}`}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: 'var(--color-surface-hover)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: esBajo ? '#DC2626' : pct < 60 ? '#E8B400' : '#16A34A' }} />
                    </div>
                    <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
                      {ingreso?.id === ins.id ? (
                        <form style={{ display: 'flex', gap: 6, flex: 1 }} onSubmit={e => { e.preventDefault(); const n = Number(ingreso.cant); if (n > 0) cambiarStock(ins, n); setIngreso(null) }}>
                          <input autoFocus type="number" min="1" placeholder="¿Cuántos entraron?" value={ingreso.cant} onChange={e => setIngreso({ id: ins.id, cant: e.target.value })} style={{ ...S.input, flex: 1 }} aria-label="Cantidad que ingresó" />
                          <button type="submit" style={S.btn('primary')}>Sumar</button>
                          <button type="button" style={S.btn()} onClick={() => setIngreso(null)}>×</button>
                        </form>
                      ) : (
                        <>
                          <button style={{ ...S.btn(), width: 44, padding: 0 }} onClick={() => cambiarStock(ins, -1)} aria-label="Restar uno">−1</button>
                          <button style={{ ...S.btn(), width: 44, padding: 0 }} onClick={() => cambiarStock(ins, 1)} aria-label="Sumar uno">+1</button>
                          <button style={{ ...S.btn(), flex: 1 }} onClick={() => setIngreso({ id: ins.id, cant: '' })}>+ Ingreso de compra</button>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--color-muted)', background: 'var(--color-surface-2)', borderRadius: 10, padding: '10px 12px' }}>
                    Sin control de stock. Tocá para cargar cuántos tenés y el mínimo.
                  </div>
                )}

                {ins.activo_por_defecto && <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>Se suma por defecto en presupuestos</span>}
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <div onClick={() => setModal(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--color-surface)', borderRadius: 16, padding: 24, width: 460, maxWidth: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 18px' }}>{editando ? editando.nombre : 'Nuevo insumo'}</h2>
            <div style={{ display: 'grid', gap: 14 }}>
              <div>
                <label style={S.label}>Nombre *</label>
                <input style={S.input} value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej: Bolsa 15x20" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={S.label}>Categoría</label>
                  <select style={S.input} value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria: e.target.value as Insumo['categoria'] }))}>
                    {CAT.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={S.label}>Unidad</label>
                  <input style={S.input} value={form.unidad} onChange={e => setForm(f => ({ ...f, unidad: e.target.value }))} placeholder="unidad, bolsa, puff…" />
                </div>
              </div>
              <div>
                <label style={S.label}>Costo por unidad (ARS)</label>
                <input type="number" style={S.input} value={form.costo_por_pieza} onChange={e => setForm(f => ({ ...f, costo_por_pieza: Number(e.target.value) }))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, background: 'var(--color-surface-2)', borderRadius: 12, padding: 12 }}>
                <div>
                  <label style={S.label}>Stock actual</label>
                  <input type="number" style={S.input} value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="Vacío = no controlar" />
                </div>
                <div>
                  <label style={S.label}>Avisarme cuando queden</label>
                  <input type="number" style={S.input} value={form.stock_minimo} onChange={e => setForm(f => ({ ...f, stock_minimo: e.target.value }))} placeholder="Ej: 30" />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
                <input type="checkbox" checked={form.activo_por_defecto} onChange={e => setForm(f => ({ ...f, activo_por_defecto: e.target.checked }))} style={{ width: 18, height: 18 }} />
                Sumarlo por defecto en presupuestos nuevos
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 22 }}>
              {editando && (borrar ? (
                <span style={{ fontSize: 13, color: 'var(--color-accent-red)', display: 'flex', gap: 8, alignItems: 'center' }}>
                  ¿Borrar?
                  <button style={{ ...S.btn('danger'), padding: '0 6px', textDecoration: 'underline' }} onClick={() => eliminar(editando.id)}>Sí</button>
                  <button style={{ ...S.btn('danger'), padding: '0 6px', color: 'var(--color-muted)' }} onClick={() => setBorrar(false)}>No</button>
                </span>
              ) : <button style={{ ...S.btn('danger'), padding: 0 }} onClick={() => setBorrar(true)}>Borrar</button>)}
              <div style={{ flex: 1 }} />
              <button style={S.btn()} onClick={() => setModal(false)}>Cancelar</button>
              <button style={S.btn('primary')} onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Kpi({ titulo, valor, detalle, color, onClick, activo }: { titulo: string; valor: number; detalle: string; color?: string; onClick?: () => void; activo?: boolean }) {
  return (
    <button onClick={onClick} style={{ textAlign: 'left', background: 'var(--color-surface)', border: `1px solid ${activo ? 'var(--color-text)' : 'var(--color-border)'}`, borderRadius: 16, padding: '12px 16px', cursor: 'pointer', fontFamily: 'inherit' }}>
      <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>{titulo}</div>
      <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: color || 'var(--color-text)' }}>{valor}</div>
      <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{detalle}</div>
    </button>
  )
}
