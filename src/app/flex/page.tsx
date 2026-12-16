'use client'
import { useEffect, useMemo, useState } from 'react'
import { FLEX_DEFAULT, zonaDe, norm, type ConfigFlex } from '@/lib/flex'
import { useVentas, mesDe, SinConexion, type Venta } from '../mlDatos'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, input, label, $$, leerConfig, guardarConfig } from '../ui'

type Periodo = 'hoy' | 'semana' | 'semana_pasada' | 'mes' | 'mes_pasado' | 'rango'
const PERIODOS: { id: Periodo; t: string }[] = [
  { id: 'hoy', t: 'Hoy' }, { id: 'semana', t: 'Esta semana' }, { id: 'semana_pasada', t: 'Semana pasada' },
  { id: 'mes', t: 'Este mes' }, { id: 'mes_pasado', t: 'Mes pasado' }, { id: 'rango', t: 'Elegir fechas' },
]
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function limites(p: Periodo, desde: string, hasta: string): [string, string] {
  const h = new Date()
  const lunes = new Date(h); lunes.setDate(h.getDate() - ((h.getDay() + 6) % 7))
  switch (p) {
    case 'hoy': return [iso(h), iso(h)]
    case 'semana': return [iso(lunes), iso(h)]
    case 'semana_pasada': { const a = new Date(lunes); a.setDate(a.getDate() - 7); const b = new Date(lunes); b.setDate(b.getDate() - 1); return [iso(a), iso(b)] }
    case 'mes': return [iso(new Date(h.getFullYear(), h.getMonth(), 1)), iso(h)]
    case 'mes_pasado': return [iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), iso(new Date(h.getFullYear(), h.getMonth(), 0))]
    default: return [desde, hasta]
  }
}

export default function Flex() {
  const [periodo, setPeriodo] = useState<Periodo>('semana')
  const [desde, setDesde] = useState(iso(new Date(Date.now() - 6 * 864e5)))
  const [hasta, setHasta] = useState(iso(new Date()))
  const [cfg, setCfg] = useState<ConfigFlex>(FLEX_DEFAULT)
  const [editar, setEditar] = useState(false)
  const [msg, setMsg] = useState('')
  const [a, b] = limites(periodo, desde, hasta)

  // Meses que cubre el periodo elegido.
  const meses = useMemo(() => {
    const out: string[] = []; const d = new Date(a + 'T12:00:00'); d.setDate(1)
    while (mesDe(d) <= b.slice(0, 7) && out.length < 6) { out.push(mesDe(d)); d.setMonth(d.getMonth() + 1) }
    return out
  }, [a, b])
  const { cargando, conectado, error, porMes, recargar } = useVentas(meses)
  useEffect(() => { leerConfig('flex', FLEX_DEFAULT).then(setCfg) }, [])

  async function guardar(nuevo: ConfigFlex) {
    setCfg(nuevo)
    try { await guardarConfig('flex', nuevo); setMsg('Guardado ✓') } catch { setMsg('No se pudo guardar') }
    setTimeout(() => setMsg(''), 2500)
  }
  function asignar(ciudad: string, zonaId: string) {
    guardar({ zonas: cfg.zonas.map(z => ({ ...z, localidades: z.id === zonaId ? [...z.localidades, norm(ciudad)] : z.localidades.filter(l => norm(l) !== norm(ciudad)) })) })
  }

  // Un envio por paquete, sin cancelados, dentro del periodo (fecha argentina de la venta).
  const envios = useMemo(() => {
    const vistos = new Map<number, Venta>()
    for (const m of meses) for (const v of porMes[m] || []) {
      if (v.envioTipo !== 'Flex' || v.estado === 'cancelled' || !v.envioId || v.envioEstado === 'cancelled') continue
      const dia = iso(new Date(v.fecha))
      if (dia < a || dia > b) continue
      if (!vistos.has(v.envioId)) vistos.set(v.envioId, v)
    }
    return Array.from(vistos.values()).sort((x, y) => x.fecha.localeCompare(y.fecha))
  }, [porMes, meses, a, b])

  const resumen = useMemo(() => {
    const filas = cfg.zonas.map(z => ({ z, envios: [] as Venta[] }))
    const sinZona: Venta[] = []
    for (const v of envios) {
      const z = zonaDe(cfg, v.ciudad, v.provinciaId)
      if (z) filas.find(f => f.z.id === z.id)!.envios.push(v); else sinZona.push(v)
    }
    return { filas, sinZona }
  }, [envios, cfg])

  const totalCadete = resumen.filas.reduce((s, f) => s + f.envios.length * f.z.cadete, 0)
  const totalBonif = resumen.filas.reduce((s, f) => s + f.envios.length * f.z.bonif, 0)
  const ciudadesSinZona = Array.from(new Set(resumen.sinZona.map(v => v.ciudad || '(sin ciudad)')))

  return (
    <Pagina titulo="Envíos Flex" subtitulo="Cuántos envíos salieron, a qué zona, y cuánto le tenés que pagar al cadete. Se arma solo con las ventas Flex de Mercado Libre."
      acciones={<><button style={btn()} onClick={() => setEditar(!editar)}>{editar ? 'Listo' : 'Precios y zonas'}</button><button style={btn()} onClick={recargar}>Actualizar</button></>}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {PERIODOS.map(p => (
          <button key={p.id} onClick={() => setPeriodo(p.id)} style={{ ...btn(periodo === p.id ? 'primary' : 'default'), height: 36, borderRadius: 999 }}>{p.t}</button>
        ))}
        {periodo === 'rango' && <>
          <input type="date" value={desde} onChange={e => setDesde(e.target.value)} style={{ ...input, width: 160, height: 36 }} />
          <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} style={{ ...input, width: 160, height: 36 }} />
        </>}
      </div>

      {editar && (
        <Seccion titulo="Precios por zona" extra={<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{msg}</span><button style={btn('primary')} onClick={() => guardar(cfg)}>Guardar</button></div>}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
            {cfg.zonas.map((z, i) => (
              <div key={z.id} style={{ padding: 14, borderRadius: 12, background: 'var(--color-surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input style={{ ...input, fontWeight: 700 }} value={z.nombre} onChange={e => { const zs = [...cfg.zonas]; zs[i] = { ...z, nombre: e.target.value }; setCfg({ zonas: zs }) }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><span style={label}>Pago al cadete</span><input type="number" style={input} value={z.cadete} onChange={e => { const zs = [...cfg.zonas]; zs[i] = { ...z, cadete: Number(e.target.value) }; setCfg({ zonas: zs }) }} /></div>
                  <div><span style={label}>Bonificación ML</span><input type="number" style={input} value={z.bonif} onChange={e => { const zs = [...cfg.zonas]; zs[i] = { ...z, bonif: Number(e.target.value) }; setCfg({ zonas: zs }) }} /></div>
                </div>
                <div><span style={label}>Localidades (una por línea)</span>
                  <textarea style={{ ...input, height: 110, padding: 8, fontSize: 12 }} value={z.localidades.join('\n')} onChange={e => { const zs = [...cfg.zonas]; zs[i] = { ...z, localidades: e.target.value.split('\n') }; setCfg({ zonas: zs }) }} />
                </div>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '12px 0 0' }}>Pago al cadete provisorio: $4.500 en CABA y $1.000 más por zona, hasta que cargues los precios exactos. Bonificación de ML para productos de hasta $33.000 en AMBA.</p>
        </Seccion>
      )}

      {!conectado ? <SinConexion /> : error ? <Vacio>No se pudieron traer las ventas: {error}</Vacio> : cargando ? <Vacio>Trayendo envíos de Mercado Libre…</Vacio> : <>
        <Kpis>
          <Kpi titulo="Envíos Flex" valor={envios.length} detalle={`${a.split('-').reverse().slice(0, 2).join('/')} al ${b.split('-').reverse().slice(0, 2).join('/')}`} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
          <Kpi titulo="A pagarle al cadete" valor={$$(totalCadete)} detalle={resumen.sinZona.length ? `+ ${resumen.sinZona.length} sin zona asignada` : 'Todos con zona'} fondo="linear-gradient(135deg,#FFF4CC,#fff)" color={resumen.sinZona.length ? undefined : undefined} />
          <Kpi titulo="Bonifica Mercado Libre" valor={$$(totalBonif)} detalle="Estimado por zona" />
          <Kpi titulo="Te queda de Flex" valor={$$(totalBonif - totalCadete)} color={totalBonif - totalCadete < 0 ? 'var(--color-accent-red)' : 'var(--color-accent-green)'} detalle="Bonificación menos cadete" fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        </Kpis>

        <Seccion titulo="Por zona" pad={false}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ background: 'var(--color-surface-2)', color: 'var(--color-muted)', fontSize: 12, textAlign: 'right' }}>
              <th style={{ padding: '10px 20px', textAlign: 'left' }}>Zona</th><th style={{ padding: 10 }}>Envíos</th><th style={{ padding: 10 }}>Cadete c/u</th>
              <th style={{ padding: 10 }}>A pagar</th><th style={{ padding: 10 }}>Bonif. ML</th><th style={{ padding: '10px 20px' }}>Neto</th></tr></thead>
            <tbody>
              {resumen.filas.map(({ z, envios: es }) => (
                <tr key={z.id} style={{ borderTop: '1px solid var(--color-border)', textAlign: 'right' }}>
                  <td style={{ padding: '10px 20px', textAlign: 'left', fontWeight: 600 }}>{z.nombre}</td>
                  <td style={{ padding: 10, fontWeight: 700 }}>{es.length}</td>
                  <td style={{ padding: 10, color: 'var(--color-muted)' }}>{$$(z.cadete)}</td>
                  <td style={{ padding: 10, fontWeight: 700 }}>{$$(es.length * z.cadete)}</td>
                  <td style={{ padding: 10 }}>{$$(es.length * z.bonif)}</td>
                  <td style={{ padding: '10px 20px', color: z.bonif >= z.cadete ? 'var(--color-accent-green)' : 'var(--color-accent-red)' }}>{$$(es.length * (z.bonif - z.cadete))}</td>
                </tr>
              ))}
              <tr style={{ borderTop: '2px solid var(--color-border)', textAlign: 'right', fontWeight: 700 }}>
                <td style={{ padding: '12px 20px', textAlign: 'left' }}>Total</td><td style={{ padding: 10 }}>{envios.length - resumen.sinZona.length}</td><td />
                <td style={{ padding: 10 }}>{$$(totalCadete)}</td><td style={{ padding: 10 }}>{$$(totalBonif)}</td><td style={{ padding: '10px 20px' }}>{$$(totalBonif - totalCadete)}</td>
              </tr>
            </tbody>
          </table>
        </Seccion>

        {ciudadesSinZona.length > 0 && (
          <Seccion titulo="Localidades sin zona" extra={<Pill tono="amarillo">{resumen.sinZona.length} envíos</Pill>}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ciudadesSinZona.map(c => (
                <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ flex: 1, fontWeight: 600 }}>{c} <span style={{ fontWeight: 400, color: 'var(--color-muted)' }}>· {resumen.sinZona.filter(v => (v.ciudad || '(sin ciudad)') === c).length} envíos</span></span>
                  <select defaultValue="" onChange={e => e.target.value && asignar(c, e.target.value)} style={{ ...input, width: 200, height: 36 }}>
                    <option value="">Asignar a zona…</option>{cfg.zonas.map(z => <option key={z.id} value={z.id}>{z.nombre}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </Seccion>
        )}

        <Seccion titulo="Detalle de envíos" pad={false}>
          {envios.length === 0 ? <div style={{ padding: 20, color: 'var(--color-muted)' }}>No hubo envíos Flex en este período.</div> : envios.map(v => {
            const z = zonaDe(cfg, v.ciudad, v.provinciaId)
            const n = String(v.envioId)
            return (
              <div key={v.envioId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderTop: '1px solid var(--color-border)', fontSize: 14 }}>
                <span style={{ width: 90, color: 'var(--color-muted)' }}>{new Date(v.fecha).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
                <span style={{ fontFamily: 'ui-monospace, monospace', width: 130 }}>{n.slice(0, -5)}<b>{n.slice(-5)}</b></span>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.items.map(i => `${i.cantidad}× ${i.titulo}`).join(', ')}</span>
                <span style={{ width: 170, textAlign: 'right' }}>{v.ciudad || '—'}</span>
                {z ? <Pill tono="azul">{z.nombre}</Pill> : <Pill tono="amarillo">Sin zona</Pill>}
              </div>
            )
          })}
        </Seccion>
      </>}
    </Pagina>
  )
}
