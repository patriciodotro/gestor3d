import './globals.css'
import NavClient from './NavClient'

export const metadata = {
  title: 'Gestor 3D · Wuly y Lenga',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Gestor 3D', statusBarStyle: 'default' },
  icons: { icon: '/icono-192.png', apple: '/icono-180.png' },
}

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#F6F5F1' }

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
        <div className="app-shell">
          <NavClient />
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  )
}
