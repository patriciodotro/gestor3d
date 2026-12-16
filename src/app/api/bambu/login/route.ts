import { NextResponse } from 'next/server'
import { bambuPost, guardarToken } from '@/lib/bambu'

export const dynamic = 'force-dynamic'

// Inicio de sesion en Bambu Lab en dos pasos (contraseña y codigo por mail, o codigo de verificacion en dos pasos).
// La contraseña solo pasa por aca hacia Bambu: no se guarda. Se guarda el token de acceso.
export async function POST(req: Request) {
  try {
    const b = await req.json()
    const email = String(b.email || '').trim()
    if (!email) return NextResponse.json({ error: 'Falta el mail' }, { status: 400 })

    if (b.paso === 'password') {
      const j = await bambuPost('/v1/user-service/user/login', { account: email, password: String(b.password || ''), apiError: '' })
      if (j.accessToken) { await guardarToken(j); return NextResponse.json({ ok: true }) }
      if (j.loginType === 'verifyCode') {
        await bambuPost('/v1/user-service/user/sendemail/code', { email, type: 'codeLogin' })
        return NextResponse.json({ paso: 'codigo' })
      }
      if (j.loginType === 'tfa' && j.tfaKey) return NextResponse.json({ paso: 'tfa', tfaKey: j.tfaKey })
      return NextResponse.json({ error: 'Bambu no aceptó el inicio de sesión. Revisá el mail y la contraseña.' }, { status: 400 })
    }

    // Cuentas que entran con Google o Apple no tienen contraseña: se entra con un codigo que Bambu manda al mail.
    if (b.paso === 'pedir_codigo') {
      await bambuPost('/v1/user-service/user/sendemail/code', { email, type: 'codeLogin' })
      return NextResponse.json({ paso: 'codigo' })
    }

    if (b.paso === 'codigo') {
      const j = await bambuPost('/v1/user-service/user/login', { account: email, code: String(b.code || '').trim() })
      if (!j.accessToken) return NextResponse.json({ error: 'El código no es válido o venció' }, { status: 400 })
      await guardarToken(j)
      return NextResponse.json({ ok: true })
    }

    if (b.paso === 'tfa') {
      const r = await fetch('https://bambulab.com/api/sign-in/tfa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tfaKey: b.tfaKey, tfaCode: String(b.code || '').trim() }) })
      const cookie = r.headers.get('set-cookie') || ''
      const token = /(?:^|[;,]\s*)token=([^;]+)/.exec(cookie)?.[1]
      if (!r.ok || !token) return NextResponse.json({ error: 'El código de verificación no es válido' }, { status: 400 })
      await guardarToken({ accessToken: token })
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json({ error: 'Paso inválido' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
