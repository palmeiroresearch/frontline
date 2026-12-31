// El recinto encaja en la cuadrícula de 32 unidades del navegador de los bots.
// Las rutas equivalentes se reflejan alrededor del eje norte-sur.
export const dock = { x: 768, y: 1344, w: 2304, h: 1536 }
export const radius = 93
export const at = (x: number, y: number) => ({ x: dock.x + x, y: dock.y + y })
export const bases = [at(608, 480), at(1152, 1040), at(1696, 480)]
export const sectors = ['Base', 'Almacenes', 'Grúas', 'Talleres']
export const halls = [416, 1504].map((x, style) => ({ ...at(x, 304), w: 384, h: 352, style }))
export const quay = [at(112, 768), at(2192, 768)]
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
    // Salidas de base a distintas alturas con pantallas laterales.
    for (const row of [84, 526, 862, 1244]) put('container', 224, row, 48, 208)
    for (const row of [345, 755, 1165]) put('sand', 38, row, 122, 26)
    put('box', 315, 398, 44, 56)
    put('container', 323, 780, 128, 50)
    put('sand', 314, 1114, 110, 30)
    // Nave abierta por cuatro portones. Los muros y el dibujo usan la misma geometría.
    for (const row of [304, 640]) for (const u of [416, 664]) put('wall', u, row, 136, 16)
    for (const u of [416, 784]) for (const row of [320, 536]) put('wall', u, row, 16, 104)
    put('box', 458, 349, 55, 48)
    put('box', 703, 563, 54, 49)
    // Calle de servicio al norte y patio central de contenedores.
    put('container', 416, 158, 164, 48)
    put('sand', 695, 172, 105, 30)
    put('box', 852, 66, 56, 58)
    put('container', 928, 191, 48, 179)
    put('box', 1045, 313, 53, 56)
    put('sand', 908, 470, 104, 28)
    put('container', 859, 613, 152, 48)
    put('box', 670, 769, 58, 52)
    put('sand', 540, 870, 103, 27)
    // Acceso sur por depósitos y raíles del pórtico.
    put('container', 489, 1012, 51, 175)
    put('box', 603, 1110, 62, 61)
    put('container', 716, 944, 120, 48)
    put('sand', 787, 1139, 88, 32)
    put('box', 937, 873, 52, 53)
    put('box', 937, 1156, 52, 53)
    put('container', 303, 1286, 166, 47)
    put('container', 672, 1302, 50, 136)
    put('sand', 833, 1398, 96, 28)
    put('container', 1018, 1301, 134, 46)
  }
  add('container', x + 1070, y + 120, 164, 48)
  add('container', x + 1127, y + 420, 50, 176)
  add('sand', x + 1082, y + 795, 140, 32)
}
