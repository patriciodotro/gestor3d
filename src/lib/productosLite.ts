// Lectura simple de productos para las pantallas de produccion, precios y finanzas.
import { supabase } from './supabase'

export type ProductoLite = {
  id: string
  nombre: string
  marca?: string | null
  categoria?: string | null
  foto_url?: string | null
  precio?: number | null
  precio_mercadolibre?: number | null
  costo_total?: number | null
  gramos?: number | null
  tiempo_horas?: number | null
  minutos_impresion?: number | null
  filamento_material?: string | null
  filamento_color?: string | null
  partes?: { filMaterial?: string; filColor?: string; filamentoTipo?: string; gramos?: number }[] | null
  stock?: number | null
  stock_listo?: number | null
  stock_empacado?: number | null
  stock_full?: number | null
  stock_minimo?: number | null
}

export async function traerProductos(): Promise<ProductoLite[]> {
  const { data } = await supabase.from('productos').select('*').order('nombre')
  return (data || []) as ProductoLite[]
}

// Filamento principal del producto, para agrupar la cola de impresion por color.
export function filamentoDe(p: ProductoLite) {
  const parte = p.partes?.[0]
  const mat = parte?.filMaterial || p.filamento_material || ''
  const col = parte?.filColor || p.filamento_color || ''
  if (!col && !mat) return 'Color a elección'
  return [mat, col].filter(Boolean).join(' ')
}

export const minutosDe = (p: ProductoLite) => (p.tiempo_horas || 0) * 60 + (p.minutos_impresion || 0)
export const stockCasa = (p: ProductoLite) => (p.stock_listo || 0) + (p.stock_empacado || 0)

export type Tarea = { tipo: 'Producir' | 'Empacar'; p: ProductoLite; cantidad: number; minutos: number; filamento: string }

// Reglas: el minimo se cuenta sobre lo que hay en casa (listo + empacado).
// Si falta empacado y hay listos -> Empacar. Si no alcanza con lo que hay -> Producir.
export function calcularTareas(productos: ProductoLite[]): Tarea[] {
  const out: Tarea[] = []
  for (const p of productos) {
    const min = p.stock_minimo || 0
    if (!min) continue
    const listo = p.stock_listo || 0
    const emp = p.stock_empacado || 0
    const faltaEmp = Math.max(0, min - emp)
    const empacar = Math.min(listo, faltaEmp)
    if (empacar > 0) out.push({ tipo: 'Empacar', p, cantidad: empacar, minutos: 0, filamento: filamentoDe(p) })
    const producir = Math.max(0, min - (listo + emp))
    if (producir > 0) out.push({ tipo: 'Producir', p, cantidad: producir, minutos: minutosDe(p) * producir, filamento: filamentoDe(p) })
  }
  return out
}

