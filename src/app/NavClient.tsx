'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

// Iconos de linea (24x24). Un solo path por icono.
const ICON = {
  hoy: 'M3 11l9-8 9 8M5 10v10h14V10',
  armado: 'M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01',
  presupuestos: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  productos: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  filamentos: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  insumos: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0',
  impresoras: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z',
  calculadora: 'M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2',
}

type Item = { href: string; label: string; icon: string }

const SECCIONES: { titulo: string; items: Item[] }[] = [
  {
    titulo: 'Día a día',
    items: [
      { href: '/', label: 'Hoy', icon: ICON.hoy },
      { href: '/armado', label: 'Armado y etiquetado', icon: ICON.armado },
      { href: '/presupuestos', label: 'Presupuestos', icon: ICON.presupuestos },
    ],
  },
  {
    titulo: 'Inventario',
    items: [
      { href: '/productos', label: 'Productos', icon: ICON.productos },
      { href: '/inventario/filamentos', label: 'Filamentos', icon: ICON.filamentos },
      { href: '/insumos', label: 'Insumos y empaque', icon: ICON.insumos },
      { href: '/impresoras', label: 'Impresoras', icon: ICON.impresoras },
      { href: '/calculadora', label: 'Calculadora', icon: ICON.calculadora },
    ],
  },
]

function Logo({ texto, fondo, color }: { texto: string; fondo: string; color: string }) {
  return (
    <div
      style={{
        width: 40, height: 40, borderRadius: '50%', background: fondo, color,
        border: '2px solid #FFFFFF', boxShadow: '0 0 0 1px var(--color-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 10, fontWeight: 700, overflow: 'hidden', flexShrink: 0,
      }}
    >
      {texto}
    </div>
  )
}

export default function NavClient() {
  const pathname = usePathname()
  const activo = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <aside
      style={{
        width: 240, flexShrink: 0, background: 'var(--color-surface)',
        borderRight: '1px solid var(--color-border)', padding: '22px 14px',
        display: 'flex', flexDirection: 'column', gap: 22,
        position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 6px' }}>
        <div style={{ display: 'flex' }}>
          <Logo texto="Wuly" fondo="#F2B705" color="#1C1B19" />
          <div style={{ marginLeft: -10 }}><Logo texto="Lenga" fondo="#2F4A3A" color="#FFFFFF" /></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.3 }}>
          <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.01em' }}>Gestor 3D</span>
          <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>Wuly · Lenga</span>
        </div>
      </div>

      {SECCIONES.map(sec => (
        <nav key={sec.titulo} aria-label={sec.titulo} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--color-muted-2)', padding: '0 12px 6px' }}>
            {sec.titulo}
          </span>
          {sec.items.map(it => {
            const on = activo(it.href)
            return (
              <Link
                key={it.href}
                href={it.href}
                className="nav-link"
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10,
                  textDecoration: 'none', fontSize: 14,
                  background: on ? 'var(--color-brand-light)' : undefined,
                  color: on ? 'var(--color-text)' : '#3F3D38',
                  fontWeight: on ? 600 : 500,
                }}
              >
                <span
                  style={{
                    width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: on ? 'var(--color-accent)' : '#F4F3EF',
                    color: on ? '#1C1B19' : '#57534B',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={it.icon} />
                  </svg>
                </span>
                {it.label}
              </Link>
            )
          })}
        </nav>
      ))}
    </aside>
  )
}
