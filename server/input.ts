import { idle } from '../src/game/model'
import { commands } from '../src/net/protocol'
import { size } from '../src/game/island'
import { store } from '../src/game/rules'
const keys = ['type', 'seq', 'x', 'y', 'target', 'run', 'ads', 'fire', 'actions']
export class InputBuffer {
  seq = 0
  private last = -Infinity
  private held = idle()
  private pending = false
  private actions: string[] = []
  private use = -1
  private replacement = 0
  private choice?: { sector: number; death: number }
  read(value: Record<string, unknown>, now: number) {
    const { seq, x, y, target, run, fire, ads, actions } = value
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq <= this.seq) return false
    if (value.type === 'sector') {
      const { sector, death } = value
      if (
        Object.keys(value).some((k) => !['type', 'seq', 'sector', 'death'].includes(k)) ||
        typeof sector !== 'number' ||
        !Number.isInteger(sector) ||
        sector < -1 ||
        sector > 3 ||
        typeof death !== 'number' ||
        !Number.isSafeInteger(death) ||
        death < 1
      )
        return false
      this.choice = { sector, death }
    } else if (value.type === 'buy' || value.type === 'close') {
      if (
        Object.keys(value).some(
          (k) => !['type', 'seq', 'item', ...(value.type === 'buy' ? ['replacement'] : [])].includes(k),
        )
      )
        return false
      if (
        value.type === 'buy' &&
        (typeof value.item !== 'number' || !Number.isInteger(value.item) || !store[value.item])
      )
        return false
      if (value.replacement !== undefined && value.replacement !== 0 && value.replacement !== 1)
        return false
      this.replacement = value.replacement === 1 ? 1 : 0
      this.use = value.type === 'close' ? -2 : Number(value.item)
    } else {
      if (
        value.type !== 'input' ||
        Object.keys(value).some((k) => !keys.includes(k)) ||
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        Math.abs(x) > 1 ||
        Math.abs(y) > 1 ||
        typeof run !== 'boolean' ||
        typeof fire !== 'boolean' ||
        typeof ads !== 'boolean' ||
        !Array.isArray(target) ||
        target.length !== 2 ||
        !target.every((n) => Number.isFinite(n) && Math.abs(n) <= size * 4) ||
        !Array.isArray(actions) ||
        actions.length > 8 ||
        !actions.every((s) => commands.includes(s)) ||
        actions.length + this.actions.length > 12
      )
        return false
      this.held = { x, y, target: { x: target[0], y: target[1] }, run, fire, ads, actions: [] }
      this.actions.push(...actions)
      this.pending ||= fire
      this.last = now
    }
    this.seq = seq
    return true
  }
  take(now: number) {
    const i =
      now - this.last > 350
        ? idle()
        : { ...this.held, fire: this.pending || this.held.fire, actions: this.actions }
    this.pending = false
    this.actions = []
    const use = this.use
    this.use = -1
    const choice = this.choice
    this.choice = undefined
    return { i, use, choice, replacement: this.replacement }
  }
}
