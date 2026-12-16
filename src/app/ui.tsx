'use client'
// Piezas visuales compartidas por las pantallas nuevas (mismo estilo que el resto del gestor).
import type { CSSProperties, ReactNode } from 'react'

export const $$ = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Math.round(n || 0))
export const num = (n: number, d = 0) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: d }).format(n || 0)

export const card: CSSProperties = { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 16 }
export const input: CSSProperties = { height: 40, padding: '0 12px', fontSize: 14, border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-input-bg)', color: 'var(--color-text)', fontFamily: 'inherit', width: '100%' }
export const label: CSSProperties = { fontSize: 12, color: 'var(--color-muted)', display: 'block', marginBottom: 4, fontWeight: 500 }
export const btn = (v: 'primary' | 'default' | 'accent' | 'danger' = 'default'): CSSProperties => ({
  height: 40, padding: '0 16px', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  border: v === 'default' ? '1px solid var(--color-border-hover)' : 'none',
  background: v === 'primary' ? 'var(--color-brand)' : v === 'accent' ? 'var(--color-accent)' : v === 'danger' ? 'transparent' : 'var(--color-surface)',
  color: v === 'primary' ? '#fff' : v === 'danger' ? 'var(--color-accent-red)' : 'var(--color-text)',
})

export function Pagina({ titulo, subtitulo, acciones, children }: { titulo: string; subtitulo?: string; acciones?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>{titulo}</h1>
          {subtitulo && <p style={{ margin: '4px 0 0', color: 'var(--color-muted)', maxWidth: 760 }}>{subtitulo}</p>}
        </div>
        {acciones && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{acciones}</div>}
      </header>
      {children}
    </div>
  )
}

export function Kpis({ children }: { children: ReactNode }) {
  return <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>{children}</section>
}

export function Kpi({ titulo, valor, detalle, color, fondo, onClick, activo }: { titulo: string; valor: ReactNode; detalle?: ReactNode; color?: string; fondo?: string; onClick?: () => void; activo?: boolean }) {
  return (
    <div onClick={onClick} style={{ ...card, padding: '12px 16px', cursor: onClick ? 'pointer' : 'default', background: fondo || 'var(--color-surface)', borderColor: activo ? 'var(--color-text)' : 'var(--color-border)' }}>
      <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>{titulo}</div>
      <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: color || 'var(--color-text)', lineHeight: 1.25 }}>{valor}</div>
      {detalle && <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{detalle}</div>}
    </div>
  )
}

export function Seccion({ titulo, extra, children, pad = true }: { titulo: string; extra?: ReactNode; children: ReactNode; pad?: boolean }) {
  return (
    <section style={{ ...card, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '14px 20px', borderBottom: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{titulo}</h2>
        {extra}
      </div>
      <div style={{ padding: pad ? '16px 20px' : 0 }}>{children}</div>
    </section>
  )
}

const TONOS: Record<string, [string, string]> = {
  verde: ['var(--color-accent-green-bg)', 'var(--color-accent-green)'],
  rojo: ['var(--color-accent-red-bg)', 'var(--color-accent-red)'],
  amarillo: ['var(--color-accent-yellow-bg)', 'var(--color-accent-yellow)'],
  azul: ['var(--color-accent-blue-bg)', 'var(--color-accent-blue)'],
  violeta: ['var(--color-accent-purple-bg)', 'var(--color-accent-purple)'],
  naranja: ['var(--color-accent-orange-bg)', 'var(--color-accent-orange)'],
  gris: ['var(--color-surface-hover)', 'var(--color-muted)'],
}
export function Pill({ tono = 'gris', children }: { tono?: keyof typeof TONOS | string; children: ReactNode }) {
  const [bg, fg] = TONOS[tono] || TONOS.gris
  return <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: bg, color: fg, whiteSpace: 'nowrap' }}>{children}</span>
}

export function Barra({ pct, color }: { pct: number; color?: string }) {
  const p = Math.max(0, Math.min(100, pct))
  return (
    <div style={{ height: 8, borderRadius: 999, background: 'var(--color-surface-hover)', overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${p}%`, background: color || (p >= 90 ? '#DC2626' : p >= 70 ? '#E8B400' : '#16A34A') }} />
    </div>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div style={{ ...card, padding: 28, color: 'var(--color-muted)', textAlign: 'center' }}>{children}</div>
}

// Configuracion guardada en Supabase (tabla app_config) a traves de /api/config.
export async function leerConfig<T>(id: string, porDefecto: T): Promise<T> {
  try {
    const r = await fetch(`/api/config?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
    const j = await r.json()
    return j.data ? { ...porDefecto, ...j.data } : porDefecto
  } catch { return porDefecto }
}
export async function guardarConfig(id: string, data: unknown) {
  const r = await fetch('/api/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, data }) })
  if (!r.ok) throw new Error('No se pudo guardar')
}
