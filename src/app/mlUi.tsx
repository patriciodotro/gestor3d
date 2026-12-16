'use client'
import { useCallback, useEffect, useState } from 'react'

export type Envio = {
  shipmentId: number; corto: string; prefijo: string; tipo: string; estado: string; subestado: string | null
  limite: string | null; comprador: string; apodo: string; ventas: string[]
  items: { titulo: string; variante: string; cantidad: number }[]; etiquetado: boolean
}
export type DatosHoy = {
  conectado: boolean; error?: string; apodo?: string; envios?: Envio[]; enFull?: number; actualizado?: string
  cuenta?: { nivel: string | null; medalla: string | null; reclamos: number | null; cancelaciones: number | null; demoras: number | null; preguntas: number | null }
}

export function useHoy() {
  const [datos, setDatos] = useState<DatosHoy | null>(null)
  const [cargando, setCargando] = useState(true)
  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const r = await fetch('/api/ml/hoy', { cache: 'no-store' })
      setDatos(await r.json())
    } catch (e: any) {
      setDatos({ conectado: true, error: e.message })
    }
    setCargando(false)
  }, [])
  useEffect(() => { cargar() }, [cargar])
  return { datos, setDatos, cargando, cargar }
}

export async function marcarEtiquetado(shipmentId: number, etiquetado: boolean) {
  await fetch('/api/ml/etiquetado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shipmentId, etiquetado }) })
}

const TONO: Record<string, [string, string]> = {
  Flex: ['var(--color-accent-blue-bg)', 'var(--color-accent-blue)'],
  Despacho: ['var(--color-accent-orange-bg)', 'var(--color-accent-orange)'],
  Colecta: ['var(--color-accent-orange-bg)', 'var(--color-accent-orange)'],
  Full: ['var(--color-accent-purple-bg)', 'var(--color-accent-purple)'],
  Otro: ['var(--color-surface-hover)', 'var(--color-muted)'],
}
export const NOMBRE_TIPO: Record<string, string> = { Flex: 'Flex', Despacho: 'Punto de despacho', Colecta: 'Colecta', Full: 'Full', Otro: 'Otro' }

export function Pill({ children, bg, fg }: { children: React.ReactNode; bg: string; fg: string }) {
  return <span style={{ padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: bg, color: fg, whiteSpace: 'nowrap' }}>{children}</span>
}
export function PillTipo({ tipo }: { tipo: string }) {
  const [bg, fg] = TONO[tipo] || TONO.Otro
  return <Pill bg={bg} fg={fg}>{NOMBRE_TIPO[tipo] || tipo}</Pill>
}

export function hora(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const hoy = new Date()
  const mismoDia = d.toDateString() === hoy.toDateString()
  const hh = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  return mismoDia ? `Hoy ${hh}` : d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' }) + ` ${hh}`
}

export function productoDe(e: Envio) {
  const it = e.items[0]
  return it ? (it.variante ? `${it.titulo} (${it.variante})` : it.titulo) : 'Producto'
}

// Envios agrupados por producto, en el orden en que conviene etiquetar.
export function agrupar(envios: Envio[]) {
  const grupos = new Map<string, Envio[]>()
  for (const e of envios) grupos.set(productoDe(e), [...(grupos.get(productoDe(e)) || []), e])
  return Array.from(grupos.entries())
    .map(([producto, lista]) => ({ producto, lista, unidades: lista.reduce((s, e) => s + e.items.reduce((a, i) => a + i.cantidad, 0), 0) }))
    .sort((a, b) => b.unidades - a.unidades)
}

export const card: React.CSSProperties = { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 16 }
export const btnPrim: React.CSSProperties = { height: 44, padding: '0 20px', borderRadius: 10, border: 'none', background: 'var(--color-brand)', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }
export const btnSec: React.CSSProperties = { ...btnPrim, background: 'var(--color-surface)', color: 'var(--color-text)', border: '1px solid var(--color-border-hover)' }
