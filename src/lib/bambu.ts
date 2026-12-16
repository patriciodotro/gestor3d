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
  historial?: { id: string; dev: string; titulo: string; inicio: string; segs: number; gramos: number; ok: boolean; colores: { color: string; tipo: string; gramos: number }[] }[]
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
    // status de tarea: 2 terminada, 3 fallida, 4 imprimiendo. Estado del equipo: RUNNING/ACTIVE/PREPARE/PAUSE = ocupada.
    // "ACTIVE" en la X1 solo significa encendida: cuenta como ocupada solo si ademas hay una tarea en curso.
    const st = String(d.print_status).toUpperCase()
    const tareaEnCurso = mias.find(t => t.status === 4)
    const enCurso = tareaEnCurso && ['RUNNING', 'PREPARE', 'PAUSE', 'SLICING'].includes(st) ? tareaEnCurso : undefined
    const ocupada = !!enCurso || st === 'RUNNING' || st === 'PREPARE'
    let actual = null
    if (enCurso) {
      const ini = new Date(enCurso.startTime).getTime()
      const fin = enCurso.costTime ? ini + enCurso.costTime * 1000 : null
      actual = { titulo: enCurso.title || 'Impresión', inicio: enCurso.startTime, finEstimado: fin ? new Date(fin).toISOString() : null, progreso: fin ? Math.max(0, Math.min(99, Math.round(((Date.now() - ini) / (fin - ini)) * 100))) : null, portada: enCurso.cover }
    }
    const terminadas = mias.filter(t => (t.status === 2 || t.status === 3) && t.startTime)
    const segs = (t: any) => (t.endTime && t.startTime ? Math.max(0, (new Date(t.endTime).getTime() - new Date(t.startTime).getTime()) / 1000) : t.costTime || 0)
    return {
      id: d.dev_id, nombre: d.name || d.dev_id, modelo: d.dev_product_name || d.dev_model_name || '', online: !!d.online,
      estado: ocupada ? 'RUNNING' : String(d.print_status || (d.online ? 'IDLE' : 'OFFLINE')).toUpperCase(), actual,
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
    ultimas: hits.filter(t => t.status === 2 || t.status === 3).slice(0, 15).map(t => ({
      titulo: t.title || 'Impresión', impresora: nombreDe.get(t.deviceId) || t.deviceName || '', inicio: t.startTime,
      minutos: Math.round((t.costTime || 0) / 60), gramos: Math.round(t.weight || 0), ok: t.status !== 3,
      colores: (t.amsDetailMapping || []).map((a: any) => ({ color: (a.sourceColor || a.targetColor || '').slice(0, 6), tipo: a.filamentType || '', gramos: Math.round(a.weight || 0) })),
    })),
    historial: hits.filter(t => (t.status === 2 || t.status === 3) && t.startTime).map(t => ({
      id: String(t.id), dev: t.deviceId, titulo: t.title || 'Impresión', inicio: t.startTime,
      segs: Math.round(t.endTime ? Math.max(0, (new Date(t.endTime).getTime() - new Date(t.startTime).getTime()) / 1000) : t.costTime || 0),
      gramos: Math.round(t.weight || 0), ok: t.status !== 3,
      colores: (t.amsDetailMapping || []).map((a: any) => ({ color: (a.sourceColor || a.targetColor || '').slice(0, 6), tipo: a.filamentType || '', gramos: Math.round(a.weight || 0) })),
    })),
    filamento30: Array.from(fil.values()).map(f => ({ ...f, gramos: Math.round(f.gramos) })).sort((a, b) => b.gramos - a.gramos),
  }
}

// Historial compacto de impresiones (para horas y filamento). Se trae completo una vez y despues solo lo nuevo.
const compacta = (t: any) => ({ id: t.id, deviceId: t.deviceId, deviceName: t.deviceName, status: t.status, title: t.title, cover: t.cover, startTime: t.startTime, endTime: t.endTime, costTime: t.costTime, weight: t.weight, amsDetailMapping: (t.amsDetailMapping || []).map((a: any) => ({ sourceColor: a.sourceColor, targetColor: a.targetColor, filamentType: a.filamentType, targetFilamentType: a.targetFilamentType, weight: a.weight })) })

async function traerHistorial(token: string, previo: any[] | null) {
  const porId = new Map<string, any>((previo || []).map(t => [String(t.id), t]))
  const primera = await bambuGet('/v1/user-service/my/tasks?limit=100&offset=0', token)
  for (const t of primera.hits || []) porId.set(String(t.id), compacta(t))
  const total = Math.min(primera.total || 0, 3000)
  // Primera vez (o si faltan muchas): pagina todo, de a 100.
  if (!previo || porId.size < total - 100) {
    for (let off = 100; off < total; off += 100) {
      const j = await bambuGet(`/v1/user-service/my/tasks?limit=100&offset=${off}`, token)
      for (const t of j.hits || []) porId.set(String(t.id), compacta(t))
    }
  }
  return Array.from(porId.values()).sort((a, b) => String(b.startTime).localeCompare(String(a.startTime)))
}

export async function estadoBambu(forzar = false): Promise<EstadoBambu> {
  const tok = await tokenValido()
  if (!tok) return { conectado: false }
  const edad = tok.cache_at ? Date.now() - new Date(tok.cache_at).getTime() : Infinity
  // Copia guardada: 2 minutos normalmente, 30 segundos si se toca "Actualizar".
  if (tok.cache && edad < (forzar ? 30e3 : 2 * 60e3)) return tok.cache
  try {
    const [bind, historial] = await Promise.all([
      bambuGet('/v1/iot-service/api/user/bind', tok.access_token),
      traerHistorial(tok.access_token, tok.historial || null),
    ])
    const est = armar(bind, { hits: historial })
    await adminDb().from('bambu_tokens').update({ cache: est, cache_at: est.actualizado, historial }).eq('id', 1)
    return est
  } catch (e: any) {
    if (tok.cache) return { ...tok.cache, error: e.message } as any
    return { conectado: true, impresoras: [], error: e.message } as any
  }
}
