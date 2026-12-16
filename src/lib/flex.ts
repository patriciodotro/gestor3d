// Zonas de Envios Flex: cuanto se le paga al cadete y cuanto bonifica Mercado Libre por zona.
// Precios del cadete provisorios (4.500 y +1.000 por zona) hasta tener la lista exacta. Todo se edita en Envios Flex.
export type Zona = { id: string; nombre: string; cadete: number; bonif: number; localidades: string[] }
export type ConfigFlex = { zonas: Zona[] }

export const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

export const FLEX_DEFAULT: ConfigFlex = {
  zonas: [
    { id: 'z1', nombre: 'CABA', cadete: 4500, bonif: 4990, localidades: ['capital federal', 'caba', 'ciudad autonoma de buenos aires'] },
    { id: 'z2', nombre: 'Cercana', cadete: 5500, bonif: 6990, localidades: [
      'vicente lopez', 'olivos', 'florida', 'munro', 'la lucila', 'villa martelli', 'carapachay', 'villa adelina', 'san isidro', 'martinez', 'acassuso', 'beccar', 'boulogne',
      'avellaneda', 'sarandi', 'wilde', 'dock sud', 'gerli', 'lanus', 'lanus este', 'lanus oeste', 'remedios de escalada', 'valentin alsina',
      'san martin', 'villa ballester', 'san andres', 'villa lynch', 'caseros', 'ciudadela', 'santos lugares', 'saenz pena', 'villa bosch', 'martin coronado',
      'ramos mejia', 'lomas del mirador', 'san justo', 'villa luzuriaga', 'tapiales', 'haedo', 'moron', 'castelar', 'el palomar', 'villa sarmiento'] },
    { id: 'z3', nombre: 'Lejana', cadete: 6500, bonif: 8990, localidades: [
      'tigre', 'san fernando', 'victoria', 'don torcuato', 'general pacheco', 'benavidez', 'quilmes', 'bernal', 'ezpeleta', 'berazategui',
      'lomas de zamora', 'banfield', 'temperley', 'turdera', 'llavallol', 'adrogue', 'burzaco', 'longchamps', 'jose c. paz', 'san miguel', 'bella vista', 'muniz',
      'hurlingham', 'ituzaingo', 'william morris', 'merlo', 'padua', 'gonzalez catan', 'isidro casanova', 'laferrere', 'ciudad evita', 'ezeiza', 'monte grande', 'canning'] },
    { id: 'z4', nombre: 'Muy lejana', cadete: 7500, bonif: 10490, localidades: [
      'pilar', 'del viso', 'escobar', 'belen de escobar', 'garin', 'ingeniero maschwitz', 'moreno', 'paso del rey', 'general rodriguez', 'la plata', 'city bell',
      'gonnet', 'florencio varela', 'guernica', 'marcos paz', 'cañuelas', 'canuelas'] },
  ],
}

export function zonaDe(cfg: ConfigFlex, ciudad: string, provinciaId: string) {
  if (provinciaId === 'AR-C') return cfg.zonas[0] || null
  const c = norm(ciudad)
  return cfg.zonas.find(z => z.localidades.some(l => norm(l) === c)) || null
}
