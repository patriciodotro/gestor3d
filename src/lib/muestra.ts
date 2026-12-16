// Generador de la muestra de filamento (75 x 35 x 2 mm), con las mismas medidas que el modelo
// "Favorite Filament Sample" de MakerWorld que usa Pato: borde de 2 mm, agujero para colgar,
// muescas laterales, panel con marca / acabado / color, escalones de 0,2 a 1 mm y caja de material.
// Todas las medidas salieron del 3MF original (GST3D PLA MATTE Verde Militar).
import { zipSync, strToU8 } from 'fflate'

export type DatosMuestra = { marca: string; material: string; acabado: string; color: string }

// Tamanos de texto en "em" (mm): equivalen a text(size=7 / 5 / 6.5) de OpenSCAD con Liberation Sans Narrow Bold.
const EM = { marca: 7 * 1.3333, linea: 5 * 1.3333, material: 6.5 * 1.3333 }
// Espaciado entre letras medido en el original (las lineas chicas y el material van un poco mas juntas).
const ESP = { marca: 1, linea: 0.955, material: 0.96, numeros: 1 }
const ALTO_TEXTO = 0.6

type Ctx = { M: any; font: any }

// ---------- texto a poligonos ----------
// Arma el texto glifo por glifo (con kerning) y un factor de espaciado, para calzar con el modelo original.
function layout(font: any, txt: string, em: number, esp: number) {
  const glifos = font.stringToGlyphs(txt)
  const k = em / font.unitsPerEm
  let x = 0
  const pos: number[] = []
  glifos.forEach((g: any, i: number) => {
    pos.push(x)
    x += (g.advanceWidth || 0) * k * esp
    if (i < glifos.length - 1) x += font.getKerningValue(g, glifos[i + 1]) * k
  })
  return { glifos, pos, avance: x }
}

function textoAPoligonos(font: any, txt: string, em: number, esp: number): number[][][] {
  const { glifos, pos } = layout(font, txt, em, esp)
  const path = { commands: glifos.flatMap((g: any, i: number) => g.getPath(pos[i], 0, em).commands) }
  const polys: number[][][] = []
  let cur: number[][] = []
  let x0 = 0, y0 = 0
  const pasos = 10
  for (const c of path.commands) {
    if (c.type === 'M') { if (cur.length > 2) polys.push(cur); cur = [[c.x, -c.y]]; x0 = c.x; y0 = c.y }
    else if (c.type === 'L') { cur.push([c.x, -c.y]); x0 = c.x; y0 = c.y }
    else if (c.type === 'Q') {
      for (let i = 1; i <= pasos; i++) { const t = i / pasos, a = (1 - t) ** 2, b = 2 * (1 - t) * t, d = t * t; cur.push([a * x0 + b * c.x1 + d * c.x, -(a * y0 + b * c.y1 + d * c.y)]) }
      x0 = c.x; y0 = c.y
    } else if (c.type === 'C') {
      for (let i = 1; i <= pasos; i++) { const t = i / pasos, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, e = 3 * (1 - t) * t * t, d = t ** 3; cur.push([a * x0 + b * c.x1 + e * c.x2 + d * c.x, -(a * y0 + b * c.y1 + e * c.y2 + d * c.y)]) }
      x0 = c.x; y0 = c.y
    } else if (c.type === 'Z') { if (cur.length > 2) polys.push(cur); cur = [] }
  }
  if (cur.length > 2) polys.push(cur)
  return polys
}

// Texto ubicado: alineacion horizontal por ancho de avance (como OpenSCAD), vertical centrada en los glifos.
// Si no entra en anchoMax, se comprime solo a lo ancho.
function texto(ctx: Ctx, txt: string, em: number, x: number, y: number, h: 'izq' | 'der' | 'centro', anchoMax: number, esp = 1) {
  const { M, font } = ctx
  const limpio = txt.trim()
  if (!limpio) return null
  const polys = textoAPoligonos(font, limpio, em, esp)
  if (!polys.length) return null
  let cs = new M.CrossSection(polys, 'NonZero')
  const avance = layout(font, limpio, em, esp).avance
  const b = cs.bounds()
  const escala = avance > anchoMax ? anchoMax / avance : 1
  if (escala < 1) cs = cs.scale([escala, 1])
  const ancho = avance * escala
  const dx = h === 'izq' ? x : h === 'der' ? x - ancho : x - ancho / 2
  const dy = y - (b.min[1] + b.max[1]) / 2
  return cs.translate([dx, dy])
}

// ---------- formas base ----------
function rectRedondeado(M: any, x0: number, y0: number, x1: number, y1: number, r: number) {
  return M.CrossSection.square([x1 - x0 - 2 * r, y1 - y0 - 2 * r]).translate([x0 + r, y0 + r]).offset(r, 'Round', 2, 96)
}
function circulo(M: any, x: number, y: number, r: number) {
  return M.CrossSection.circle(r, 64).translate([x, y])
}

// ---------- muestra completa ----------
export function armarMuestra(ctx: Ctx, d: DatosMuestra) {
  const { M } = ctx
  const R = 3
  // Contorno: 75 x 35, radio 5, agujero redondeado y dos muescas de cada lado.
  let contorno = rectRedondeado(M, -37.5, -17.5, 37.5, 17.5, 5)
  contorno = contorno.subtract(rectRedondeado(M, -35.5, 7, -27, 15.5, R))
  for (const sx of [-37.5, 37.5]) for (const y of [8.5, 11.5]) contorno = contorno.subtract(circulo(M, sx, y, 1))
  let pieza = contorno.extrude(2)

  // Panel superior (piso a 1 mm): rectangulo con la esquina del agujero recortada y redondeada (r 3 adentro y afuera).
  let panel = M.CrossSection.square([71, 20.2]).translate([-35.5, -4.7]).subtract(M.CrossSection.square([10, 10]).translate([-36, 6]))
  panel = panel.offset(-R, 'Round', 2, 96).offset(R, 'Round', 2, 96)   // redondea esquinas convexas
  panel = panel.offset(R, 'Round', 2, 96).offset(-R, 'Round', 2, 96)   // redondea la esquina concava
  pieza = pieza.subtract(panel.extrude(1.5).translate([0, 0, 1]))

  // Caja del material (piso a 1 mm).
  const caja = rectRedondeado(M, 15.5, -15.5, 35.5, -5.7, R)
  pieza = pieza.subtract(caja.extrude(1.5).translate([0, 0, 1]))

  // Escalones de 0,2 / 0,4 / 0,6 / 0,8 / 1 mm.
  const fila = rectRedondeado(M, -35.5, -15.5, 14.5, -5.7, R)
  for (let k = 0; k < 5; k++) {
    const tramo = fila.intersect(M.CrossSection.square([10, 12]).translate([-35.5 + 10 * k, -16.5]))
    const piso = 0.2 * (k + 1)
    pieza = pieza.subtract(tramo.extrude(3).translate([0, 0, piso]))
  }

  // Textos en relieve de 0,6 mm.
  const agregar = (cs: any, piso: number) => { if (cs) pieza = pieza.add(cs.extrude(ALTO_TEXTO).translate([0, 0, piso])) }
  agregar(texto(ctx, d.marca, EM.marca, 33.5, 9.8, 'der', 56), 1)
  // Acabado a la izquierda y color a la derecha en la misma linea; si no entran, se comprimen.
  const anchoA = d.acabado.trim() ? layout(ctx.font, d.acabado.trim(), EM.linea, ESP.linea).avance : 0
  const anchoC = d.color.trim() ? layout(ctx.font, d.color.trim(), EM.linea, ESP.linea).avance : 0
  const libre = 67 - (anchoA && anchoC ? 3 : 0)
  const k = anchoA + anchoC > libre ? libre / (anchoA + anchoC) : 1
  agregar(texto(ctx, d.acabado, EM.linea, -33.5, 0, 'izq', anchoA * k + 0.01, ESP.linea), 1)
  agregar(texto(ctx, d.color, EM.linea, 33.5, 0, 'der', anchoC * k + 0.01, ESP.linea), 1)
  agregar(texto(ctx, d.material, EM.material, 25.5, -10.6, 'centro', 18, ESP.material), 1)
  ;['.2', '.4', '.6', '.8', '1.'].forEach((t, i) => agregar(texto(ctx, t, EM.material, -30.5 + 10 * i, -10.6, 'centro', 9), 0.2 * (i + 1)))

  return pieza
}

// ---------- 3MF ----------
const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/gi, 'n').replace(/[^A-Za-z0-9 ._-]/g, '').trim()
export const nombreArchivo = (d: DatosMuestra) => [d.marca, d.material, d.acabado, d.color].map(ascii).filter(Boolean).join('_').replace(/\s+/g, '_') + '.3mf'

export function a3mf(pieza: any, d: DatosMuestra): Uint8Array {
  const mesh = pieza.getMesh()
  const np = mesh.numProp
  const vp = mesh.vertProperties as Float32Array
  const tv = mesh.triVerts as Uint32Array
  const nv = vp.length / np
  const partes: string[] = []
  for (let i = 0; i < nv; i++) partes.push(`<vertex x="${vp[i * np].toFixed(4)}" y="${vp[i * np + 1].toFixed(4)}" z="${vp[i * np + 2].toFixed(4)}"/>`)
  const verts = partes.join('')
  const tris: string[] = []
  for (let i = 0; i < tv.length; i += 3) tris.push(`<triangle v1="${tv[i]}" v2="${tv[i + 1]}" v3="${tv[i + 2]}"/>`)
  const nombre = ascii(`Muestra ${d.marca} ${d.material} ${d.acabado} ${d.color}`) || 'Muestra'
  const modelo = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
 <metadata name="Application">Gestor3D</metadata>
 <metadata name="Title">${nombre}</metadata>
 <resources>
  <object id="1" type="model" name="${nombre}">
   <mesh><vertices>${verts}</vertices><triangles>${tris.join('')}</triangles></mesh>
  </object>
 </resources>
 <build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 128 128 0" printable="1"/></build>
</model>`
  const tipos = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`
  return zipSync({ '[Content_Types].xml': strToU8(tipos), '_rels/.rels': strToU8(rels), '3D/3dmodel.model': strToU8(modelo) }, { level: 6 })
}

// Contornos 2D de cada nivel, para la vista previa (vista desde arriba): del piso mas bajo al mas alto.
export function vistaPrevia(pieza: any) {
  return [0.1, 0.3, 0.5, 0.7, 0.9, 1.3, 1.9].map(z => ({ z, polys: pieza.slice(z).toPolygons() as number[][][] }))
}
