// Modelo de costos de Mercado Libre para estimar la ganancia real de cada venta.
// Valores por defecto tomados del reporte de facturacion de noviembre 2026; se editan en Precios.
export type CostosML = {
  comision: number      // % cargo por vender
  cuotas: number        // % costo por ofrecer cuotas (0 si no se ofrecen)
  iibb: number          // % Ingresos Brutos estimado (percepciones/retenciones)
  fijo: number          // $ costo por unidad vendida en productos baratos
  umbral: number        // $ desde donde el envio es gratis y lo paga el vendedor
  envio: number         // $ costo de envio promedio que paga el vendedor sobre el umbral
  margen: number        // % ganancia objetivo sobre el precio
}

export const COSTOS_ML_DEFAULT: CostosML = { comision: 14.35, cuotas: 8.9, iibb: 3, fijo: 3000, umbral: 33000, envio: 7000, margen: 30 }

export function desglose(precio: number, costo: number, c: CostosML) {
  const comision = (precio * c.comision) / 100
  const cuotas = (precio * c.cuotas) / 100
  const iibb = (precio * c.iibb) / 100
  const fijo = precio < c.umbral ? c.fijo : 0
  const envio = precio >= c.umbral ? c.envio : 0
  const cargosML = comision + cuotas + fijo + envio
  const ganancia = precio - cargosML - iibb - costo
  return { comision, cuotas, iibb, fijo, envio, cargosML, ganancia, margen: precio ? (ganancia / precio) * 100 : 0 }
}

// Precio que deja el margen objetivo, teniendo en cuenta el salto del umbral de envio gratis.
export function precioSugerido(costo: number, c: CostosML) {
  const pct = (c.comision + c.cuotas + c.iibb + c.margen) / 100
  if (pct >= 1) return null
  const bajo = (costo + c.fijo) / (1 - pct)
  if (bajo < c.umbral) return Math.ceil(bajo / 100) * 100
  const alto = (costo + c.envio) / (1 - pct)
  return Math.ceil(Math.max(alto, c.umbral) / 100) * 100
}
