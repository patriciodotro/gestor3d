// Color aproximado a partir del nombre del filamento (para los puntitos de color).
// Los nombres compuestos van primero para que "Marron claro" no quede igual que "Marron".
const COLOR_HEX: [string, string][] = [
  ['marron claro', '#B07A4F'], ['marron oscuro', '#4A2E1E'], ['naranja ladrillo', '#C4502E'], ['blanco calido', '#F3E9D2'],
  ['verde militar', '#4B5320'], ['verde lima', '#9ACD32'], ['azul marino', '#1B2A57'], ['gris oscuro', '#4A4843'], ['gris claro', '#BDB9B0'],
  ['negro', '#1C1B19'], ['blanco', '#F4F3EF'], ['gris', '#8A867C'], ['plata', '#C0C0C0'], ['rojo', '#C62828'],
  ['bordo', '#7B1E2B'], ['naranja', '#EA7A12'], ['amarillo', '#F2C200'], ['dorado', '#C9A227'], ['verde', '#2E9E4F'],
  ['celeste', '#7CC4E8'], ['azul', '#2350C8'], ['violeta', '#6D3FB5'], ['lila', '#B79CE0'], ['rosa', '#F2A3C4'],
  ['fucsia', '#D6337F'], ['marron', '#7A4E2D'], ['madera', '#A47148'], ['beige', '#E8D6B4'], ['piel', '#E8C1A0'],
  ['ambar', '#D9861C'], ['transparente', '#DCEBF3'], ['natural', '#EEE6D4'], ['cobre', '#B5673A'], ['bronce', '#A8743A'],
]
export const colorHex = (nombre: string) => {
  const n = (nombre || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  return COLOR_HEX.find(([k]) => n.includes(k))?.[1] ?? '#D5D2CA'
}
