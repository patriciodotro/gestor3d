'use client'
// Franja de Hoy con lo que no depende de Mercado Libre: produccion, empaque y pedidos de otros canales.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { traerProductos, calcularTareas } from '@/lib/productosLite'

export default function TallerHoy() {
  const [d, setD] = useState<{ producir: number; empacar: number; pedidos: number; atrasados: number } | null>(null)
  useEffect(() => {
    Promise.all([traerProductos(), fetch('/api/pedidos', { cache: 'no-store' }).then(r => r.json()).catch(() => ({ pedidos: [] }))]).then(([ps, j]) => {
      const t = calcularTareas(ps)
      const hoy = new Date().toISOString().slice(0, 10)
      const lim = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)
      const abiertos = (j.pedidos || []).filter((p: any) => p.estado !== 'Entregado' && p.estado !== 'Cancelado')
      setD({
        producir: t.filter(x => x.tipo === 'Producir').reduce((s, x) => s + x.cantidad, 0),
        empacar: t.filter(x => x.tipo === 'Empacar').reduce((s, x) => s + x.cantidad, 0),
        pedidos: abiertos.filter((p: any) => p.fecha_entrega && p.fecha_entrega <= lim).length,
        atrasados: abiertos.filter((p: any) => p.fecha_entrega && p.fecha_entrega < hoy).length,
      })
    })
  }, [])
  if (!d) return null
  const caja = (href: string, titulo: string, valor: number, detalle: string, fondo: string, alerta = false) => (
    <Link href={href} style={{ textDecoration: 'none', color: 'inherit', background: fondo, border: '1px solid var(--color-border)', borderRadius: 16, padding: '12px 16px', display: 'block' }}>
      <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>{titulo}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: alerta ? 'var(--color-accent-red)' : 'var(--color-text)' }}>{valor}</div>
      <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{detalle} →</div>
    </Link>
  )
  return (
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
      {caja('/produccion', 'Para imprimir', d.producir, 'Unidades bajo el mínimo', 'linear-gradient(135deg,#FFF4CC,#fff)')}
      {caja('/produccion', 'Para empacar', d.empacar, 'Listas sin empacar', 'linear-gradient(135deg,#E0F2F1,#fff)')}
      {caja('/pedidos', 'Pedidos por entregar', d.pedidos, 'Próximos 3 días, otros canales', 'linear-gradient(135deg,#E3F2FD,#fff)')}
      {caja('/pedidos', 'Pedidos atrasados', d.atrasados, 'Fecha de entrega pasada', 'var(--color-surface)', d.atrasados > 0)}
    </section>
  )
}
