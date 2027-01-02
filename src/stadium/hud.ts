import { canSupply, type Frame } from '../game/practice'
import { recoil, reloadPhase } from './motion'
import { height } from '../game/sector'
import { plateFill } from '../game/armor'
import { guns } from '../game/rules'
import { get, coarse } from './options'
let last = ''
function write(id: string, s: string) {
  const e = get(id)
  if (e.textContent !== s) e.textContent = s
}
let gap = -1,
  lastHit = -1,
  lastTime = -1,
  kill = false
function feedback(f: Frame, ads: boolean) {
  const w = f.gun
  const open = Math.round(
    (ads ? 3 : 5) +
      f.player.pace * (ads ? 1 : 3) +
      recoil(f.clock - f.player.last, !!w.id) * (ads ? 5 : 9),
  )
  if (open !== gap) {
    gap = open
    get('sight').style.setProperty('--gap', gap + 'px')
  }
  if (lastTime > f.clock) lastHit = -1
  lastTime = f.clock
  for (const s of f.shots)
    if (!s.id && s.hit && s.time > lastHit) {
      lastHit = s.time
      kill = s.kill
    }
  const mark = get('confirm'),
    opacity = Math.min(1, ((kill ? 0.38 : 0.21) - (f.clock - lastHit)) * 10)
  if (opacity > 0) {
    mark.hidden = false
    mark.classList.toggle('kill', kill)
    mark.style.opacity = String(opacity)
  } else if (!mark.hidden) mark.hidden = true
  const reload = get('reloading')
  if (w.reload) {
    reload.hidden = false
    reload.style.transform = 'scaleX(' + reloadPhase(w.reload, w.id) + ')'
  } else if (!reload.hidden) reload.hidden = true
}
export function hud(f: Frame, ads: boolean) {
  feedback(f, ads)
  const p = f.player,
    ready = canSupply(p) && !f.opened
  const signature = [
    f.player.hp,
    f.armor,
    f.gun.id,
    f.gun.ammo,
    !!f.gun.reload,
    f.gun.stock,
    f.mode,
    f.kills,
    f.med,
    f.smoke,
    f.player.y,
    Math.sign(f.player.z),
    f.player.z < -9,
    ready,
    f.clock > 12,
    f.clock - f.healed < 1.2,
  ].join()
  if (last === signature && f.clock - f.hurt > 0.55) return
  last = f.clock - f.hurt > 0.55 ? signature : ''
  const end = f.mode === 'lost' || f.mode === 'won'
  get('result').toggleAttribute('hidden', !end)
  if (end) {
    write('ending', f.mode === 'lost' ? 'Operador caído' : 'Sector despejado')
    write('time', f.kills + ' de 3 bajas  ·  ' + f.elapsed.toFixed(1) + ' s')
  }
  get('launch').toggleAttribute('hidden', f.mode !== 'free')
  get('score').toggleAttribute('hidden', f.mode !== 'live')
  write('score', 'ELIMINA A LOS GUARDIAS   ·   ' + f.kills + ' / 3')
  write(
    'floor',
    p.y >= height
      ? 'TERRAZA  +4,4 M'
      : p.y > 0
        ? 'ESCALERA'
        : p.z <= 0 && p.z >= -9 && Math.abs(p.x) < 3.3
          ? 'TÚNEL'
          : p.z < 0
            ? 'CAMPO'
            : 'ISLA BRUMA',
  )
  write('hp', '+ ' + Math.ceil(p.hp))
  write('bag', 'BOT. ×' + f.med + '   HUMO ×' + f.smoke)
  get('bar').style.width = p.hp + '%'
  Array.from(get('armor').children).forEach((e, k) => {
    const amount = plateFill(f.armor, k) * 100
    ;(e as HTMLElement).style.background =
      'linear-gradient(90deg,#57baff ' + amount + '%,#364149 ' + amount + '%)'
  })
  get('hint').style.opacity = f.clock > 12 ? '0' : '.95'
  get('ammo').classList.toggle('low', f.gun.ammo <= guns[f.gun.id].mag * 0.2)
  write('gun', guns[f.gun.id].name.toUpperCase())
  const ammo = f.gun.reload ? 'RECARGANDO' : '<b>' + f.gun.ammo + '</b> / ' + f.gun.stock
  if (get('stock').innerHTML !== ammo) get('stock').innerHTML = ammo
  get('wound').style.opacity = String(Math.max(0, 1 - (f.clock - f.hurt) * 2.1))
  get('KeyE').toggleAttribute('hidden', !ready)
  const line = ready
    ? coarse
      ? 'Toca la mano para abrir'
      : '[E]  Abrir suministros'
    : f.clock - f.healed < 1.2
      ? 'Botiquín aplicado'
      : ''
  get('prompt').toggleAttribute('hidden', !line)
  write('prompt', line)
}
