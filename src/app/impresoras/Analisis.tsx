'use client'
// Analisis historico de impresiones y filamento, con el historial de Bambu Lab.
import { useMemo, useState } from 'react'
import type { EstadoBambu } from '@/lib/bambu'
import { Seccion, Kpis, Kpi, input, num } from '../ui'

type Hist = NonNullable<EstadoBambu['historial']>[number]
type Escala = 'dia' | 'semana' | 'mes'

const COLORES_IMP = ['#2563EB', '#F2B705', '#16A34A', '#8B5CF6', '#EA580C', '#0891B2']

function clave(d: Date, e: Escala) {
  if (e === 'mes') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  if (e === 'semana') { const l = new Date(d); l.setHours(0, 0, 0, 0); l.setDate(l.getDate() - ((l.getDay() + 6) % 7)); return l.toISOString().slice(0, 10) }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function periodos(e: Escala, n: number) {
  const out: string[] = []; const h = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(h)
    if (e === 'mes') d.setMonth(h.getMonth() - i, 1)
    else d.setDate(h.getDate() - (e === 'semana' ? i * 7 : i))
    out.push(clave(d, e))
  }
  return Array.from(new Set(out))
}
function etiqueta(k: string, e: Escala) {
  if (e === 'mes') return new Date(k + '-15').toLocaleDateString('es-AR', { month: 'short', year: '2-digit' })
  const d = new Date(k + 'T12:00:00')
  return e === 'semana' ? `${d.getDate()}/${d.getMonth() + 1}` : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })
}

export default function Analisis({ historial, impresoras }: { historial: Hist[]; impresoras: NonNullable<EstadoBambu['impresoras']> }) {
  const [escala, setEscala] = useState<Escala>('dia')
  const [metrica, setMetrica] = useState<'impresiones' | 'horas' | 'kg'>('impresiones')
  const cant = escala === 'dia' ? 30 : escala === 'semana' ? 16 : 12
  const desde = historial.length ? historial[historial.length - 1].inicio : null

  const serie = useMemo(() => {
    const ks = periodos(escala, cant)
    const m = new Map(ks.map(k => [k, { ok: 0, fallas: 0, horas: 0, gramos: 0, porImp: {} as Record<string, number> }]))
    for (const h of historial) {
      const v = m.get(clave(new Date(h.inicio), escala)); if (!v) continue
      if (h.ok) v.ok++; else v.fallas++
      v.horas += h.segs / 3600; v.gramos += h.gramos
      v.porImp[h.dev] = (v.porImp[h.dev] || 0) + (metrica === 'impresiones' ? 1 : metrica === 'horas' ? h.segs / 3600 : h.gramos / 1000)
    }
    return ks.map(k => ({ k, ...m.get(k)! }))
  }, [historial, escala, cant, metrica])

  const valor = (p: typeof serie[number]) => (metrica === 'impresiones' ? p.ok + p.fallas : metrica === 'horas' ? p.horas : p.gramos / 1000)
  const max = Math.max(1e-9, ...serie.map(valor))

  // Resumen de los ultimos 30 dias contra los 30 anteriores.
  const r = useMemo(() => {
    const ahora = Date.now(), d30 = ahora - 30 * 864e5, d60 = ahora - 60 * 864e5
    const a = historial.filter(h => new Date(h.inicio).getTime() >= d30)
    const b = historial.filter(h => { const t = new Date(h.inicio).getTime(); return t >= d60 && t < d30 })
    const horasA = a.reduce((s, h) => s + h.segs, 0) / 3600
    const porDia = new Map<string, number>()
    a.forEach(h => porDia.set(clave(new Date(h.inicio), 'dia'), (porDia.get(clave(new Date(h.inicio), 'dia')) || 0) + 1))
    const mejor = Array.from(porDia.entries()).sort((x, y) => y[1] - x[1])[0]
    return {
      imp30: a.length, imp60: b.length, porDia: a.length / 30, horasA,
      uso: impresoras.length ? (horasA / (impresoras.length * 30 * 24)) * 100 : 0,
      fallas: a.length ? (a.filter(h => !h.ok).length / a.length) * 100 : 0,
      fallasAntes: b.length ? (b.filter(h => !h.ok).length / b.length) * 100 : 0,
      kg: a.reduce((s, h) => s + h.gramos, 0) / 1000, kgAntes: b.reduce((s, h) => s + h.gramos, 0) / 1000,
      mejor,
    }
  }, [historial, impresoras.length])

  // Filamento: por color y por tipo (ultimos 90 dias) y kg por mes (12 meses).
  const fil = useMemo(() => {
    const d90 = Date.now() - 90 * 864e5
    const col = new Map<string, { color: string; tipo: string; g: number }>(), tipo = new Map<string, number>()
    for (const h of historial) {
      if (new Date(h.inicio).getTime() < d90) continue
      for (const c of h.colores) {
        const k = c.color + c.tipo
        const v = col.get(k) || { color: c.color, tipo: c.tipo, g: 0 }; v.g += c.gramos; col.set(k, v)
        tipo.set(c.tipo || 'Otro', (tipo.get(c.tipo || 'Otro') || 0) + c.gramos)
      }
    }
    const meses = periodos('mes', 12).map(k => ({ k, g: historial.filter(h => clave(new Date(h.inicio), 'mes') === k).reduce((s, h) => s + h.gramos, 0) }))
    return { colores: Array.from(col.values()).sort((a, b) => b.g - a.g), tipos: Array.from(tipo.entries()).sort((a, b) => b[1] - a[1]), meses }
  }, [historial])
  const totColores = fil.colores.reduce((s, c) => s + c.g, 0) || 1
  const maxMes = Math.max(1, ...fil.meses.map(m => m.g))

  // Por impresora (ultimos 30 dias).
  const porImp = impresoras.map((i, k) => {
    const a = historial.filter(h => h.dev === i.id && new Date(h.inicio).getTime() >= Date.now() - 30 * 864e5)
    return { i, color: COLORES_IMP[k % COLORES_IMP.length], n: a.length, horas: a.reduce((s, h) => s + h.segs, 0) / 3600, fallas: a.filter(h => !h.ok).length }
  })
  const maxHorasImp = Math.max(1, ...porImp.map(p => p.horas))
  const variacion = (a: number, b: number) => (b ? `${a >= b ? '+' : ''}${num(((a - b) / b) * 100)}% vs. 30 días antes` : 'sin datos previos')

  const tab = (activo: boolean): React.CSSProperties => ({ height: 32, padding: '0 12px', borderRadius: 999, border: activo ? 'none' : '1px solid var(--color-border)', background: activo ? 'var(--color-brand)' : 'var(--color-surface)', color: activo ? '#fff' : 'var(--color-text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' })

  if (!historial.length) return null
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Análisis histórico</h2>
        <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{historial.length} impresiones registradas desde el {desde ? new Date(desde).toLocaleDateString('es-AR') : '—'}</span>
      </div>
      <Kpis>
        <Kpi titulo="Impresiones por día" valor={num(r.porDia, 1)} detalle={`${r.imp30} en 30 días · ${variacion(r.imp30, r.imp60)}`} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
        <Kpi titulo="Uso de la granja" valor={`${num(r.uso)}%`} detalle={`${num(r.horasA)} h de ${impresoras.length * 30 * 24} posibles en 30 días`} fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        <Kpi titulo="Fallas" valor={`${num(r.fallas, 1)}%`} color={r.fallas > r.fallasAntes ? 'var(--color-accent-red)' : 'var(--color-accent-green)'} detalle={r.imp60 ? `antes ${num(r.fallasAntes, 1)}%` : 'sin datos previos'} />
        <Kpi titulo="Filamento 30 días" valor={`${num(r.kg, 1)} kg`} detalle={variacion(r.kg, r.kgAntes)} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
      </Kpis>

      <Seccion titulo="Evolución" extra={
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['dia', 'semana', 'mes'] as Escala[]).map(e => <button key={e} style={tab(escala === e)} onClick={() => setEscala(e)}>{e === 'dia' ? 'Por día' : e === 'semana' ? 'Por semana' : 'Por mes'}</button>)}
          <select value={metrica} onChange={e => setMetrica(e.target.value as any)} style={{ ...input, height: 32, width: 150, fontSize: 12 }}>
            <option value="impresiones">Impresiones</option><option value="horas">Horas de impresión</option><option value="kg">Kg de filamento</option>
          </select>
        </div>}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${serie.length}, 1fr)`, gap: escala === 'dia' ? 3 : 8, alignItems: 'end', height: 200 }}>
          {serie.map(p => {
            const v = valor(p)
            return (
              <div key={p.k} title={`${etiqueta(p.k, escala)}: ${p.ok + p.fallas} impresiones (${p.fallas} fallas) · ${num(p.horas, 1)} h · ${num(p.gramos / 1000, 2)} kg`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 }}>
                {escala !== 'dia' && v > 0 && <span style={{ fontSize: 10, fontWeight: 600 }}>{metrica === 'impresiones' ? v : num(v, metrica === 'kg' ? 1 : 0)}</span>}
                <div style={{ width: '100%', maxWidth: 40, height: `${(v / max) * 160}px`, minHeight: v ? 2 : 0, display: 'flex', flexDirection: 'column-reverse', borderRadius: '4px 4px 1px 1px', overflow: 'hidden' }}>
                  {impresoras.map((i, k) => { const x = p.porImp[i.id] || 0; return x ? <div key={i.id} style={{ height: `${(x / (v || 1)) * 100}%`, background: COLORES_IMP[k % COLORES_IMP.length] }} /> : null })}
                </div>
                <span style={{ fontSize: 10, color: 'var(--color-muted)', whiteSpace: 'nowrap' }}>{escala === 'dia' && serie.indexOf(p) % 3 !== 0 ? '' : etiqueta(p.k, escala)}</span>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: 'var(--color-muted)', marginTop: 12 }}>
          {impresoras.map((i, k) => <span key={i.id}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: COLORES_IMP[k % COLORES_IMP.length], marginRight: 5 }} />{i.nombre}</span>)}
        </div>
        {r.mejor && <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '10px 0 0' }}>Mejor día de los últimos 30: {new Date(r.mejor[0] + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}, con {r.mejor[1]} impresiones.</p>}
      </Seccion>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'start' }}>
        <Seccion titulo="Filamento por mes">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 6, alignItems: 'end', height: 150 }}>
            {fil.meses.map(m => (
              <div key={m.k} title={`${etiqueta(m.k, 'mes')}: ${num(m.g / 1000, 2)} kg`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 }}>
                {m.g > 0 && <span style={{ fontSize: 10, fontWeight: 600 }}>{num(m.g / 1000, 1)}</span>}
                <div style={{ width: '100%', maxWidth: 30, height: `${(m.g / maxMes) * 110}px`, minHeight: m.g ? 2 : 0, background: '#F2B705', borderRadius: '4px 4px 1px 1px' }} />
                <span style={{ fontSize: 10, color: 'var(--color-muted)' }}>{new Date(m.k + '-15').toLocaleDateString('es-AR', { month: 'narrow' })}</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {fil.tipos.slice(0, 5).map(([t, g]) => <span key={t} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: 'var(--color-surface-2)' }}>{t}: <b>{num(g / 1000, 1)} kg</b> (90 d)</span>)}
          </div>
        </Seccion>

        <Seccion titulo="Colores más usados (90 días)">
          <div style={{ display: 'flex', height: 22, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--color-border)', marginBottom: 12 }}>
            {fil.colores.slice(0, 12).map((c, k) => <div key={k} title={`${c.tipo} #${c.color}: ${num(c.g / 1000, 2)} kg`} style={{ width: `${(c.g / totColores) * 100}%`, background: '#' + (c.color || 'ccc') }} />)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {fil.colores.slice(0, 8).map((c, k) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                <span style={{ width: 16, height: 16, borderRadius: 4, background: '#' + (c.color || 'ccc'), border: '1px solid var(--color-border)', flexShrink: 0 }} />
                <span style={{ width: 100 }}>{c.tipo} <span style={{ color: 'var(--color-muted)', fontSize: 11 }}>#{c.color}</span></span>
                <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--color-surface-hover)' }}><div style={{ height: '100%', width: `${(c.g / fil.colores[0].g) * 100}%`, background: '#57534E', borderRadius: 99 }} /></div>
                <b style={{ width: 62, textAlign: 'right' }}>{c.g >= 1000 ? `${num(c.g / 1000, 2)} kg` : `${Math.round(c.g)} g`}</b>
              </div>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Por impresora (30 días)">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {porImp.map(p => (
              <div key={p.i.id} style={{ fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{p.i.nombre}</span>
                  <span style={{ color: 'var(--color-muted)' }}>{p.n} imp. · {num(p.horas)} h · {p.n ? num((p.fallas / p.n) * 100) : 0}% fallas</span>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: 'var(--color-surface-hover)' }}><div style={{ height: '100%', width: `${(p.horas / maxHorasImp) * 100}%`, background: p.color, borderRadius: 99 }} /></div>
              </div>
            ))}
          </div>
        </Seccion>
      </div>
    </section>
  )
}
