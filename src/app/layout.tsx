import './globals.css'
import NavClient from './NavClient'

export const metadata = {
  title: 'Gestor 3D · Wuly y Lenga',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <style>{`
          .nav-link { transition: background 0.1s; }
          .nav-link:hover { background: var(--color-surface-hover); }
        `}</style>
      </head>
      <body>
        <div style={{ display: 'flex', minHeight: '100vh' }}>
          <NavClient />
          <main style={{ flex: 1, minWidth: 0, padding: '28px 36px 48px', background: 'var(--color-bg)' }}>{children}</main>
        </div>
      </body>
    </html>
  )
}
