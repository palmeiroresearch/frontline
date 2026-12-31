// Coordenadas del recinto en la cuadrícula del motor. Las dos mitades
// se reflejan para igualar distancias y coberturas desde las bases.
export const dock = { x: 672, y: 1504, w: 1792, h: 1152 }
export const radius = 93
export const at = (x: number, y: number) => ({ x: dock.x + x, y: dock.y + y })
export const bases = [at(432, 576), at(896, 576), at(1360, 576)]
export function dockLayout(
  add: (kind: 'container' | 'box' | 'sand' | 'wall', x: number, y: number, w: number, h: number) => void,
) {
  const { x, y, w, h } = dock
  add('wall', x - 20, y - 20, w + 40, 20)
  add('wall', x - 20, y + h, w + 40, 20)
  add('wall', x - 20, y, 20, h)
  add('wall', x + w, y, 20, h)
  for (const side of [0, 1]) {
    const put = (kind: Parameters<typeof add>[0], u: number, v: number, a: number, b: number) =>
      add(kind, x + (side ? w - u - a : u), y + v, a, b)
    for (const row of [92, 462, 832]) put('container', 221, row, 46, 228)
    for (const top of [true, false]) {
      const row = (
        u: number,
        v: number,
        a: number,
        b: number,
        kind: Parameters<typeof add>[0] = 'container',
      ) => put(kind, u, top ? v : h - v - b, a, b)
      // Corta también la línea de tiro longitudinal si un rival entra en la base.
      row(42, 336, 118, 24, 'sand')
      row(340, 193, 166, 54)
      row(401, 374, 72, 44, 'box')
      row(562, 256, 51, 168)
      row(644, 82, 116, 40, 'sand')
      row(685, 324, 112, 54)
      row(778, 424, 46, 68, 'box')
      row(313, 470, 62, 26, 'sand')
      row(852, 135, 44, 150)
    }
    put('container', 583, 504, 53, 144)
    put('sand', 704, 539, 28, 74)
  }
}
