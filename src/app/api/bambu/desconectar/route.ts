import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/adminDb'

export const dynamic = 'force-dynamic'

export async function POST() {
  const { error } = await adminDb().from('bambu_tokens').delete().eq('id', 1)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
