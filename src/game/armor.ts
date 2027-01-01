// Se conserva el máximo de 100 y la absorción progresiva incluso con una placa dañada.
export const plates = 3
export const maxArmor = 100
export const plate = maxArmor / plates
export const plateCount = (points: number) => Math.max(0, Math.ceil(points / plate - 1e-9))
export const plateFill = (points: number, index: number) =>
  Math.max(0, Math.min(1, points / plate - index))
