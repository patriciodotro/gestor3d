'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// ─── Tipos ────────────────────────────────────────────────────────────────────

type Filamento = {
  id: string
  material: string
  tipo: string
  marca: string
  color: string
  nivel: string
  estante: string
  posicion: string
  en_uso: boolean
}

type Maestro = {
  id: string
  categoria: string
  valor: string
  orden: number
}

type MaestrosMap = Record<string, string[]>

type SortKey = keyof Omit<Filamento, 'id' | 'en_uso'>
type Tab = 'filamentos' | 'maestros'

// ─── Constantes que NO van a Supabase ────────────────────────────────────────

const POSICIONES = [
  'AD 1','AD 2','AD 3','AD 4','AD 5','AD 6','AD 7','AD 8','AD 9','AD 10',
  'AD 11','AD 12','AD 13','AD 14','AD 15','AD 16','AD 17','AD 18','AD 19','AD 20','AD 21',
  'AT 1','AT 2','AT 3','AT 4','AT 5','AT 6','AT 7','AT 8','AT 9','AT 10',
  'AT 11','AT 12','AT 13','AT 14','AT 15','AT 16','AT 17','AT 18','AT 19','AT 20','AT 21',
]

// Cantidad máxima de posiciones (por prefijo AD/AT) que existen físicamente en cada estante.
// Los estantes que no aparecen acá (ej. "Rack") usan el rango completo de POSICIONES.
const CAPACIDAD_ESTANTE: Record<string, number> = {
  'Estante Alto':  11,
  'Estante Medio': 8,
  'Estante Bajo':  11,
}

const numeroPosicion = (p: string) => parseInt(p.split(' ')[1] ?? '0', 10)
const i_num = (p: string) => p.split(' ')[1] ?? p

const NIVEL_COLOR: Record<string, string> = {
  'Cerrado':      'bg-[var(--color-accent-blue-bg)] text-[#1E3A8A]',
  'Lleno':        'bg-[#E6F4EA] text-[#166534]',
  'Tres cuartos': 'bg-[#E6F4EA] text-[#166534]',
  'Medio':        'bg-[#FEF3C7] text-[#92400E]',
  'Poco':         'bg-[var(--color-accent-red-bg)] text-[#b91c1c]',
}

const NIVEL_DOT: Record<string, string> = {
  'Cerrado':      'bg-[#1d4ed8]',
  'Lleno':        'bg-[#15803d]',
  'Tres cuartos': 'bg-[#047857]',
  'Medio':        'bg-[#a16207]',
  'Poco':         'bg-[#b91c1c]',
}

// Color aproximado para dibujar el circulo de cada bobina segun el nombre del color.
const COLOR_HEX: [string, string][] = [
  ['negro', '#1C1B19'], ['blanco', '#F4F3EF'], ['gris', '#8A867C'], ['plata', '#C0C0C0'], ['rojo', '#C62828'],
  ['bordo', '#7B1E2B'], ['naranja', '#EA7A12'], ['amarillo', '#F2B705'], ['dorado', '#C9A227'], ['verde', '#2E7D4F'],
  ['celeste', '#7CC4E8'], ['azul', '#1F4FA3'], ['violeta', '#6D3FB5'], ['lila', '#B79CE0'], ['rosa', '#EC8DB5'],
  ['fucsia', '#D6337F'], ['marron', '#7A4E2D'], ['madera', '#A47148'], ['beige', '#E3D3B5'], ['piel', '#E8C1A0'],
  ['transparente', '#DCEBF3'], ['natural', '#EEE6D4'], ['cobre', '#B5673A'], ['bronce', '#9C6B30'],
]
const colorHex = (nombre: string) => {
  const n = (nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return COLOR_HEX.find(([k]) => n.includes(k))?.[1] ?? '#D5D2CA'
}
// Cuanto "lleno" esta cada nivel, para la barra de la tarjeta (0 a 4).
const NIVEL_PESO: Record<string, number> = { 'Cerrado': 4, 'Lleno': 4, 'Tres cuartos': 3, 'Medio': 2, 'Poco': 1 }

const CATEGORIAS: { key: string; label: string }[] = [
  { key: 'materiales', label: 'Materiales' },
  { key: 'tipos',      label: 'Tipos' },
  { key: 'marcas',     label: 'Marcas' },
  { key: 'colores',    label: 'Colores' },
  { key: 'estantes',   label: 'Estantes' },
  { key: 'niveles',    label: 'Niveles' },
]

const EMPTY_FILAMENTO = (m: MaestrosMap): Omit<Filamento, 'id'> => ({
  material: m.materiales?.[0] ?? 'PLA',
  tipo:     m.tipos?.[0]     ?? 'Normal',
  marca:    m.marcas?.[0]    ?? 'Grilon3',
  color:    m.colores?.[0]   ?? 'Negro',
  nivel:    m.niveles?.[0]   ?? 'Lleno',
  estante:  m.estantes?.[0]  ?? 'Rack',
  posicion: 'AT 1',
  en_uso:   false,
})

// ─── Componente principal ─────────────────────────────────────────────────────

export default function FilamentosPage() {
  // — Filamentos
  const [filamentos, setFilamentos] = useState<Filamento[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<Omit<Filamento, 'id'> | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newDraft, setNewDraft] = useState<Omit<Filamento, 'id'> | null>(null)
  const [search, setSearch] = useState('')
  const [filterMaterial, setFilterMaterial] = useState('')
  const [filterEstante, setFilterEstante] = useState('')
  const [filterTipo, setFilterTipo] = useState('')
  const [filterMarca, setFilterMarca] = useState('')
  const [filterColor, setFilterColor] = useState('')
  const [filterNivel, setFilterNivel] = useState('')
  const [filterEnUso, setFilterEnUso] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('posicion')
  const [sortAsc, setSortAsc] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('filamentos')
  const [vista, setVista] = useState<'tarjetas' | 'tabla'>('tarjetas')

  // — Maestros
  const [maestrosMap, setMaestrosMap] = useState<MaestrosMap>({})
  const [maestrosRaw, setMaestrosRaw] = useState<Maestro[]>([])
  const [loadingMaestros, setLoadingMaestros] = useState(true)
  const [editingMaestro, setEditingMaestro] = useState<string | null>(null)
  const [newValor, setNewValor] = useState('')
  const [savingMaestro, setSavingMaestro] = useState(false)
  const [deleteConfirmMaestro, setDeleteConfirmMaestro] = useState<string | null>(null)
  const [nuevoPorCat, setNuevoPorCat] = useState<Record<string, string>>({})
  // Ficha: bobina abierta para editar desde una tarjeta
  const [fichaId, setFichaId] = useState<string | null>(null)
  const [borrarFicha, setBorrarFicha] = useState(false)

  // ─── Carga ────────────────────────────────────────────────────────────────

  const fetchFilamentos = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('filamentos').select('*').order('estante').order('posicion')
    if (!error && data) setFilamentos(data)
    setLoading(false)
  }, [])

  const fetchMaestros = useCallback(async () => {
    setLoadingMaestros(true)
    const { data, error } = await supabase
      .from('maestros').select('*').order('orden')
    if (!error && data) {
      setMaestrosRaw(data)
      const map: MaestrosMap = {}
      for (const row of data) {
        if (!map[row.categoria]) map[row.categoria] = []
        map[row.categoria].push(row.valor)
      }
      setMaestrosMap(map)
    }
    setLoadingMaestros(false)
  }, [])

  useEffect(() => {
    fetchFilamentos()
    fetchMaestros()
  }, [fetchFilamentos, fetchMaestros])

  // ─── Maestros: agregar ────────────────────────────────────────────────────

  const handleAddMaestro = async (categoria: string, valorDirecto?: string) => {
    const valor = (valorDirecto ?? newValor).trim()
    if (!valor) return
    setSavingMaestro(true)
    const existentes = maestrosRaw.filter(m => m.categoria === categoria)
    const maxOrden = existentes.length ? Math.max(...existentes.map(m => m.orden)) : 0
    const { data, error } = await supabase
      .from('maestros')
      .insert({ categoria, valor, orden: maxOrden + 1 })
      .select().single()
    if (!error && data) {
      setMaestrosRaw(prev => [...prev, data])
      setMaestrosMap(prev => ({
        ...prev,
        [categoria]: [...(prev[categoria] ?? []), valor],
      }))
      setNewValor('')
      setNuevoPorCat(prev => ({ ...prev, [categoria]: '' }))
    }
    setSavingMaestro(false)
  }

  // ─── Maestros: eliminar ───────────────────────────────────────────────────

  const handleDeleteMaestro = async (id: string, categoria: string, valor: string) => {
    setSavingMaestro(true)
    const { error } = await supabase.from('maestros').delete().eq('id', id)
    if (!error) {
      setMaestrosRaw(prev => prev.filter(m => m.id !== id))
      setMaestrosMap(prev => ({
        ...prev,
        [categoria]: (prev[categoria] ?? []).filter(v => v !== valor),
      }))
    }
    setDeleteConfirmMaestro(null)
    setSavingMaestro(false)
  }

  // ─── Filamentos: filtrar + ordenar ───────────────────────────────────────

  // Chequea todos los filtros activos salvo el que se pasa en `omitir` — así el propio filtro
  // no se restringe a sí mismo cuando calculamos qué opciones mostrarle.
  type CampoFiltro = 'estante' | 'material' | 'tipo' | 'marca' | 'color' | 'nivel'
  const pasaFiltros = (f: Filamento, omitir?: CampoFiltro) => {
    const q = search.toLowerCase()
    const matchSearch = !q || [f.material, f.tipo, f.marca, f.color, f.estante, f.posicion]
      .some(v => v.toLowerCase().includes(q))
    return matchSearch
      && (omitir === 'estante'  || !filterEstante  || f.estante  === filterEstante)
      && (omitir === 'material' || !filterMaterial || f.material === filterMaterial)
      && (omitir === 'tipo'     || !filterTipo     || f.tipo     === filterTipo)
      && (omitir === 'marca'    || !filterMarca    || f.marca    === filterMarca)
      && (omitir === 'color'    || !filterColor    || f.color    === filterColor)
      && (omitir === 'nivel'    || !filterNivel    || f.nivel    === filterNivel)
      && (!filterEnUso || f.en_uso)
  }

  // Opciones que le mostramos a cada select de filtro: solo los valores que existen en el
  // inventario una vez aplicados el resto de los filtros activos (filtros "en cascada").
  const getOpcionesFiltro = (campo: CampoFiltro) =>
    Array.from(new Set(filamentos.filter(f => pasaFiltros(f, campo)).map(f => f[campo]))).sort((a, b) => a.localeCompare(b))

  const filtered = filamentos
    .filter(f => pasaFiltros(f))
    .sort((a, b) => {
      const va = a[sortKey] ?? ''
      const vb = b[sortKey] ?? ''
      return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
    })

  // Si al cambiar un filtro alguno de los otros queda con un valor que ya no existe entre las
  // opciones disponibles, lo reseteamos a "Todos" en vez de dejarlo aplicado "a ciegas".
  useEffect(() => {
    if (filterEstante  && !getOpcionesFiltro('estante').includes(filterEstante))   setFilterEstante('')
    if (filterMaterial && !getOpcionesFiltro('material').includes(filterMaterial)) setFilterMaterial('')
    if (filterTipo     && !getOpcionesFiltro('tipo').includes(filterTipo))         setFilterTipo('')
    if (filterMarca    && !getOpcionesFiltro('marca').includes(filterMarca))       setFilterMarca('')
    if (filterColor    && !getOpcionesFiltro('color').includes(filterColor))       setFilterColor('')
    if (filterNivel    && !getOpcionesFiltro('nivel').includes(filterNivel))       setFilterNivel('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filamentos, search, filterEstante, filterMaterial, filterTipo, filterMarca, filterColor, filterNivel, filterEnUso])

  // Posiciones libres de un estante, respetando su capacidad física (opcionalmente incluye una
  // posición aunque esté "ocupada", útil para no perder la selección actual al editar)
  const getPosicionesDisponibles = (estante: string, incluir?: string) => {
    const max = CAPACIDAD_ESTANTE[estante]
    return POSICIONES.filter(p => {
      if (max && numeroPosicion(p) > max) return false
      return p === incluir || !filamentos.some(f => f.estante === estante && f.posicion === p)
    })
  }

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc)
    else { setSortKey(key); setSortAsc(true) }
  }

  // ─── Filamentos: CRUD ─────────────────────────────────────────────────────

  const handleSaveEdit = async (id: string) => {
    if (!editDraft) return
    setSaving(id)
    const { error } = await supabase.from('filamentos').update(editDraft).eq('id', id)
    if (!error) {
      setFilamentos(prev => prev.map(f => f.id === id ? { ...f, ...editDraft } : f))
      setEditingId(null)
    }
    setSaving(null)
  }

  const handleAdd = async () => {
    if (!newDraft) return
    setSaving('new')
    const { data, error } = await supabase.from('filamentos').insert(newDraft).select().single()
    if (!error && data) {
      setFilamentos(prev => [...prev, data])
      setShowAdd(false)
      setNewDraft(null)
    }
    setSaving(null)
  }

  const handleDelete = async (id: string) => {
    setSaving(id)
    const { error } = await supabase.from('filamentos').delete().eq('id', id)
    if (!error) setFilamentos(prev => prev.filter(f => f.id !== id))
    setDeleteConfirm(null)
    setSaving(null)
  }

  const handleToggleEnUso = async (id: string, current: boolean) => {
    setFilamentos(prev => prev.map(f => f.id === id ? { ...f, en_uso: !current } : f))
    const { error } = await supabase.from('filamentos').update({ en_uso: !current }).eq('id', id)
    if (error) setFilamentos(prev => prev.map(f => f.id === id ? { ...f, en_uso: current } : f))
  }

  const abrirFicha = (f: Filamento) => {
    const { id, ...rest } = f
    setFichaId(id)
    setEditDraft(rest)
    setBorrarFicha(false)
  }
  const guardarFicha = async () => {
    if (!fichaId) return
    await handleSaveEdit(fichaId)
    setFichaId(null)
  }

  const handleSetNivel = async (id: string, nivel: string) => {
    const anterior = filamentos.find(f => f.id === id)?.nivel
    setFilamentos(prev => prev.map(f => f.id === id ? { ...f, nivel } : f))
    const { error } = await supabase.from('filamentos').update({ nivel }).eq('id', id)
    if (error && anterior) setFilamentos(prev => prev.map(f => f.id === id ? { ...f, nivel: anterior } : f))
  }

  // ─── Contadores ───────────────────────────────────────────────────────────

  const niveles = maestrosMap.niveles ?? ['Cerrado', 'Lleno', 'Tres cuartos', 'Medio', 'Poco']
  const contadores = niveles.map(n => ({ nivel: n, count: filamentos.filter(f => f.nivel === n).length }))
  const enUsoCount = filamentos.filter(f => f.en_uso).length

  // ─── Sub-componentes ──────────────────────────────────────────────────────

  const SortIcon = ({ col }: { col: SortKey }) => (
    <span className="ml-1 text-xs opacity-40">
      {sortKey === col ? (sortAsc ? '↑' : '↓') : '↕'}
    </span>
  )

  const SelectCell = ({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) => (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full text-sm border border-[var(--color-border)] rounded px-1 py-0.5 bg-[var(--color-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent)]"
    >
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="max-w-[1180px] mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight text-[var(--color-text)]">Filamentos</h1>
          <p className="text-sm text-[var(--color-muted)] mt-0.5">
            {filamentos.length} bobinas en stock · {filtered.length} mostrando
            {enUsoCount > 0 && <span className="ml-2 text-[#c2410c] font-medium">· {enUsoCount} en uso</span>}
          </p>
        </div>
        <button
          onClick={() => {
            const draft = EMPTY_FILAMENTO(maestrosMap)
            const disponibles = getPosicionesDisponibles(draft.estante)
            setNewDraft({ ...draft, posicion: disponibles[0] ?? '' })
            setShowAdd(true)
          }}
          className="flex items-center gap-2 bg-[var(--color-brand)] hover:bg-black text-white text-sm font-semibold px-5 h-11 rounded-[10px] transition-colors"
        >
          + Agregar filamento
        </button>
      </div>

      {/* Resumen */}
      {(() => {
        const poco = filamentos.filter(f => f.nivel === 'Poco').length
        const cerradas = filamentos.filter(f => f.nivel === 'Cerrado').length
        const total = filamentos.length || 1
        const kpis = [
          { titulo: 'Bobinas en total', valor: filamentos.length, detalle: `${new Set(filamentos.map(f => f.color)).size} colores distintos`, color: 'var(--color-text)', onClick: () => { setFilterNivel(''); setFilterEnUso(false) } },
          { titulo: 'En las impresoras', valor: enUsoCount, detalle: 'Cargadas ahora', color: 'var(--color-accent-blue)', onClick: () => setFilterEnUso(!filterEnUso) },
          { titulo: 'Por acabarse', valor: poco, detalle: poco ? 'Conviene reponer' : 'Nada urgente', color: poco ? 'var(--color-accent-red)' : 'var(--color-accent-green)', onClick: () => setFilterNivel(filterNivel === 'Poco' ? '' : 'Poco') },
          { titulo: 'Sin abrir', valor: cerradas, detalle: 'Reserva cerrada', color: 'var(--color-text)', onClick: () => setFilterNivel(filterNivel === 'Cerrado' ? '' : 'Cerrado') },
        ]
        const SEG: Record<string, string> = { 'Cerrado': '#1E3A8A', 'Lleno': '#16A34A', 'Tres cuartos': '#6CC08B', 'Medio': '#E8B400', 'Poco': '#DC2626' }
        return (
          <div className="flex flex-col gap-3 mb-6">
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              {kpis.map(k => (
                <button key={k.titulo} onClick={k.onClick} className="text-left bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-4 py-3 hover:border-[var(--color-border-hover)] transition-colors">
                  <div className="text-[13px] text-[var(--color-muted)]">{k.titulo}</div>
                  <div className="text-[28px] font-bold tracking-tight leading-tight" style={{ color: k.color }}>{k.valor}</div>
                  <div className="text-xs text-[var(--color-muted)]">{k.detalle}</div>
                </button>
              ))}
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-4 py-3 flex flex-col gap-2.5">
              <div className="flex h-3 rounded-full overflow-hidden bg-[var(--color-surface-hover)]">
                {contadores.filter(c => c.count > 0).map(({ nivel, count }) => (
                  <button key={nivel} title={`${count} ${nivel}`} onClick={() => setFilterNivel(filterNivel === nivel ? '' : nivel)}
                    style={{ width: `${(count / total) * 100}%`, background: SEG[nivel] ?? '#A8A29E', opacity: filterNivel && filterNivel !== nivel ? 0.3 : 1 }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {contadores.filter(c => c.count > 0).map(({ nivel, count }) => (
                  <button key={nivel} onClick={() => setFilterNivel(filterNivel === nivel ? '' : nivel)}
                    className={`flex items-center gap-1.5 text-sm ${filterNivel && filterNivel !== nivel ? 'opacity-40' : ''}`}>
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: SEG[nivel] ?? '#A8A29E' }} />
                    <b>{count}</b><span className="text-[var(--color-muted)]">{nivel === 'Tres cuartos' ? '3/4' : nivel}</span>
                  </button>
                ))}
                <span className="text-xs text-[var(--color-muted)] ml-auto self-center">Tocá un nivel para filtrar</span>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Tabs */}
      <div className="flex gap-6 border-b border-[var(--color-border)] mb-5">
        {(['filamentos', 'maestros'] as Tab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`pb-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-[var(--color-accent)] text-[var(--color-text)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {tab === 'filamentos' ? 'Filamentos' : 'Maestros y ubicaciones'}
          </button>
        ))}
      </div>

      {/* ══════════ TAB FILAMENTOS ══════════ */}
      {activeTab === 'filamentos' && (
        <>
          {/* Filtros */}
          <div className="flex flex-wrap gap-3 mb-5">
            <input
              type="text" placeholder="Buscar…" value={search}
              onChange={e => setSearch(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] w-44"
            />
            <select value={filterEstante} onChange={e => setFilterEstante(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todos los estantes</option>
              {getOpcionesFiltro('estante').map(e => <option key={e}>{e}</option>)}
            </select>
            <select value={filterMaterial} onChange={e => setFilterMaterial(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todos los materiales</option>
              {getOpcionesFiltro('material').map(m => <option key={m}>{m}</option>)}
            </select>
            <select value={filterTipo} onChange={e => setFilterTipo(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todos los tipos</option>
              {getOpcionesFiltro('tipo').map(t => <option key={t}>{t}</option>)}
            </select>
            <select value={filterMarca} onChange={e => setFilterMarca(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todas las marcas</option>
              {getOpcionesFiltro('marca').map(m => <option key={m}>{m}</option>)}
            </select>
            <select value={filterColor} onChange={e => setFilterColor(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todos los colores</option>
              {getOpcionesFiltro('color').map(c => <option key={c}>{c}</option>)}
            </select>
            <select value={filterNivel} onChange={e => setFilterNivel(e.target.value)}
              className="border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]">
              <option value="">Todos los niveles</option>
              {getOpcionesFiltro('nivel').map(n => <option key={n}>{n}</option>)}
            </select>
            <button
              onClick={() => setFilterEnUso(!filterEnUso)}
              className={`flex items-center gap-1.5 border rounded-lg px-3 py-1.5 text-sm transition-colors ${
                filterEnUso ? 'bg-[var(--color-accent-orange-bg)] border-[#c2410c]/40 text-[#c2410c] font-medium' : 'border-[var(--color-border)] text-[var(--color-muted)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              <span className="inline-block w-2 h-2 rounded-full bg-orange-400" /> En uso
            </button>
            {(search || filterMaterial || filterEstante || filterTipo || filterMarca || filterColor || filterNivel || filterEnUso) && (
              <button
                onClick={() => { setSearch(''); setFilterMaterial(''); setFilterEstante(''); setFilterTipo(''); setFilterMarca(''); setFilterColor(''); setFilterNivel(''); setFilterEnUso(false) }}
                className="text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] underline"
              >Limpiar</button>
            )}
          </div>

          <div className="flex justify-end mb-3">
            <div className="inline-flex rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              {(['tarjetas', 'tabla'] as const).map(v => (
                <button key={v} onClick={() => setVista(v)}
                  className={`px-3 py-1.5 text-sm rounded-lg font-medium ${vista === v ? 'bg-[var(--color-brand)] text-white' : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}>
                  {v === 'tarjetas' ? 'Tarjetas' : 'Tabla (editar)'}
                </button>
              ))}
            </div>
          </div>

          {/* Tarjetas */}
          {!loading && vista === 'tarjetas' && (
            filtered.length === 0
              ? <div className="text-center py-16 text-[var(--color-muted)]">No hay bobinas con estos filtros.</div>
              : <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
                  {filtered.map(f => {
                    const peso = NIVEL_PESO[f.nivel] ?? 0
                    return (
                      <div key={f.id} onClick={() => abrirFicha(f)} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3 cursor-pointer hover:border-[var(--color-border-hover)] hover:shadow-sm transition">
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: colorHex(f.color), boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)' }}>
                            <span className="w-3.5 h-3.5 rounded-full bg-white/85" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold leading-snug">{f.material} {f.color}</div>
                            <div className="text-[13px] text-[var(--color-muted)]">{f.marca}{f.tipo && f.tipo !== 'Normal' ? ` · ${f.tipo}` : ''}</div>
                          </div>
                          <button onClick={e => { e.stopPropagation(); handleToggleEnUso(f.id, f.en_uso) }}
                            className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${f.en_uso ? 'bg-[var(--color-accent-blue-bg)] text-[var(--color-accent-blue)]' : 'bg-[var(--color-surface-hover)] text-[var(--color-muted)]'}`}>
                            {f.en_uso ? 'En uso' : 'Guardada'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-[13px] bg-[var(--color-surface-2)] rounded-lg px-2.5 py-1.5">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-[var(--color-muted)] shrink-0"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                          <span><b>{f.estante}</b> · posición <b>{f.posicion}</b></span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${NIVEL_COLOR[f.nivel] ?? 'bg-[var(--color-surface-hover)] text-[var(--color-muted)]'}`}>{f.nivel}</span>
                          <div className="flex gap-1" aria-hidden="true">
                            {[1, 2, 3, 4].map(i => (
                              <span key={i} className="w-6 h-2 rounded-full" style={{ background: i <= peso ? (peso <= 1 ? '#DC2626' : peso === 2 ? '#E8B400' : '#16A34A') : 'var(--color-border)' }} />
                            ))}
                          </div>
                        </div>
                        <div role="group" aria-label="Cambiar nivel" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${niveles.length}, minmax(0, 1fr))` }}>
                          {niveles.map(n => (
                            <button key={n} onClick={e => { e.stopPropagation(); handleSetNivel(f.id, n) }}
                              className={`h-9 rounded-lg text-[11px] font-semibold border ${f.nivel === n ? 'border-[var(--color-text)] bg-[var(--color-brand-light)]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-hover)]'}`}>
                              {n === 'Tres cuartos' ? '3/4' : n}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
          )}

          {/* Tabla */}
          {loading ? (
            <div className="flex items-center justify-center h-48 text-[var(--color-muted-2)]">Cargando…</div>
          ) : vista === 'tabla' && (
            <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-surface-2)] border-b border-[var(--color-border)]">
                  <tr>
                    {([
                      ['posicion','Posición'],['estante','Estante'],['material','Material'],
                      ['tipo','Tipo'],['marca','Marca'],['color','Color'],['nivel','Nivel'],
                    ] as [SortKey, string][]).map(([key, label]) => (
                      <th key={key} onClick={() => handleSort(key)}
                        className="text-left px-4 py-3 font-medium text-[var(--color-muted)] cursor-pointer hover:text-[var(--color-text)] select-none whitespace-nowrap">
                        {label}<SortIcon col={key} />
                      </th>
                    ))}
                    <th className="px-4 py-3 text-center font-medium text-[var(--color-muted)] whitespace-nowrap">En uso</th>
                    <th className="px-4 py-3 text-right font-medium text-[var(--color-muted)]">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-surface-hover)]">
                  {filtered.length === 0 && (
                    <tr><td colSpan={9} className="text-center py-12 text-[var(--color-muted-2)]">No hay filamentos que coincidan.</td></tr>
                  )}
                  {filtered.map(f => (
                    <tr key={f.id} className={`transition-colors ${f.en_uso ? 'bg-[var(--color-accent-orange-bg)] hover:bg-orange-100' : editingId === f.id ? 'bg-[var(--color-accent-blue-bg)]' : 'hover:bg-[var(--color-surface-2)]'}`}>
                      {editingId === f.id && editDraft ? (
                        <>
                          <td className="px-3 py-2"><SelectCell value={editDraft.posicion} options={POSICIONES} onChange={v => setEditDraft(d => d ? { ...d, posicion: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.estante} options={maestrosMap.estantes ?? []} onChange={v => setEditDraft(d => d ? { ...d, estante: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.material} options={maestrosMap.materiales ?? []} onChange={v => setEditDraft(d => d ? { ...d, material: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.tipo} options={maestrosMap.tipos ?? []} onChange={v => setEditDraft(d => d ? { ...d, tipo: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.marca} options={maestrosMap.marcas ?? []} onChange={v => setEditDraft(d => d ? { ...d, marca: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.color} options={maestrosMap.colores ?? []} onChange={v => setEditDraft(d => d ? { ...d, color: v } : d)} /></td>
                          <td className="px-3 py-2"><SelectCell value={editDraft.nivel} options={maestrosMap.niveles ?? []} onChange={v => setEditDraft(d => d ? { ...d, nivel: v } : d)} /></td>
                          <td className="px-3 py-2 text-center">
                            <input type="checkbox" checked={editDraft.en_uso}
                              onChange={e => setEditDraft(d => d ? { ...d, en_uso: e.target.checked } : d)}
                              className="w-4 h-4 accent-orange-500" />
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <button onClick={() => handleSaveEdit(f.id)} disabled={saving === f.id}
                              className="text-xs bg-[var(--color-brand)] hover:bg-black text-white px-3 py-1 rounded-md mr-1 disabled:opacity-50">
                              {saving === f.id ? '…' : 'Guardar'}
                            </button>
                            <button onClick={() => setEditingId(null)} className="text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] px-2 py-1">Cancelar</button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 font-mono text-xs text-[var(--color-muted)]">{f.posicion}</td>
                          <td className="px-4 py-3 text-[var(--color-muted)]">{f.estante}</td>
                          <td className="px-4 py-3 font-medium text-[var(--color-text)]">{f.material}</td>
                          <td className="px-4 py-3 text-[var(--color-muted)]">{f.tipo}</td>
                          <td className="px-4 py-3 text-[var(--color-muted)]">{f.marca}</td>
                          <td className="px-4 py-3 text-[var(--color-text)]">{f.color}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${NIVEL_COLOR[f.nivel] ?? 'bg-[var(--color-surface-hover)] text-[var(--color-muted)]'}`}>
                              {f.nivel}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button onClick={() => handleToggleEnUso(f.id, f.en_uso)}
                              title={f.en_uso ? 'Marcar disponible' : 'Marcar en uso'}
                              className={`w-5 h-5 rounded border-2 flex items-center justify-center mx-auto transition-colors ${f.en_uso ? 'bg-orange-400 border-orange-400 text-white' : 'border-[var(--color-border)] hover:border-[#c2410c]/40'}`}>
                              {f.en_uso && (
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {deleteConfirm === f.id ? (
                              <>
                                <span className="text-xs text-[var(--color-muted)] mr-2">¿Eliminar?</span>
                                <button onClick={() => handleDelete(f.id)} disabled={saving === f.id}
                                  className="text-xs bg-[#dc2626] hover:bg-[#b91c1c] text-white px-2 py-1 rounded mr-1 disabled:opacity-50">Sí</button>
                                <button onClick={() => setDeleteConfirm(null)} className="text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] px-2 py-1">No</button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => { setEditingId(f.id); setEditDraft({ material: f.material, tipo: f.tipo, marca: f.marca, color: f.color, nivel: f.nivel, estante: f.estante, posicion: f.posicion, en_uso: f.en_uso }) }}
                                  className="text-xs text-[#1d4ed8] hover:text-[#93c5fd] px-2 py-1 mr-1">Editar</button>
                                <button onClick={() => setDeleteConfirm(f.id)} className="text-xs text-[#b91c1c] hover:text-[#b91c1c] px-2 py-1">Eliminar</button>
                              </>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ══════════ TAB MAESTROS ══════════ */}
      {activeTab === 'maestros' && (
        <div className="flex flex-col gap-6">
          {loadingMaestros ? (
            <div className="flex items-center justify-center h-48 text-[var(--color-muted-2)]">Cargando maestros…</div>
          ) : (
            <>
              <p className="text-sm text-[var(--color-muted)] -mt-2">Acá están las listas que aparecen en los desplegables (materiales, marcas, colores…) y el mapa de dónde está guardada cada bobina.</p>

              {/* Mapa de estantes */}
              <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[17px] font-semibold">Mapa de estantes</h3>
                  <span className="text-xs text-[var(--color-muted)]">AD = adelante · AT = atrás · tocá una bobina para editarla</span>
                </div>
                {(maestrosMap.estantes ?? []).map(estante => {
                  const max = CAPACIDAD_ESTANTE[estante] ?? 21
                  const enEstante = filamentos.filter(f => f.estante === estante)
                  const capacidad = max * 2
                  const pct = Math.round((enEstante.length / capacidad) * 100)
                  return (
                    <div key={estante} className="flex flex-col gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold w-36 shrink-0">{estante}</span>
                        <div className="flex-1 h-2 rounded-full bg-[var(--color-surface-hover)] overflow-hidden"><div className="h-full bg-[var(--color-accent)]" style={{ width: `${pct}%` }} /></div>
                        <span className="text-xs text-[var(--color-muted)] w-32 text-right">{enEstante.length} de {capacidad} ocupadas</span>
                      </div>
                      {['AD', 'AT'].map(pref => (
                        <div key={pref} className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--color-muted)] w-8">{pref}</span>
                          <div className="flex flex-wrap gap-1">
                            {Array.from({ length: max }, (_, i) => `${pref} ${i + 1}`).map(pos => {
                              const bob = enEstante.find(f => f.posicion === pos)
                              return bob ? (
                                <button key={pos} onClick={() => abrirFicha(bob)} title={`${pos}: ${bob.material} ${bob.color} (${bob.nivel})`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-semibold border border-black/10"
                                  style={{ background: colorHex(bob.color), color: ['Negro', 'Azul', 'Violeta', 'Rojo', 'Verde', 'Bordo', 'Marron'].some(c => bob.color.includes(c)) ? '#fff' : '#1C1B19' }}>
                                  {i_num(pos)}
                                </button>
                              ) : (
                                <span key={pos} title={`${pos}: libre`} className="w-8 h-8 rounded-lg border border-dashed border-[var(--color-border-hover)] flex items-center justify-center text-[10px] text-[var(--color-muted-2)]">{i_num(pos)}</span>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </section>

              {/* Listas */}
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
                {CATEGORIAS.map(({ key, label }) => {
                  const items = maestrosRaw.filter(m => m.categoria === key).sort((x, y) => x.orden - y.orden)
                  const enUsoPor = (v: string) => filamentos.filter(f => (f as any)[key === 'materiales' ? 'material' : key === 'tipos' ? 'tipo' : key === 'marcas' ? 'marca' : key === 'colores' ? 'color' : key === 'estantes' ? 'estante' : 'nivel'] === v).length
                  return (
                    <section key={key} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-[15px] font-semibold">{label}</h3>
                        <span className="text-xs text-[var(--color-muted)]">{items.length} opciones</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map(item => deleteConfirmMaestro === item.id ? (
                          <span key={item.id} className="inline-flex items-center gap-2 text-xs bg-[var(--color-accent-red-bg)] text-[var(--color-accent-red)] rounded-full pl-3 pr-1 py-1">
                            ¿Borrar {item.valor}?
                            <button onClick={() => handleDeleteMaestro(item.id, key, item.valor)} disabled={savingMaestro} className="font-bold px-2 py-0.5 rounded-full bg-white/70">Sí</button>
                            <button onClick={() => setDeleteConfirmMaestro(null)} className="px-2 py-0.5">No</button>
                          </span>
                        ) : (
                          <span key={item.id} className="group inline-flex items-center gap-1.5 text-[13px] bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full pl-2.5 pr-1.5 py-1">
                            {key === 'colores' && <span className="w-3 h-3 rounded-full border border-black/10" style={{ background: colorHex(item.valor) }} />}
                            {item.valor}
                            <span className="text-[11px] text-[var(--color-muted-2)]">{enUsoPor(item.valor) || ''}</span>
                            <button onClick={() => setDeleteConfirmMaestro(item.id)} title="Borrar" aria-label={`Borrar ${item.valor}`}
                              className="w-5 h-5 rounded-full text-[var(--color-muted-2)] hover:bg-[var(--color-accent-red-bg)] hover:text-[var(--color-accent-red)]">×</button>
                          </span>
                        ))}
                      </div>
                      <form onSubmit={e => { e.preventDefault(); handleAddMaestro(key, nuevoPorCat[key] ?? '') }} className="flex gap-2 mt-auto">
                        <input value={nuevoPorCat[key] ?? ''} onChange={e => setNuevoPorCat(p => ({ ...p, [key]: e.target.value }))}
                          placeholder={`Agregar a ${label.toLowerCase()}…`} aria-label={`Agregar a ${label}`}
                          className="flex-1 min-w-0 h-10 border border-[var(--color-border)] rounded-[10px] px-3 text-sm bg-[var(--color-surface)]" />
                        <button type="submit" disabled={savingMaestro || !(nuevoPorCat[key] ?? '').trim()}
                          className="h-10 px-4 rounded-[10px] bg-[var(--color-brand)] text-white text-sm font-semibold disabled:opacity-40">Agregar</button>
                      </form>
                    </section>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Ficha de bobina (editar desde tarjeta o mapa) */}
      {fichaId && editDraft && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setFichaId(null)}>
          <div className="bg-[var(--color-surface)] rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-5">
              <span className="w-11 h-11 rounded-full shrink-0" style={{ background: colorHex(editDraft.color), boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)' }} />
              <div className="flex-1">
                <h2 className="text-lg font-bold leading-tight">{editDraft.material} {editDraft.color}</h2>
                <p className="text-[13px] text-[var(--color-muted)]">{editDraft.estante} · posición {editDraft.posicion}</p>
              </div>
              <button onClick={() => setFichaId(null)} aria-label="Cerrar" className="w-9 h-9 rounded-full hover:bg-[var(--color-surface-hover)] text-xl">×</button>
            </div>
            <div className="space-y-3">
              {([
                ['Material', 'material', maestrosMap.materiales ?? []],
                ['Tipo', 'tipo', maestrosMap.tipos ?? []],
                ['Marca', 'marca', maestrosMap.marcas ?? []],
                ['Color', 'color', maestrosMap.colores ?? []],
                ['Nivel', 'nivel', maestrosMap.niveles ?? []],
                ['Estante', 'estante', maestrosMap.estantes ?? []],
              ] as [string, 'material' | 'tipo' | 'marca' | 'color' | 'nivel' | 'estante', string[]][]).map(([label, field, opts]) => (
                <div key={field} className="flex items-center gap-3">
                  <label className="text-sm text-[var(--color-muted)] w-20 shrink-0">{label}</label>
                  <select value={editDraft[field]} onChange={e => {
                    const v = e.target.value
                    setEditDraft(d => {
                      if (!d) return d
                      if (field !== 'estante') return { ...d, [field]: v }
                      const disp = getPosicionesDisponibles(v, d.estante === v ? d.posicion : undefined)
                      return { ...d, estante: v, posicion: disp.includes(d.posicion) ? d.posicion : (disp[0] ?? '') }
                    })
                  }} className="flex-1 h-10 border border-[var(--color-border)] rounded-[10px] px-3 text-sm bg-[var(--color-surface)]">
                    {(opts.includes(editDraft[field]) ? opts : [editDraft[field], ...opts]).map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
              <div className="flex items-center gap-3">
                <label className="text-sm text-[var(--color-muted)] w-20 shrink-0">Posición</label>
                <select value={editDraft.posicion} onChange={e => setEditDraft(d => d ? { ...d, posicion: e.target.value } : d)}
                  className="flex-1 h-10 border border-[var(--color-border)] rounded-[10px] px-3 text-sm bg-[var(--color-surface)]">
                  {getPosicionesDisponibles(editDraft.estante, filamentos.find(f => f.id === fichaId)?.estante === editDraft.estante ? filamentos.find(f => f.id === fichaId)?.posicion : undefined).map(o => <option key={o}>{o}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <span className="text-sm text-[var(--color-muted)] w-20 shrink-0">En uso</span>
                <input type="checkbox" checked={editDraft.en_uso} onChange={e => setEditDraft(d => d ? { ...d, en_uso: e.target.checked } : d)} className="w-5 h-5 accent-[#1C1B19]" />
              </label>
            </div>
            <div className="flex items-center gap-3 mt-6">
              {borrarFicha ? (
                <span className="flex items-center gap-2 text-sm text-[var(--color-accent-red)]">
                  ¿Borrar esta bobina?
                  <button onClick={() => { handleDelete(fichaId); setFichaId(null) }} className="font-semibold underline">Sí, borrar</button>
                  <button onClick={() => setBorrarFicha(false)} className="text-[var(--color-muted)]">No</button>
                </span>
              ) : (
                <button onClick={() => setBorrarFicha(true)} className="text-sm text-[var(--color-accent-red)] hover:underline">Borrar</button>
              )}
              <div className="flex-1" />
              <button onClick={() => setFichaId(null)} className="text-sm text-[var(--color-muted)] px-4 h-10">Cancelar</button>
              <button onClick={guardarFicha} disabled={saving === fichaId || !editDraft.posicion}
                className="bg-[var(--color-brand)] text-white text-sm font-semibold px-5 h-10 rounded-[10px] disabled:opacity-50">
                {saving === fichaId ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal agregar filamento */}
      {showAdd && newDraft && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--color-surface)] rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-[var(--color-text)] mb-5">Agregar filamento</h2>
            <div className="space-y-3">
              {([
                ['Material', 'material', maestrosMap.materiales ?? []],
                ['Tipo',     'tipo',     maestrosMap.tipos     ?? []],
                ['Marca',    'marca',    maestrosMap.marcas    ?? []],
                ['Color',    'color',    maestrosMap.colores   ?? []],
                ['Nivel',    'nivel',    maestrosMap.niveles   ?? []],
                ['Estante',  'estante',  maestrosMap.estantes  ?? []],
              ] as [string, keyof typeof newDraft, string[]][]).map(([label, field, opts]) => (
                <div key={field} className="flex items-center gap-3">
                  <label className="text-sm text-[var(--color-muted)] w-20 flex-shrink-0">{label}</label>
                  <select
                    value={newDraft[field] as string}
                    onChange={e => {
                      const value = e.target.value
                      setNewDraft(d => {
                        if (!d) return d
                        if (field !== 'estante') return { ...d, [field]: value }
                        // al cambiar de estante, recalculamos las posiciones libres
                        // y si la posición actual ya no está libre ahí, tomamos la primera disponible
                        const disponibles = getPosicionesDisponibles(value)
                        const posicion = disponibles.includes(d.posicion) ? d.posicion : (disponibles[0] ?? '')
                        return { ...d, estante: value, posicion }
                      })
                    }}
                    className="flex-1 border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent)]"
                  >
                    {opts.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
              {(() => {
                const disponibles = getPosicionesDisponibles(newDraft.estante)
                return (
                  <div className="flex items-center gap-3">
                    <label className="text-sm text-[var(--color-muted)] w-20 flex-shrink-0">Posición</label>
                    {disponibles.length > 0 ? (
                      <select
                        value={newDraft.posicion}
                        onChange={e => setNewDraft(d => d ? { ...d, posicion: e.target.value } : d)}
                        className="flex-1 border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm bg-[var(--color-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent)]"
                      >
                        {disponibles.map(o => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <p className="flex-1 text-xs text-[#b91c1c]">No hay posiciones libres en &quot;{newDraft.estante}&quot;.</p>
                    )}
                  </div>
                )
              })()}
              <div className="flex items-center gap-3">
                <label className="text-sm text-[var(--color-muted)] w-20 flex-shrink-0">En uso</label>
                <input type="checkbox" checked={newDraft.en_uso}
                  onChange={e => setNewDraft(d => d ? { ...d, en_uso: e.target.checked } : d)}
                  className="w-4 h-4 accent-orange-500" />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowAdd(false)} className="text-sm text-[var(--color-muted)] hover:text-[var(--color-text)] px-4 py-2">Cancelar</button>
              <button onClick={handleAdd} disabled={saving === 'new' || !newDraft.posicion}
                className="bg-[var(--color-brand)] hover:bg-black text-white text-sm font-medium px-5 py-2 rounded-lg transition-colors disabled:opacity-50">
                {saving === 'new' ? 'Guardando…' : 'Agregar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
