import { type WebSocket } from 'ws'
import { type BattleOptions, Practice, control, validControl } from '../src/game/practice'
// Cada conexión de entrenamiento es independiente de la sala y del historial.
export class Session {
  private game: Practice
  private input = control()
  private next = 0
  private last = -Infinity
  private seq = 0
  private tap = false
  constructor(
    private socket: WebSocket,
    private hz: number,
    options?: BattleOptions,
  ) {
    this.game = new Practice(options)
  }
  read(v: { seq: number; input: unknown }, now: number) {
    if (!Number.isSafeInteger(v.seq) || v.seq <= this.seq || !validControl(v.input)) return false
    this.seq = v.seq
    this.last = now
    const { x, z, yaw, pitch, fire, ads, run, actions } = v.input
    this.tap ||= fire
    this.input = {
      x,
      z,
      yaw,
      pitch,
      range: v.input.range ?? 8,
      fire,
      ads,
      run,
      actions: [...new Set([...this.input.actions, ...actions])],
    }
    return true
  }
  step(now: number) {
    if (this.socket.readyState !== 1) return
    if (now - this.last > 300) this.input = control()
    this.game.step({ ...this.input, fire: this.tap || this.input.fire })
    this.input.actions = []
    this.tap = false
    if (now < this.next || this.socket.bufferedAmount > 32768) return
    this.next = now + 1000 / this.hz
    const frame = this.game.frame()
    this.socket.send(JSON.stringify({ type: 'training', frame }))
  }
}
