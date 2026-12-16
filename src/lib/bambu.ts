// Conexion de SOLO LECTURA con la nube de Bambu Lab: lista de impresoras, estado e historial de impresiones.
// No manda ningun comando a las impresoras. Bambu permite leer estado "con uso razonable",
// por eso se guarda una copia y se vuelve a pedir como mucho cada 2 minutos.
import { adminDb } from './adminDb'

const API = 'https://api.bambulab.com'
const HEADERS = { 'Content-Type': 'application/json', 'User-Agent': 'Gestor3D-Wuly/1.0 (solo lectura)' }

export async function bambuPost(path: string, body: unknown, token?: string) {
  const r = await fetch(API + path, { method: 'POST', headers: { ...HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), cache: 'no-store' })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || j.message || `Bambu respondio ${r.status}`)
  return j
}

async function bambuGet(path: string, token: string) {
  const r = await fetch(API + path, { headers: { ...HEADERS, Authorization: `Bearer ${token}` }, cache: 'no-store' })
  if (r.status === 429) throw new Error('Bambu pidió esperar un poco antes de volver a consultar')
  if (!r.ok) {
    const txt = (await r.text().catch(() => '')).slice(0, 200)
    throw new Error(`Bambu respondio ${r.status} en ${path.split('?')[0]}: ${txt}`)
  }
  return r.json()
}

export async function guardarToken(t: { accessToken: string; refreshToken?: string; expiresIn?: number }) {
  const expires_at = new Date(Date.now() + (t.expiresIn || 60 * 60 * 24 * 80) * 1000).toISOString()
  const { error } = await adminDb().from('bambu_tokens').upsert({ id: 1, access_token: t.accessToken, refresh_token: t.refreshToken || null, expires_at, cache: null, cache_at: null, updated_at: new Date().toISOString() })
  if (error) throw new Error(error.message)
}

async function tokenValido() {
  const { data, error } = await adminDb().from('bambu_tokens').select('*').eq('id', 1).maybeSingle()
  if (error) throw new Error('Supabase: ' + error.message)
  if (!data) return null
  // Renueva si faltan menos de 7 dias.
  if (data.refresh_token && data.expires_at && new Date(data.expires_at).getTime() - Date.now() < 7 * 864e5) {
    try {
      const j = await bambuPost('/v1/user-service/user/refreshtoken', { refreshToken: data.refresh_token })
      if (j.accessToken) { await guardarToken(j); return { ...data, access_token: j.accessToken } }
    } catch { /* si falla, se sigue con el token actual hasta que venza */ }
  }
  return data
}

export type EstadoBambu = {
  conectado: boolean
  actualizado?: string
  impresoras?: {
    id: string; nombre: string; modelo: string; online: boolean; estado: string
    actual: { titulo: string; inicio: string; finEstimado: string | null; progreso: number | null; portada?: string } | null
    horasTotales: number; horas30: number; impresiones: number; fallidas: number; gramos30: number
  }[]
  ultimas?: { titulo: string; impresora: string; inicio: string; minutos: number; gramos: number; ok: boolean; colores: { color: string; tipo: string; gramos: number }[] }[]
  filamento30?: { color: string; tipo: string; gramos: number }[]
}

function armar(bind: any, tasks: any): EstadoBambu {
  const devices: any[] = bind.devices || []
  const hits: any[] = tasks.hits || []
  const hace30 = Date.now() - 30 * 864e5
  const fil = new Map<string, { color: string; tipo: string; gramos: number }>()
  const impresoras = devices.map(d => {
    const mias = hits.filter(t => t.deviceId === d.dev_id)
    const enCurso = mias.find(t => t.startTime && (!t.endTime || new Date(t.endTime) < new Date(t.startTime)) && String(d.print_status).toUpperCase() === 'RUNNING')
    let actual = null
    if (enCurso) {
      const ini = new Date(enCurso.startTime).getTime()
      const fin = enCurso.costTime ? ini + enCurso.costTime * 1000 : null
      actual = { titulo: enCurso.title || 'Impresión', inicio: enCurso.startTime, finEstimado: fin ? new Date(fin).toISOString() : null, progreso: fin ? Math.max(0, Math.min(99, Math.round(((Date.now() - ini) / (fin - ini)) * 100))) : null, portada: enCurso.cover }
    }
    const terminadas = mias.filter(t => t.endTime && t !== enCurso)
    const segs = (t: any) => (t.endTime && t.startTime ? Math.max(0, (new Date(t.endTime).getTime() - new Date(t.startTime).getTime()) / 1000) : t.costTime || 0)
    return {
      id: d.dev_id, nombre: d.name || d.dev_id, modelo: d.dev_product_name || d.dev_model_name || '', online: !!d.online,
      estado: String(d.print_status || (d.online ? 'IDLE' : 'OFFLINE')).toUpperCase(), actual,
      horasTotales: Math.round(terminadas.reduce((s, t) => s + segs(t), 0) / 36) / 100,
      horas30: Math.round(terminadas.filter(t => new Date(t.startTime).getTime() > hace30).reduce((s, t) => s + segs(t), 0) / 36) / 100,
      impresiones: terminadas.length,
      fallidas: terminadas.filter(t => t.status === 3).length,
      gramos30: Math.round(terminadas.filter(t => new Date(t.startTime).getTime() > hace30).reduce((s, t) => s + (t.weight || 0), 0)),
    }
  })
  for (const t of hits) {
    if (!t.startTime || new Date(t.startTime).getTime() < hace30) continue
    for (const a of t.amsDetailMapping || []) {
      const color = (a.sourceColor || a.targetColor || '').slice(0, 6)
      const tipo = a.filamentType || a.targetFilamentType || ''
      const k = color + tipo
      const f = fil.get(k) || { color, tipo, gramos: 0 }
      f.gramos += a.weight || 0
      fil.set(k, f)
    }
  }
  const nombreDe = new Map(devices.map(d => [d.dev_id, d.name]))
  return {
    conectado: true,
    actualizado: new Date().toISOString(),
    impresoras,
    ultimas: hits.filter(t => t.endTime).slice(0, 15).map(t => ({
      titulo: t.title || 'Impresión', impresora: nombreDe.get(t.deviceId) || t.deviceName || '', inicio: t.startTime,
      minutos: Math.round((t.costTime || 0) / 60), gramos: Math.round(t.weight || 0), ok: t.status !== 3,
      colores: (t.amsDetailMapping || []).map((a: any) => ({ color: (a.sourceColor || a.targetColor || '').slice(0, 6), tipo: a.filamentType || '', gramos: Math.round(a.weight || 0) })),
    })),
    filamento30: Array.from(fil.values()).map(f => ({ ...f, gramos: Math.round(f.gramos) })).sort((a, b) => b.gramos - a.gramos),
  }
}

// Diagnostico temporal: forma de la respuesta de tareas (sin tokens ni codigos).
export async function diagnosticoBambu() {
  const tok = await tokenValido()
  if (!tok) return { conectado: false }
  const out: any = {}
  for (const q of ['?limit=20', '?limit=100', '?limit=20&offset=20', '?limit=20&after=1', '?pageSize=100&page=2']) {
    try {
      const j = await bambuGet('/v1/user-service/my/tasks' + q, tok.access_token)
      out[q] = { claves: Object.keys(j), total: j.total, n: (j.hits || []).length, primeros: (j.hits || []).slice(0, 2).map((t: any) => ({ id: t.id, status: t.status, startTime: t.startTime, endTime: t.endTime, costTime: t.costTime, deviceId: t.deviceId, campos: Object.keys(t) })) }
    } catch (e: any) { out[q] = e.message }
  }
  const bind = await bambuGet('/v1/iot-service/api/user/bind', tok.access_token)
  out.bind = (bind.devices || []).map((d: any) => ({ name: d.name, print_status: d.print_status, campos: Object.keys(d).filter(k => !/access|code|key/i.test(k)) }))
  return out
}

export async function estadoBambu(forzar = false): Promise<EstadoBambu> {
  const tok = await tokenValido()
  if (!tok) return { conectado: false }
  const edad = tok.cache_at ? Date.now() - new Date(tok.cache_at).getTime() : Infinity
  // Copia guardada: 2 minutos normalmente, 30 segundos si se toca "Actualizar".
  if (tok.cache && edad < (forzar ? 30e3 : 2 * 60e3)) return tok.cache
  try {
    const [bind, tasks] = await Promise.all([
      bambuGet('/v1/iot-service/api/user/bind', tok.access_token),
      bambuGet('/v1/user-service/my/tasks?limit=500', tok.access_token),
    ])
    const est = armar(bind, tasks)
    await adminDb().from('bambu_tokens').update({ cache: est, cache_at: est.actualizado }).eq('id', 1)
    return est
  } catch (e: any) {
    if (tok.cache) return { ...tok.cache, error: e.message } as any
    return { conectado: true, impresoras: [], error: e.message } as any
  }
}
