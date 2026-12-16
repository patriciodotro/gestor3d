'use client'
import { useEffect, useMemo, useState } from 'react'
import { Pagina, Kpis, Kpi, Seccion, Barra, Pill, btn, input, label, $$, num, leerConfig, guardarConfig } from '../ui'

// Topes anuales vigentes desde agosto 2026 (proxima actualizacion: febrero 2027). Editables.
const TOPES_2026: Record<string, number> = {
  A: 12009410.45, B: 17595182.74, C: 24670494.31, D: 30628651.43, E: 36028231.33, F: 45151659.41,
  G: 53995798.87, H: 81924660.37, I: 91699761.9, J: 105012519.2, K: 126610838.75,
}
type Cfg = { categoria: string; topes: Record<string, number>; vigencia: string; manual: Record<string, number> }
const DEF: Cfg = { categoria: 'A', topes: TOPES_2026, vigencia: 'agosto 2026 a enero 2027', manual: {} }

const ultimos12 = () => {
  const out: string[] = []
  const d = new Date(); d.setDate(1)
  for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`) }
  return out
}
const nombreMes = (ym: string) => new Date(ym + '-15').toLocaleDateString('es-AR', { month: 'short', year: '2-digit' })
const pnum = (v: any) => { if (v == null || v === '') return 0; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n }

export default function Monotributo() {
  const [cfg, setCfg] = useState<Cfg>(DEF)
  const [arca, setArca] = useState<Record<string, number>>({})
  const [editar, setEditar] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    leerConfig('monotributo', DEF).then(setCfg)
    fetch('/api/cm', { cache: 'no-store' }).then(r => r.json()).then(j => {
      const m: Record<string, number> = {}
      for (const d of j.docs || j || []) { const id = d.id || ''; if (/^p\d{4}-\d{2}$/.test(id) && d.data?.arca != null && d.data.arca !== '') m[id.slice(1)] = pnum(d.data.arca) }
      setArca(m)
    }).catch(() => {})
  }, [])

  async function guardar(nuevo: Cfg) {
    setCfg(nuevo)
    try { await guardarConfig('monotributo', nuevo); setMsg('Guardado ✓') } catch { setMsg('No se pudo guardar') }
    setTimeout(() => setMsg(''), 2500)
  }

  const meses = ultimos12()
  const valorMes = (ym: string) => (cfg.manual[ym] != null ? cfg.manual[ym] : arca[ym] || 0)
  const total = meses.reduce((s, m) => s + valorMes(m), 0)
  const cats = Object.keys(cfg.topes).sort()
  const tope = cfg.topes[cfg.categoria] || 0
  const pct = tope ? (total / tope) * 100 : 0
  const corresponde = cats.find(k => total <= cfg.topes[k]) || 'Excede K'
  const conDatos = meses.filter(m => valorMes(m) > 0)
  const promedio = conDatos.length ? conDatos.reduce((s, m) => s + valorMes(m), 0) / conDatos.length : 0
  const mesesHastaTope = promedio > 0 ? Math.max(0, (tope - total) / promedio) : null
  const max = Math.max(1, ...meses.map(valorMes))
  const siguiente = cats[cats.indexOf(cfg.categoria) + 1]

  const aviso = useMemo(() => {
    if (corresponde !== cfg.categoria && cats.indexOf(corresponde) > cats.indexOf(cfg.categoria)) return { tono: 'rojo', t: `Con lo facturado en 12 meses ya te corresponde la categoría ${corresponde}. Revisalo en la próxima recategorización (enero/febrero y julio/agosto).` }
    if (pct >= 85) return { tono: 'amarillo', t: `Estás al ${num(pct, 1)}% del tope de la ${cfg.categoria}. A este ritmo te pasás en unos ${num(mesesHastaTope || 0, 1)} meses.` }
    return { tono: 'verde', t: `Vas bien: usaste el ${num(pct, 1)}% del tope de la categoría ${cfg.categoria}.` }
  }, [corresponde, cfg.categoria, pct, mesesHastaTope])

  return (
    <Pagina titulo="Monotributo" subtitulo="Lo facturado en los últimos 12 meses contra el tope de tu categoría. Toma la facturación de ARCA que cargás en Impuestos, mes por mes."
      acciones={<button style={btn()} onClick={() => setEditar(!editar)}>{editar ? 'Listo' : 'Editar topes y meses'}</button>}>
      <div style={{ padding: '14px 18px', borderRadius: 14, fontWeight: 600, background: `var(--color-accent-${aviso.tono === 'rojo' ? 'red' : aviso.tono === 'amarillo' ? 'yellow' : 'green'}-bg)`, color: `var(--color-accent-${aviso.tono === 'rojo' ? 'red' : aviso.tono === 'amarillo' ? 'yellow' : 'green'})` }}>{aviso.t}</div>
      <Kpis>
        <Kpi titulo="Facturado 12 meses" valor={$$(total)} detalle={`${conDatos.length} meses con datos`} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
        <Kpi titulo={`Tope categoría ${cfg.categoria}`} valor={$$(tope)} detalle={`Vigente ${cfg.vigencia}`} />
        <Kpi titulo="Margen hasta el tope" valor={$$(Math.max(0, tope - total))} detalle={mesesHastaTope != null ? `≈ ${num(mesesHastaTope, 1)} meses al ritmo actual` : 'Sin datos'} fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        <Kpi titulo="Categoría que corresponde" valor={corresponde} detalle={siguiente ? `Siguiente: ${siguiente} hasta ${$$(cfg.topes[siguiente])}` : ''} fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
      </Kpis>

      <Seccion titulo="Uso del tope" extra={
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>Tu categoría
          <select value={cfg.categoria} onChange={e => guardar({ ...cfg, categoria: e.target.value })} style={{ ...input, width: 80, height: 34 }}>{cats.map(k => <option key={k}>{k}</option>)}</select>
          <span style={{ color: 'var(--color-muted)' }}>{msg}</span>
        </label>}>
        <Barra pct={pct} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--color-muted)', marginTop: 6 }}><span>{num(pct, 1)}% usado</span><span>{$$(tope)}</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 6, alignItems: 'end', height: 160, marginTop: 20 }}>
          {meses.map(m => {
            const v = valorMes(m)
            return (
              <div key={m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }} title={`${nombreMes(m)}: ${$$(v)}`}>
                <div style={{ width: '100%', maxWidth: 34, height: `${(v / max) * 120}px`, minHeight: v ? 3 : 0, borderRadius: '6px 6px 2px 2px', background: cfg.manual[m] != null ? '#8B5CF6' : 'var(--color-accent)' }} />
                <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>{nombreMes(m)}</span>
              </div>
            )
          })}
        </div>
        {conDatos.length < 12 && <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '12px 0 0' }}>Hay meses sin facturación cargada. Completalos en Impuestos (campo “Facturado en ARCA”) o a mano con “Editar topes y meses”; si no, el total queda por debajo de lo real.</p>}
      </Seccion>

      {editar && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          <Seccion titulo="Facturación por mes">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {meses.map(m => (
                <div key={m}>
                  <span style={label}>{nombreMes(m)} {arca[m] != null && cfg.manual[m] == null ? <Pill tono="verde">de Impuestos</Pill> : null}</span>
                  <input type="number" style={input} placeholder={arca[m] != null ? String(arca[m]) : '0'} value={cfg.manual[m] ?? ''}
                    onChange={e => { const manual = { ...cfg.manual }; if (e.target.value === '') delete manual[m]; else manual[m] = Number(e.target.value); setCfg({ ...cfg, manual }) }} />
                </div>
              ))}
            </div>
            <button style={{ ...btn('primary'), marginTop: 14 }} onClick={() => guardar(cfg)}>Guardar meses</button>
          </Seccion>
          <Seccion titulo="Topes por categoría">
            <div><span style={label}>Vigencia</span><input style={input} value={cfg.vigencia} onChange={e => setCfg({ ...cfg, vigencia: e.target.value })} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              {cats.map(k => (
                <div key={k}><span style={label}>Categoría {k}</span><input type="number" style={input} value={cfg.topes[k]} onChange={e => setCfg({ ...cfg, topes: { ...cfg.topes, [k]: Number(e.target.value) } })} /></div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button style={btn('primary')} onClick={() => guardar(cfg)}>Guardar topes</button>
              <button style={btn()} onClick={() => setCfg({ ...cfg, topes: TOPES_2026, vigencia: DEF.vigencia })}>Restaurar agosto 2026</button>
            </div>
          </Seccion>
        </div>
      )}
      <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: 0 }}>ARCA actualiza los topes dos veces por año; los de esta página rigen de agosto 2026 a enero 2027. Es una guía: la recategorización la confirmás en el portal de ARCA.</p>
    </Pagina>
  )
}
