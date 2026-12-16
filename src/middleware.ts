import { NextResponse, type NextRequest } from 'next/server'

// Acceso con una sola clave compartida (variable APP_PASSWORD en Vercel).
// Protege los datos de compradores. Si APP_PASSWORD no esta cargada, no pide clave.
export function middleware(req: NextRequest) {
  const clave = process.env.APP_PASSWORD
  if (!clave) return NextResponse.next()

  const auth = req.headers.get('authorization') || ''
  if (auth.startsWith('Basic ')) {
    try {
      const [, pass] = atob(auth.slice(6)).split(':')
      if (pass === clave) return NextResponse.next()
    } catch {}
  }
  return new NextResponse('Acceso restringido', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Gestor 3D", charset="UTF-8"' },
  })
}

export const config = {
  // Mercado Libre llama a /api/ml/notificaciones sin clave; los archivos estaticos tampoco la necesitan.
  matcher: ['/((?!api/ml/notificaciones|_next/static|_next/image|favicon.ico|manifest.webmanifest|icono-).*)'],
}
