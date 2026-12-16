'use client'
// Panel de conexion de solo lectura con Bambu Lab: estado en vivo, horas e historial.
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { EstadoBambu } from '@/lib/bambu'
import { Seccion, Pill, Kpis, Kpi, btn, input, label, card, num } from '../ui'

type ImpGestor = { id: string; nombre: string; horas_impresion: number; bambu_dev_id?: string | null }

const ESTADOS: Record<string, [string, string]> = {
  RUNNING: ['Imprimiendo', 'azul'], PREPARE: ['Preparando', 'azul'], PAUSE: ['En pausa', 'amarillo'], FAILED: ['Falló', 'rojo'],
  FINISH: ['Libre · terminó', 'verde'], SUCCESS: ['Libre · terminó', 'verde'], FAIL: ['Falló la última', 'rojo'], IDLE: ['Libre', 'verde'], OFFLINE: ['Apagada', 'gris'],
}
const hora = (d: string) => new Date(d).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
const fechaHora = (d: string) => new Date(d).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function BambuPanel({ onCambio }: { onCambio: () => void }) {
  const [est, setEst] = useState<EstadoBambu | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [imps, setImps] = useState<ImpGestor[]>([])
  const [login, setLogin] = useState<null | { paso: 'mail' | 'password' | 'codigo' | 'tfa'; email: string; password: string; code: string; tfaKey?: string; msg?: string; enviando?: boolean }>(null)

  async function cargar(forzar = false) {
    setCargando(true); setError('')
    try {
      const r = await fetch(`/api/bambu/estado${forzar ? '?forzar=1' : ''}`, { cache: 'no-store' })
      const j = await r.json()
      if (j.error) setError(j.error)
      setEst(j)
    } catch (e: any) { setError(e.message) }
    setCargando(false)
  }
  async function cargarImps() {
    const { data } = await supabase.from('impresoras').select('id, nombre, horas_impresion, bambu_dev_id').order('created_at')
    setImps((data || []) as ImpGestor[])
  }
  useEffect(() => { cargar(); cargarImps() }, [])
  // Mientras alguna imprime, se refresca cada 2 minutos.
  useEffect(() => {
    if (!est?.impresoras?.some(i => i.actual || i.estado === 'RUNNING')) return
    const t = setInterval(() => cargar(), 120e3)
    return () => clearInterval(t)
  }, [est])

  async function enviarLogin() {
    if (!login) return
    setLogin({ ...login, enviando: true, msg: '' })
    const body = login.paso === 'mail' ? { paso: 'pedir_codigo', email: login.email } : login.paso === 'password' ? { paso: 'password', email: login.email, password: login.password } : { paso: login.paso, email: login.email, code: login.code, tfaKey: login.tfaKey }
    const r = await fetch('/api/bambu/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json()
    if (j.ok) { setLogin(null); cargar(true); return }
    if (j.paso) { setLogin({ ...login, paso: j.paso, tfaKey: j.tfaKey, password: '', code: '', enviando: false, msg: j.paso === 'codigo' ? 'Bambu te mandó un código por mail.' : 'Ingresá el código de tu app de verificación.' }); return }
    setLogin({ ...login, enviando: false, msg: j.error || 'No se pudo conectar' })
  }

  async function desconectar() {
    if (!confirm('¿Desconectar la cuenta de Bambu Lab del gestor?')) return
    await fetch('/api/bambu/desconectar', { method: 'POST' }); setEst({ conectado: false })
  }
  async function vincular(devId: string, impId: string) {
    await supabase.from('impresoras').update({ bambu_dev_id: null }).eq('bambu_dev_id', devId)
    if (impId) await supabase.from('impresoras').update({ bambu_dev_id: devId }).eq('id', impId)
    cargarImps()
  }
  async function usarHoras(impId: string, horas: number) {
    await supabase.from('impresoras').update({ horas_impresion: Math.round(horas * 10) / 10 }).eq('id', impId)
    cargarImps(); onCambio()
  }

  if (!est) return <div style={{ ...card, padding: 20, color: 'var(--color-muted)' }}>Buscando la conexión con Bambu Lab…</div>

  if (!est.conectado) return (
    <section style={{ ...card, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 19 }}>Conectar con Bambu Lab</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--color-muted)', maxWidth: 640 }}>Solo lectura: el gestor ve si cada impresora está libre o imprimiendo, cuánto le falta, las horas de uso y el filamento gastado. No manda nada a las impresoras, así que seguís imprimiendo desde Bambu Handy como siempre.</p>
        </div>
        {!login && <button style={btn('accent')} onClick={() => setLogin({ paso: 'mail', email: '', password: '', code: '' })}>Conectar Bambu Lab</button>}
      </div>
      {login && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end', paddingTop: 8, borderTop: '1px solid var(--color-border)' }}>
          <div><span style={label}>Mail de tu cuenta Bambu (o el de Google)</span><input style={input} type="email" autoComplete="username" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} disabled={login.paso !== 'password' && login.paso !== 'mail'} onKeyDown={e => e.key === 'Enter' && login.paso === 'mail' && enviarLogin()} autoFocus /></div>
          {login.paso === 'mail' ? null : login.paso === 'password'
            ? <div><span style={label}>Contraseña (no se guarda)</span><input style={input} type="password" autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} onKeyDown={e => e.key === 'Enter' && enviarLogin()} /></div>
            : <div><span style={label}>{login.paso === 'codigo' ? 'Código que llegó por mail' : 'Código de verificación'}</span><input style={input} inputMode="numeric" autoComplete="one-time-code" value={login.code} onChange={e => setLogin({ ...login, code: e.target.value })} onKeyDown={e => e.key === 'Enter' && enviarLogin()} autoFocus /></div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={btn('primary')} onClick={enviarLogin} disabled={login.enviando}>{login.enviando ? 'Conectando…' : login.paso === 'mail' ? 'Mandarme un código' : login.paso === 'password' ? 'Entrar' : 'Confirmar código'}</button>
            <button style={btn()} onClick={() => setLogin(null)}>Cancelar</button>
          </div>
          {login.paso === 'mail' && <div style={{ gridColumn: '1 / -1', fontSize: 12, color: 'var(--color-muted)' }}>Sirve también si entrás a Bambu con Google: poné ese mail y Bambu te manda un código. <button onClick={() => setLogin({ ...login, paso: 'password' })} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--color-accent-blue)', cursor: 'pointer', fontSize: 12, textDecoration: 'underline', fontFamily: 'inherit' }}>Prefiero usar contraseña</button></div>}
          {login.msg && <div style={{ gridColumn: '1 / -1', fontSize: 13, color: login.msg.includes('código') ? 'var(--color-text-2)' : 'var(--color-accent-red)' }}>{login.msg}</div>}
        </div>
      )}
    </section>
  )

  const lista = est.impresoras || []
  const imprimiendo = lista.filter(i => i.actual || i.estado === 'RUNNING').length
  return (
    <>
      <Kpis>
        <Kpi titulo="Imprimiendo ahora" valor={imprimiendo} detalle={`de ${lista.length} impresora${lista.length === 1 ? '' : 's'}`} fondo="linear-gradient(135deg,#E3F2FD,#fff)" />
        <Kpi titulo="Libres" valor={lista.filter(i => i.online && !i.actual && i.estado !== 'RUNNING').length} detalle="Encendidas sin imprimir" fondo="linear-gradient(135deg,#E8F5E9,#fff)" />
        <Kpi titulo="Horas últimos 30 días" valor={num(lista.reduce((s, i) => s + i.horas30, 0))} detalle="Todas las impresoras" />
        <Kpi titulo="Filamento 30 días" valor={`${num(lista.reduce((s, i) => s + i.gramos30, 0) / 1000, 2)} kg`} detalle="Según Bambu" fondo="linear-gradient(135deg,#FFF4CC,#fff)" />
      </Kpis>

      <Seccion titulo="En vivo desde Bambu Lab" extra={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{est.actualizado ? `actualizado ${hora(est.actualizado)}` : ''}</span>
          <button style={{ ...btn(), height: 34 }} onClick={() => cargar(true)} disabled={cargando}>{cargando ? '…' : 'Actualizar'}</button>
          <button style={{ ...btn('danger'), height: 34 }} onClick={desconectar}>Desconectar</button>
        </div>}>
        {error && <div style={{ color: 'var(--color-accent-red)', fontSize: 13, marginBottom: 10 }}>{error}</div>}
        {lista.length === 0 ? <span style={{ color: 'var(--color-muted)' }}>No hay impresoras vinculadas a esta cuenta de Bambu.</span> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
            {lista.map(i => {
              const [txt, tono] = i.actual ? ESTADOS.RUNNING : !i.online ? ESTADOS.OFFLINE : ESTADOS[i.estado] || ESTADOS.IDLE
              const vinc = imps.find(x => x.bambu_dev_id === i.id)
              return (
                <div key={i.id} style={{ padding: 16, borderRadius: 14, background: 'var(--color-surface-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div><div style={{ fontWeight: 700, fontSize: 16 }}>{i.nombre}</div><div style={{ fontSize: 12, color: 'var(--color-muted)' }}>{i.modelo}</div></div>
                    <span style={{ alignSelf: 'flex-start', flexShrink: 0 }}><Pill tono={tono}>{txt}</Pill></span>
                  </div>
                  {i.actual ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{i.actual.titulo}</div>
                      {i.actual.progreso != null && <div style={{ height: 8, borderRadius: 999, background: '#fff', overflow: 'hidden' }}><div style={{ height: '100%', width: `${i.actual.progreso}%`, background: '#2563EB' }} /></div>}
                      <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>Empezó {hora(i.actual.inicio)}{i.actual.finEstimado ? ` · termina cerca de las ${hora(i.actual.finEstimado)}` : ''}{i.actual.progreso != null ? ` · ~${i.actual.progreso}%` : ''}</div>
                    </div>
                  ) : <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>{i.estado === 'RUNNING' ? 'Imprimiendo (Bambu no informa el detalle de esta impresión).' : i.estado === 'FAIL' ? 'La última impresión falló: revisá la cama antes de mandar otra.' : i.online ? 'Lista para imprimir.' : 'Apagada o sin conexión.'}</div>}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, fontSize: 12 }}>
                    <div><div style={{ color: 'var(--color-muted)' }}>Horas en la nube</div><b>{num(i.horasTotales, 1)} h</b></div>
                    <div><div style={{ color: 'var(--color-muted)' }}>Impresiones</div><b>{i.impresiones}</b>{i.fallidas ? <span style={{ color: 'var(--color-accent-red)' }}> · {i.fallidas} fallas</span> : null}</div>
                    <div><div style={{ color: 'var(--color-muted)' }}>30 días</div><b>{num(i.horas30, 1)} h · {i.gramos30} g</b></div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: '1px solid var(--color-border)', paddingTop: 10 }}>
                    <select value={vinc?.id || ''} onChange={e => vincular(i.id, e.target.value)} style={{ ...input, height: 34, flex: 1 }}>
                      <option value="">Es la impresora…</option>{imps.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                    </select>
                    {vinc && i.horasTotales > (vinc.horas_impresion || 0) && <button style={{ ...btn(), height: 34 }} onClick={() => usarHoras(vinc.id, i.horasTotales)} title={`Hoy tiene cargadas ${vinc.horas_impresion} h`}>Usar {num(i.horasTotales)} h</button>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Seccion>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, alignItems: 'start' }}>
        <Seccion titulo="Últimas impresiones" pad={false}>
          {(est.ultimas || []).length === 0 ? <div style={{ padding: 20, color: 'var(--color-muted)' }}>Sin impresiones registradas.</div> : est.ultimas!.map((t, k) => (
            <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 20px', borderTop: k ? '1px solid var(--color-border)' : 'none', fontSize: 13 }}>
              <div style={{ display: 'flex', gap: 2 }}>{t.colores.slice(0, 4).map((c, j) => <span key={j} title={`${c.tipo} ${c.gramos} g`} style={{ width: 12, height: 12, borderRadius: 3, background: '#' + (c.color || 'ccc'), border: '1px solid var(--color-border)' }} />)}</div>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.titulo}</div><div style={{ color: 'var(--color-muted)', fontSize: 12 }}>{t.impresora} · {fechaHora(t.inicio)}</div></div>
              <span style={{ whiteSpace: 'nowrap' }}>{Math.floor(t.minutos / 60)}h {t.minutos % 60}m · {t.gramos} g</span>
              {!t.ok && <Pill tono="rojo">Falló</Pill>}
            </div>
          ))}
        </Seccion>
        <Seccion titulo="Filamento usado (30 días)">
          {(est.filamento30 || []).length === 0 ? <span style={{ color: 'var(--color-muted)' }}>Sin datos de AMS.</span> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {est.filamento30!.slice(0, 10).map((f, k) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <span style={{ width: 18, height: 18, borderRadius: 5, background: '#' + (f.color || 'ccc'), border: '1px solid var(--color-border)' }} />
                  <span style={{ flex: 1 }}>{f.tipo || 'Filamento'} <span style={{ color: 'var(--color-muted)' }}>#{f.color}</span></span>
                  <b>{f.gramos >= 1000 ? `${num(f.gramos / 1000, 2)} kg` : `${f.gramos} g`}</b>
                </div>
              ))}
            </div>
          )}
          <p style={{ fontSize: 12, color: 'var(--color-muted)', margin: '12px 0 0' }}>Sirve para comparar con lo que tenés cargado en Filamentos y saber qué colores se están gastando más.</p>
        </Seccion>
      </div>
    </>
  )
}
