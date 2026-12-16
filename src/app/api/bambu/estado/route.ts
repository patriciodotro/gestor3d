import { NextResponse } from 'next/server'
import { estadoBambu } from '@/lib/bambu'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0
export const maxDuration = 60

export async function GET(req: Request) {
  try {
    return NextResponse.json(await estadoBambu(new URL(req.url).searchParams.get('forzar') === '1'))
  } catch (e: any) {
    return NextResponse.json({ conectado: true, error: e.message }, { status: 500 })
  }
}
