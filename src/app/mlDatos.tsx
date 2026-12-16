'use client'
// Carga de ventas de Mercado Libre por mes (desde /api/ml/ventas) para Finanzas y Envios Flex.
import { useCallback, useEffect, useState } from 'react'
import type { Venta } from '@/lib/mlVentas'
import { card, btn } from './ui'

export type { Venta }

export const mesDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
export const nombreMes = (ym: string) => new Date(ym + '-15').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
export function ultimosMeses(n: number) {
  const out: string[] = []; const d = new Date()
  for (let i = n - 1; i >= 0; i--) out.push(mesDe(new Date(d.getFullYear(), d.getMonth() - i, 1)))
  return out
}

export function useVentas(meses: string[]) {
  const [estado, setEstado] = useState<{ cargando: boolean; conectado: boolean; error?: string; porMes: Record<string, Venta[]>; actualizado?: string }>({ cargando: true, conectado: true, porMes: {} })
  const clave = meses.join(',')
  const cargar = useCallback(async (forzar = false) => {
    setEstado(e => ({ ...e, cargando: true }))
    try {
      const r = await fetch(`/api/ml/ventas?meses=${clave}${forzar ? '&forzar=1' : ''}`, { cache: 'no-store' })
      const j = await r.json()
      if (!j.conectado) return setEstado({ cargando: false, conectado: false, porMes: {} })
      if (j.error) return setEstado({ cargando: false, conectado: true, error: j.error, porMes: {} })
      const porMes: Record<string, Venta[]> = {}
      for (const m of j.meses) porMes[m.mes] = m.ventas
      setEstado({ cargando: false, conectado: true, porMes, actualizado: j.meses.map((m: any) => m.actualizado).sort().pop() })
    } catch (e: any) { setEstado({ cargando: false, conectado: true, error: e.message, porMes: {} }) }
  }, [clave])
  useEffect(() => { cargar() }, [cargar])
  return { ...estado, recargar: () => cargar(true) }
}

export function SinConexion() {
  return (
    <div style={{ ...card, padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
      <div style={{ fontSize: 18, fontWeight: 700 }}>Falta conectar Mercado Libre</div>
      <div style={{ color: 'var(--color-muted)', maxWidth: 520 }}>Esta pantalla se arma sola con tus ventas. Cuando Mercado Libre apruebe la aplicación, tocá el botón y autorizá tu cuenta una sola vez.</div>
      <a href="/api/ml/login" style={{ ...btn('accent'), display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Conectar Mercado Libre</a>
    </div>
  )
}
