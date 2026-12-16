'use client'
import Link from 'next/link'
import { useHoy, agrupar, marcarEtiquetado, PillTipo, hora, card, btnPrim } from '../mlUi'

export default function Armado() {
  const { datos, setDatos, cargando } = useHoy()
  const envios = datos?.envios || []
  const grupos = agrupar(envios)
  const hechos = envios.filter(e => e.etiquetado).length
  const pct = envios.length ? Math.round((hechos / envios.length) * 100) : 0
  const orden = grupos.flatMap(g => g.lista.map(e => e.shipmentId))

  const alternar = (id: number, valor: boolean) => {
    if (!datos?.envios) return
    setDatos({ ...datos, envios: datos.envios.map(e => (e.shipmentId === id ? { ...e, etiquetado: valor } : e)) })
    marcarEtiquetado(id, valor)
  }

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Link href="/" style={{ fontSize: 14, color: 'var(--color-muted)', textDecoration: 'none' }}>← Volver a Hoy</Link>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>Armado y etiquetado</h1>
          <p style={{ margin: '4px 0 0', color: '#3F3D38', maxWidth: 640 }}>
            Las etiquetas salen en el mismo orden que esta lista. En cada etiqueta buscá los 5 números en negrita de &quot;Envío&quot; y tildalo acá.
          </p>
        </div>
        {envios.length > 0 && (
          <a href={`/api/ml/etiquetas?ids=${orden.join(',')}`} target="_blank" rel="noreferrer" style={btnPrim}>Imprimir etiquetas en este orden</a>
        )}
      </header>

      {cargando && !datos && <div style={{ color: 'var(--color-muted)' }}>Cargando…</div>}
      {datos && !datos.conectado && <div style={{ ...card, padding: 20 }}>Primero conectá Mercado Libre desde la pantalla Hoy.</div>}
      {datos?.error && <div style={{ ...card, padding: 16, color: 'var(--color-accent-red)' }}>{datos.error}</div>}

      {envios.length > 0 && (
        <div style={{ ...card, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 16 }}>
            <span>{hechos} de {envios.length} envíos etiquetados</span>
            <span style={{ fontSize: 13, color: 'var(--color-muted)', fontWeight: 400 }}>{pct}%</span>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: 'var(--color-surface-hover)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: '#16A34A', transition: 'width 0.2s' }} />
          </div>
        </div>
      )}

      {datos?.conectado && !datos.error && envios.length === 0 && !cargando && (
        <div style={{ ...card, padding: 28, color: 'var(--color-muted)' }}>No hay envíos para armar. 🎉</div>
      )}

      {grupos.map(g => (
        <section key={g.producto} style={{ ...card, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', background: 'var(--color-surface-2)', borderBottom: '1px solid var(--color-border)' }}>
            <span style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--color-brand-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 17, flexShrink: 0 }}>{g.unidades}</span>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{g.producto}</h2>
              <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{g.unidades} unidad{g.unidades === 1 ? '' : 'es'} · {g.lista.length} envío{g.lista.length === 1 ? '' : 's'}</span>
            </div>
          </div>
          {g.lista.map(e => (
            <label key={e.shipmentId} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderBottom: '1px solid var(--color-border)', cursor: 'pointer', background: e.etiquetado ? '#F3FAF4' : 'var(--color-surface)' }}>
              <input type="checkbox" checked={e.etiquetado} onChange={ev => alternar(e.shipmentId, ev.target.checked)} style={{ width: 24, height: 24, accentColor: '#166534', margin: 0, flexShrink: 0 }} />
              <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.04em', fontVariantNumeric: 'tabular-nums', width: 110, color: e.etiquetado ? '#166534' : 'var(--color-text)', textDecoration: e.etiquetado ? 'line-through' : 'none' }}>{e.corto}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontWeight: 600 }}>{e.items.reduce((a, i) => a + i.cantidad, 0)} u. · {e.comprador}{e.apodo ? ` (${e.apodo})` : ''}</span>
                <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>
                  Envío {e.prefijo}<b style={{ color: 'var(--color-text)' }}>{e.corto}</b> · Venta {e.ventas.join(', ')}
                  {e.items.length > 1 ? ` · También lleva: ${e.items.slice(1).map(i => `${i.cantidad}× ${i.titulo}`).join(', ')}` : ''}
                </span>
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <PillTipo tipo={e.tipo} />
                <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{hora(e.limite)}</span>
              </span>
            </label>
          ))}
        </section>
      ))}
    </div>
  )
}
