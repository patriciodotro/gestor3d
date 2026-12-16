'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { zipSync } from 'fflate'
import { supabase } from '@/lib/supabase'
import { colorHex } from '@/lib/colores'
import { armarMuestra, a3mf, nombreArchivo, vistaPrevia, type DatosMuestra } from '@/lib/muestra'
import { Pagina, Kpis, Kpi, Seccion, Pill, Vacio, btn, input, label, card } from '../ui'

type Fil = { marca: string; material: string; tipo: string; color: string; estante?: string; posicion?: string }
type Muestra = { id: string; marca: string; material: string; acabado: string; color: string; hecha: boolean; fecha_hecha?: string | null; notas?: string | null }
type Item = DatosMuestra & { clave: string; rollos: number; muestra?: Muestra; ver: { color: string; material: string; tipo: string; marca: string }; lugares: string[] }

const norm = (s: string) => (s || '').trim().toUpperCase()
const claveDe = (d: DatosMuestra) => [d.marca, d.material, d.acabado, d.color].map(norm).join('|')
// "Normal" y "Basic" no se escriben en la muestra; el resto del tipo va como acabado (MATTE, SILK, LITE...).
const acabadoDe = (tipo: string) => (/^(normal|basic|estandar|est[aá]ndar)?$/i.test((tipo || '').trim()) ? '' : norm(tipo))

// Motor de geometria y fuente, cargados una sola vez en el navegador.
let motor: Promise<{ M: any; font: any }> | null = null
function cargarMotor() {
  if (!motor) motor = (async () => {
    // manifold se carga desde /public (sin pasar por el empaquetador) junto con su .wasm.
    const [{ default: Module }, opentype, buf] = await Promise.all([
      import(/* webpackIgnore: true */ '/manifold.js' as any),
      import('opentype.js'),
      fetch('/fonts/LiberationSansNarrow-Bold.ttf').then(r => r.arrayBuffer()),
    ])
    const M: any = await (Module as any)({ locateFile: () => '/manifold.wasm' })
    M.setup()
    return { M, font: (opentype as any).parse(buf) }
  })()
  return motor
}

function descargar(nombre: string, datos: Uint8Array) {
  const url = URL.createObjectURL(new Blob([datos], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' }))
  const a = document.createElement('a'); a.href = url; a.download = nombre; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// Vista desde arriba: cada nivel de altura con un tono, el texto en relieve mas claro.
const TONOS = ['#2a2a2a', '#3b3b3b', '#4c4c4c', '#5d5d5d', '#6f6f6f', '#b5b5b5', '#d9d9d9']
function Vista({ capas }: { capas: { z: number; polys: number[][][] }[] | null }) {
  if (!capas) return <div style={{ aspectRatio: '75 / 35', borderRadius: 14, background: 'var(--color-surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted)', fontSize: 13 }}>Armando la muestra…</div>
  return (
    <svg viewBox="-38 -18 76 36" style={{ width: '100%', display: 'block', background: 'var(--color-surface-2)', borderRadius: 14 }}>
      <g transform="scale(1,-1)">
        {capas.map((c, i) => (
          <path key={i} fillRule="evenodd" fill={TONOS[i]} d={c.polys.map(p => 'M' + p.map(q => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join('L') + 'Z').join('')} />
        ))}
      </g>
    </svg>
  )
}

export default function Muestras() {
  const [fils, setFils] = useState<Fil[]>([])
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [error, setError] = useState('')
  const [form, setForm] = useState<DatosMuestra>({ marca: 'GST3D', material: 'PLA', acabado: 'MATTE', color: 'VERDE MILITAR' })
  const [capas, setCapas] = useState<any>(null)
  const [ocupado, setOcupado] = useState('')
  const [verHechas, setVerHechas] = useState(false)
  const turno = useRef(0)

  async function cargar() {
    const [f, m] = await Promise.all([
      supabase.from('filamentos').select('marca, material, tipo, color, estante, posicion'),
      fetch('/api/muestras', { cache: 'no-store' }).then(r => r.json()),
    ])
    setFils((f.data || []) as Fil[])
    if (m.error) setError(m.error.includes('muestras') ? 'Falta crear la tabla de muestras en Supabase.' : m.error); else setMuestras(m.muestras)
  }
  useEffect(() => { cargar(); cargarMotor() }, [])

  // Vista previa en vivo (con una pequena espera mientras se escribe).
  useEffect(() => {
    const yo = ++turno.current
    setCapas(null)
    const t = setTimeout(async () => {
      const ctx = await cargarMotor()
      if (yo !== turno.current) return
      const pieza = armarMuestra(ctx, form)
      setCapas(vistaPrevia(pieza))
      pieza.delete?.()
    }, 350)
    return () => clearTimeout(t)
  }, [form])

  // Lista: cada combinacion de los filamentos que tenes, mas las que agregaste a mano.
  const items = useMemo<Item[]>(() => {
    const m = new Map<string, Item>()
    for (const f of fils) {
      const d = { marca: norm(f.marca), material: norm(f.material), acabado: acabadoDe(f.tipo), color: norm(f.color) }
      const k = claveDe(d)
      const it = m.get(k) || { ...d, clave: k, rollos: 0, ver: { color: f.color, material: f.material, tipo: f.tipo, marca: f.marca }, lugares: [] }
      it.rollos++
      if (f.posicion || f.estante) it.lugares.push([f.posicion, f.estante].filter(Boolean).join(' '))
      m.set(k, it)
    }
    for (const mu of muestras) {
      const d = { marca: norm(mu.marca), material: norm(mu.material), acabado: norm(mu.acabado), color: norm(mu.color) }
      const k = claveDe(d)
      m.set(k, { ...(m.get(k) || { ...d, clave: k, rollos: 0, ver: { color: mu.color, material: mu.material, tipo: mu.acabado, marca: mu.marca }, lugares: [] }), muestra: mu })
    }
    return Array.from(m.values()).sort((a, b) => (a.color + a.material + a.acabado + a.marca).localeCompare(b.color + b.material + b.acabado + b.marca))
  }, [fils, muestras])
  const faltan = items.filter(i => !i.muestra?.hecha)
  const hechas = items.filter(i => i.muestra?.hecha)
  const lista = verHechas ? items : faltan

  async function marcar(d: DatosMuestra, hecha: boolean) {
    const r = await fetch('/api/muestras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, hecha }) })
    const j = await r.json()
    if (j.error) { setError(j.error); return }
    cargar()
  }
  async function agregar() {
    if (!form.color.trim()) return
    await fetch('/api/muestras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, hecha: false }) })
    cargar()
  }
  async function quitar(mu: Muestra) {
    if (!confirm(`¿Quitar ${mu.color} de la lista?`)) return
    await fetch(`/api/muestras?id=${mu.id}`, { method: 'DELETE' }); cargar()
  }

  async function bajar(d: DatosMuestra) {
    setOcupado('uno')
    const ctx = await cargarMotor()
    const p = armarMuestra(ctx, d)
    descargar(nombreArchivo(d), a3mf(p, d)); p.delete?.()
    setOcupado('')
  }
  async function bajarTodas() {
    if (!faltan.length) return
    setOcupado('todas')
    const ctx = await cargarMotor()
    const archivos: Record<string, Uint8Array> = {}
    for (const it of faltan) { const p = armarMuestra(ctx, it); archivos[nombreArchivo(it)] = a3mf(p, it); p.delete?.() }
    descargar('Muestras_que_faltan.zip', zipSync(archivos, { level: 0 }))
    setOcupado('')
  }

  const cambiar = (k: keyof DatosMuestra, v: string) => setForm({ ...form, [k]: v.toUpperCase() })
  const actual = items.find(i => i.clave === claveDe(form))

  return (
    <Pagina titulo="Muestras de filamento" subtitulo="Qué muestras te faltan imprimir y el generador para bajar cada una lista para Bambu Studio. Cuando cargás un filamento nuevo en Filamentos, aparece solo en la lista de pendientes."
      acciones={<button style={btn()} onClick={bajarTodas} disabled={!faltan.length || !!ocupado}>{ocupado === 'todas' ? 'Armando…' : `Descargar los ${faltan.length} archivos juntos (.zip)`}</button>}>
      {error && <div style={{ ...card, padding: '12px 16px', background: 'var(--color-accent-red-bg)', color: 'var(--color-accent-red)' }}>{error}</div>}
      <Kpis>
        <Kpi titulo="Faltan imprimir" valor={faltan.length} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
        <Kpi titulo="Ya impresas" valor={hechas.length} fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        <Kpi titulo="Filamentos distintos" valor={items.length} detalle="Marca, material, acabado y color" />
      </Kpis>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) minmax(320px, 1fr)', gap: 20, alignItems: 'start' }}>
        <Seccion titulo="Generador">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <span style={label}>Elegí un filamento que falta y se completan los datos (después los podés corregir)</span>
              <select style={{ ...input, fontWeight: 600 }} value={faltan.some(i => i.clave === claveDe(form)) ? claveDe(form) : ''}
                onChange={e => { const it = faltan.find(i => i.clave === e.target.value); if (it) setForm({ marca: it.marca, material: it.material, acabado: it.acabado, color: it.color }) }}>
                <option value="">{faltan.length ? `Filamentos sin muestra (${faltan.length})…` : 'No falta ninguna muestra'}</option>
                {faltan.map(it => <option key={it.clave} value={it.clave}>{it.ver.color} · {`${it.ver.material} ${it.ver.tipo || ''}`.trim()} · {it.ver.marca}</option>)}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div><span style={label}>Marca (arriba a la derecha)</span><input style={input} value={form.marca} onChange={e => cambiar('marca', e.target.value)} /></div>
              <div><span style={label}>Material (en la caja)</span><input style={input} value={form.material} onChange={e => cambiar('material', e.target.value)} /></div>
              <div><span style={label}>Acabado (izquierda)</span><input style={input} value={form.acabado} onChange={e => cambiar('acabado', e.target.value)} placeholder="MATTE, SILK…" /></div>
              <div><span style={label}>Color (derecha)</span><input style={input} value={form.color} onChange={e => cambiar('color', e.target.value)} /></div>
            </div>
            <Vista capas={capas} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button style={btn('primary')} onClick={() => bajar(form)} disabled={!!ocupado}>{ocupado === 'uno' ? 'Armando…' : 'Descargar 3MF'}</button>
              {actual?.muestra?.hecha
                ? <button style={btn()} onClick={() => marcar(form, false)}>Desmarcar impresa</button>
                : <button style={btn('accent')} onClick={() => marcar(form, true)}>Marcar como impresa</button>}
              {!actual && <button style={btn()} onClick={agregar}>Agregar a la lista</button>}
              <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{nombreArchivo(form)}</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: 0 }}>Mismas medidas que la muestra de MakerWorld: 75 × 35 × 2 mm, escalones de 0,2 a 1 mm y texto en relieve de 0,6 mm. Si un texto es muy largo, se angosta solo para entrar.</p>
          </div>
        </Seccion>

        <Seccion titulo={verHechas ? 'Todas las muestras' : 'Las que faltan'} pad={false} extra={
          <label style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
            <input type="checkbox" checked={verHechas} onChange={e => setVerHechas(e.target.checked)} /> Ver también las impresas
          </label>}>
          {lista.length === 0 ? <div style={{ padding: 20, color: 'var(--color-muted)' }}>{items.length ? '¡Tenés todas las muestras impresas!' : 'Cargando…'}</div> : lista.map((it, k) => (
            <div key={it.clave} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderTop: k ? '1px solid var(--color-border)' : 'none', background: it.clave === claveDe(form) ? 'var(--color-brand-light)' : undefined }}>
              <input type="checkbox" checked={!!it.muestra?.hecha} onChange={e => marcar(it, e.target.checked)} style={{ width: 18, height: 18, flexShrink: 0 }} aria-label="Impresa" />
              <span style={{ width: 30, height: 30, borderRadius: 99, flexShrink: 0, background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,.45), transparent 45%), ${colorHex(it.ver.color)}`, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.08)' }} />
              <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setForm({ marca: it.marca, material: it.material, acabado: it.acabado, color: it.color })}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{it.ver.color}</div>
                <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{[`${it.ver.material} ${it.ver.tipo || ''}`.trim(), it.ver.marca].filter(Boolean).join(' · ')}{it.rollos ? ` · ${it.rollos} bobina${it.rollos > 1 ? 's' : ''}${it.lugares.length ? ` (${it.lugares.join(', ')})` : ''}` : ' · agregada a mano'}</div>
              </div>
              {it.muestra?.hecha && <Pill tono="verde">Impresa</Pill>}
              <button style={{ ...btn(), height: 32, padding: '0 10px' }} onClick={() => bajar(it)} disabled={!!ocupado} title="Descargar 3MF">3MF</button>
              {it.muestra && !it.rollos && <button onClick={() => quitar(it.muestra!)} style={{ border: 'none', background: 'none', color: 'var(--color-accent-red)', cursor: 'pointer', fontSize: 12 }}>Quitar</button>}
            </div>
          ))}
        </Seccion>
      </div>
    </Pagina>
  )
}
