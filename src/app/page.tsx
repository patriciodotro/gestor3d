'use client'
import TallerHoy from './TallerHoy'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useHoy, agrupar, PillTipo, Pill, hora, productoDe, card, btnPrim, btnSec } from './mlUi'

const NIVEL: Record<string, [string, string, string]> = {
  '5_green': ['Verde', 'var(--color-accent-green-bg)', 'var(--color-accent-green)'],
  '4_light_green': ['Verde claro', 'var(--color-accent-green-bg)', 'var(--color-accent-green)'],
  '3_yellow': ['Amarillo', 'var(--color-accent-yellow-bg)', 'var(--color-accent-yellow)'],
  '2_orange': ['Naranja', 'var(--color-accent-orange-bg)', 'var(--color-accent-orange)'],
  '1_red': ['Rojo', 'var(--color-accent-red-bg)', 'var(--color-accent-red)'],
}
const pct = (x: number | null | undefined) => (x == null ? '-' : (x * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + '%')

export default function Hoy() {
  const { datos, cargando, cargar } = useHoy()
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get('ml') === 'conectado') setAviso('Mercado Libre quedó conectado.')
    if (p.get('ml') === 'error') setAviso('No se pudo conectar Mercado Libre. ' + (p.get('detalle') || ''))
  }, [])

  const envios = datos?.envios || []
  const flex = envios.filter(e => e.tipo === 'Flex').length
  const despacho = envios.length - flex
  const hechos = envios.filter(e => e.etiquetado).length
  const ordenImpresion = agrupar(envios).flatMap(g => g.lista.map(e => e.shipmentId))
  const fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--color-muted)', textTransform: 'capitalize' }}>
            {fecha}{datos?.actualizado ? ` · actualizado ${new Date(datos.actualizado).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </div>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>Esto es lo de hoy</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={cargar} style={btnSec} disabled={cargando}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
          {envios.length > 0 && (
            <a href={`/api/ml/etiquetas?ids=${ordenImpresion.join(',')}`} target="_blank" rel="noreferrer" style={btnPrim}>
              Imprimir {envios.length} etiqueta{envios.length === 1 ? '' : 's'}
            </a>
          )}
        </div>
      </header>

      {aviso && <div style={{ ...card, padding: '12px 16px', background: 'var(--color-brand-light)' }}>{aviso}</div>}

      <TallerHoy />

      {datos && !datos.conectado && (
        <section style={{ ...card, padding: 28, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Conectá tu cuenta de Mercado Libre</h2>
          <p style={{ margin: 0, color: 'var(--color-muted)' }}>Se hace una sola vez. Después las ventas, envíos y etiquetas aparecen acá solos.</p>
          <a href="/api/ml/login" style={{ ...btnPrim, background: 'var(--color-accent)', color: '#1C1B19' }}>Conectar Mercado Libre</a>
        </section>
      )}

      {datos?.error && (
        <div style={{ ...card, padding: '12px 16px', background: 'var(--color-accent-red-bg)', color: 'var(--color-accent-red)' }}>
          No se pudieron traer los datos de Mercado Libre: {datos.error}
        </div>
      )}

      {datos?.conectado && !datos.error && (
        <>
          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <Kpi titulo="Para despachar" valor={envios.length} detalle={`${flex} Flex · ${despacho} punto de despacho`} />
            <Kpi titulo="Etiquetados" valor={`${hechos} de ${envios.length}`} detalle={hechos === envios.length && envios.length ? 'Todo listo' : 'Faltan ' + (envios.length - hechos)} />
            <Kpi titulo="Preguntas sin responder" valor={datos.cuenta?.preguntas ?? '-'} detalle={datos.cuenta?.preguntas ? 'Respondelas pronto' : 'Al día'} />
            <Kpi titulo="Envíos de Full en curso" valor={datos.enFull ?? 0} detalle="Los despacha Mercado Libre" />
          </section>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
            <section style={{ ...card, flex: '999 1 520px', minWidth: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Envíos pendientes</h2>
                <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>Ordenados por fecha límite</span>
              </div>
              {envios.length === 0 && <div style={{ padding: 28, color: 'var(--color-muted)' }}>No hay envíos pendientes. 🎉</div>}
              {envios.map(e => (
                <div key={e.shipmentId} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 20px', borderBottom: '1px solid var(--color-border)' }}>
                  <span style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--color-surface-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>
                    {e.items.reduce((a, i) => a + i.cantidad, 0)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{productoDe(e)}{e.items.length > 1 ? ` + ${e.items.length - 1} más` : ''}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>Envío …<b style={{ color: 'var(--color-text)' }}>{e.corto}</b> · {e.comprador}</div>
                  </div>
                  <PillTipo tipo={e.tipo} />
                  <span style={{ fontSize: 13, color: 'var(--color-muted)', minWidth: 90, textAlign: 'right' }}>{hora(e.limite)}</span>
                  {e.etiquetado
                    ? <Pill bg="var(--color-accent-green-bg)" fg="var(--color-accent-green)">Etiquetado</Pill>
                    : <Pill bg="var(--color-surface-hover)" fg="var(--color-muted)">Pendiente</Pill>}
                </div>
              ))}
              {envios.length > 0 && (
                <div style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--color-surface-2)', flexWrap: 'wrap', gap: 10 }}>
                  <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{hechos} de {envios.length} etiquetados</span>
                  <Link href="/armado" style={{ ...btnPrim, background: 'var(--color-accent)', color: '#1C1B19', height: 40 }}>Empezar armado y etiquetado</Link>
                </div>
              )}
            </section>

            <section style={{ ...card, flex: '1 1 300px', minWidth: 0, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Tu cuenta</h2>
                <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{datos.apodo}</span>
              </div>
              {(() => {
                const n = NIVEL[datos.cuenta?.nivel || '']
                return <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--color-muted)' }}>Reputación</span>
                  {n ? <Pill bg={n[1]} fg={n[2]}>{n[0]}</Pill> : <span>-</span>}
                </div>
              })()}
              <Fila label="Reclamos" valor={pct(datos.cuenta?.reclamos)} />
              <Fila label="Cancelaciones" valor={pct(datos.cuenta?.cancelaciones)} />
              <Fila label="Despachos con demora" valor={pct(datos.cuenta?.demoras)} />
              <Fila label="Preguntas sin responder" valor={String(datos.cuenta?.preguntas ?? '-')} />
              <a href="https://www.mercadolibre.com.ar/ventas/omni/listado" target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)', textDecoration: 'underline', paddingTop: 6 }}>
                Ver código Flex del día en Mercado Libre
              </a>
            </section>
          </div>
        </>
      )}

      {cargando && !datos && <div style={{ color: 'var(--color-muted)' }}>Cargando…</div>}
    </div>
  )
}

function Kpi({ titulo, valor, detalle }: { titulo: string; valor: React.ReactNode; detalle: string }) {
  return (
    <div style={{ ...card, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>{titulo}</span>
      <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>{valor}</span>
      <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{detalle}</span>
    </div>
  )
}

function Fila({ label, valor }: { label: string; valor: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
      <span style={{ color: 'var(--color-muted)' }}>{label}</span>
      <span style={{ fontWeight: 700 }}>{valor}</span>
    </div>
  )
}
