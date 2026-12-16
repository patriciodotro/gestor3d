'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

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
  impuestos: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  produccion: 'M4 20h16M6 20V10l4 3V10l4 3V6l4 3v11',
  pedidos: 'M4 6h16v12H4zM4 7l8 6 8-6',
  compras: 'M3 4h2l2 11h11l2-8H6M9 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01',
  precios: 'M3 12l9-9h8v8l-9 9zM15 8a1 1 0 1 0 0-.01',
  monotributo: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  finanzas: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  muestras: 'M4 6h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H4zM7 10h2M7 14h6',
  flex: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
}

type Item = { href: string; label: string; icon: string }

const SECCIONES: { titulo: string; items: Item[] }[] = [
  {
    titulo: 'Día a día',
    items: [
      { href: '/', label: 'Hoy', icon: ICON.hoy },
      { href: '/armado', label: 'Armado y etiquetado', icon: ICON.armado },
      { href: '/flex', label: 'Envíos Flex', icon: ICON.flex },
      { href: '/produccion', label: 'Producción', icon: ICON.produccion },
      { href: '/pedidos', label: 'Pedidos otros canales', icon: ICON.pedidos },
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
      { href: '/muestras', label: 'Muestras de filamento', icon: ICON.muestras },
      { href: '/compras', label: 'Lista de compras', icon: ICON.compras },
      { href: '/calculadora', label: 'Calculadora', icon: ICON.calculadora },
    ],
  },
  {
    titulo: 'Administración',
    items: [
      { href: '/finanzas', label: 'Finanzas', icon: ICON.finanzas },
      { href: '/precios', label: 'Precios en ML', icon: ICON.precios },
      { href: '/impuestos', label: 'Impuestos', icon: ICON.impuestos },
      { href: '/monotributo', label: 'Monotributo', icon: ICON.monotributo },
    ],
  },
]

function Logo({ src, nombre }: { src: string; nombre: string }) {
  return (
    <div
      title={nombre}
      style={{
        width: 52, height: 52, borderRadius: '50%', background: '#FFFFFF',
        border: '1px solid var(--color-border)', boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={nombre} style={{ width: '78%', height: '78%', objectFit: 'contain' }} />
    </div>
  )
}

// Accesos de la barra inferior en el celular (lo de todos los dias).
const RAPIDOS: Item[] = [
  { href: '/', label: 'Hoy', icon: ICON.hoy },
  { href: '/armado', label: 'Armado', icon: ICON.armado },
  { href: '/produccion', label: 'Producción', icon: ICON.produccion },
  { href: '/impresoras', label: 'Impresoras', icon: ICON.impresoras },
]
const ICONO_MENU = 'M4 7h16M4 12h16M4 17h16'

const icono = (d: string, size = 18) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

export default function NavClient() {
  const pathname = usePathname()
  const activo = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))
  const [abierto, setAbierto] = useState(false)
  // Al cambiar de pantalla se cierra el menu del celular.
  useEffect(() => { setAbierto(false) }, [pathname])
  const actual = SECCIONES.flatMap(s => s.items).find(it => activo(it.href))

  return (
    <>
    {/* Barra superior (solo celular) */}
    <header className="app-topbar">
      <button className="app-topbar-btn" onClick={() => setAbierto(true)} aria-label="Abrir menú">{icono(ICONO_MENU, 22)}</button>
      <span style={{ fontFamily: "'Fredoka', 'Inter', sans-serif", fontWeight: 600, fontSize: 19 }}>
        Gestor <span style={{ background: 'var(--color-accent)', borderRadius: 6, padding: '0 5px' }}>3D</span>
      </span>
      <span style={{ fontSize: 13, color: 'var(--color-muted)', marginLeft: 'auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{actual?.label}</span>
    </header>
    {abierto && <div className="app-nav-fondo" onClick={() => setAbierto(false)} />}

    {/* Barra inferior (solo celular) */}
    <nav className="app-bottombar" aria-label="Accesos rápidos">
      {RAPIDOS.map(it => (
        <Link key={it.href} href={it.href} className={activo(it.href) ? 'on' : ''}>
          <span className="ico">{icono(it.icon, 20)}</span>{it.label}
        </Link>
      ))}
      <button onClick={() => setAbierto(true)} className={abierto ? 'on' : ''}><span className="ico">{icono(ICONO_MENU, 20)}</span>Más</button>
    </nav>

    <aside
      className={`app-nav${abierto ? ' abierto' : ''}`}
      style={{
        width: 240, flexShrink: 0, background: 'var(--color-surface)',
        borderRight: '1px solid var(--color-border)', padding: '22px 14px',
        display: 'flex', flexDirection: 'column', gap: 16,
        position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '6px 6px 18px', borderBottom: '1px solid var(--color-border)' }}>
        <span style={{ fontFamily: "'Fredoka', 'Inter', sans-serif", fontWeight: 600, fontSize: 24, letterSpacing: '0.01em', lineHeight: 1 }}>
          Gestor <span style={{ color: '#1C1B19', background: 'var(--color-accent)', borderRadius: 8, padding: '1px 7px' }}>3D</span>
        </span>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <Logo src="/logos/wuly.svg" nombre="Wuly" />
          <Logo src="/logos/lenga.svg" nombre="Lenga" />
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
                  display: 'flex', alignItems: 'center', gap: 10, padding: '5px 10px', borderRadius: 10,
                  textDecoration: 'none', fontSize: 14,
                  background: on ? 'var(--color-brand-light)' : undefined,
                  color: on ? 'var(--color-text)' : '#3F3D38',
                  fontWeight: on ? 600 : 500,
                }}
              >
                <span
                  style={{
                    width: 28, height: 28, borderRadius: 8, flexShrink: 0,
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
    </>
  )
}
