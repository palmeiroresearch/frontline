import { options } from './loadout'
import { protocol } from '../net/protocol'
import { Practice } from '../game/practice'
import { STEP } from '../game/rules'
import { get } from './options'
import type { Input } from './input'
export class Sandbox {
  private local = new Practice(options)
  private ws?: WebSocket
  private seq = 0
  private accum = 0
  private next = 0
  private pending = false
  frame = this.local.frame()
  async connect() {
    if (!new URLSearchParams(location.search).has('servidor')) return
    const pw = new URLSearchParams(location.search).has('clave')
      ? prompt('Contraseña del servidor') || ''
      : ''
    const ws = (this.ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play',
    ))
    get('status').textContent = 'CONECTANDO AL SERVIDOR'
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => ws.close(), 11000)
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            type: 'training',
            version: protocol,
            password: pw,
            ...(options ? { mode: 'domination', kit: options.kit, count: options.count } : {}),
          }),
        )
      let message = 'Se perdió la conexión con el servidor de práctica.'
      ws.onmessage = (e) => {
        const v = JSON.parse(e.data)
        if (v.type === 'error') message = v.reason
        if (v.type === 'training') {
          this.frame = v.frame
          clearTimeout(timeout)
          resolve()
        }
      }
      ws.onclose = () => {
        clearTimeout(timeout)
        get('loading').hidden = false
        get('status').textContent = message
        reject(new Error(message))
      }
    })
  }
  update(now: number, dt: number, input: Input) {
    const c = input.sample(this.frame)
    if (this.ws) {
      this.pending ||= c.fire
      if (this.ws.readyState === 1 && now >= this.next && this.ws.bufferedAmount < 4096) {
        this.ws.send(JSON.stringify({ seq: ++this.seq, input: { ...c, fire: this.pending } }))
        this.next = now + 29
        this.pending = false
        input.consume()
      }
      return
    }
    this.accum += dt
    while (this.accum >= STEP) {
      this.local.step(c)
      input.consume()
      c.actions = []
      this.accum -= STEP
    }
    this.frame = this.local.frame()
  }
}
