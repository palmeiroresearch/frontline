import { supportIds, thresholds, validKit, defaultKit } from '../game/support'
import { guns, gear } from '../game/rules'
import { get, icon } from './options'
import type { BattleOptions } from '../game/practice'
const url = new URL(location.href)
const args = url.searchParams
const harbor = args.get('modo') === 'dominacion'
const participants = Number(args.get('total'))
const kit = {
  primary: Number(args.get('arma')),
  supports: supportIds.filter((i) => i !== Number(args.get('reserva'))),
}
export const options: BattleOptions | undefined = harbor
  ? {
      kit: validKit(kit) ? kit : defaultKit(),
      count: [8, 16, 24].includes(participants) ? participants : 24,
    }
  : undefined
export function loadout(panel: HTMLDialogElement) {
  const swap = () => {
    if (harbor) args.delete('modo')
    else args.set('modo', 'dominacion')
    location.assign(url.href)
  }
  get('swap').onclick = swap
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'leave') swap()
  })
  if (!options) return
  const { kit, count } = options
  document.body.classList.add('dock')
  document.title = 'Frontline 8.2 · Dominación'
  get('swap').textContent = 'Estadio 09'
  get('zone').querySelector('strong')!.textContent = 'DÁRSENA 09'
  get('status').textContent = 'PREPARANDO DÁRSENA 09'
  get('result').querySelector('small')!.textContent = 'DÁRSENA 09   /   DOMINACIÓN'
  get('launch').textContent = 'Desplegar  ·  ' + count / 2 + ' vs ' + count / 2
  get('again').textContent = 'Volver a Dársena'
  get('kit').hidden = false
  get('kit').onclick = () => {
    panel.innerHTML =
      '<span class="eyebrow">FRENTE TÁCTICO  /  8.2</span><h2>Dominación</h2><p>Captura A, B y C. Gana el primer equipo en alcanzar 150 puntos o el que vaya en cabeza a los 5 minutos. Practica con bots.</p>'
    const close = icon('close', 'Cerrar')
    close.onclick = () => panel.close()
    const form = document.createElement('form')
    function select(id: string, title: string, list: [number, string][], value: number) {
      const row = document.createElement('label'),
        el = document.createElement('select')
      el.id = id
      row.textContent = title
      for (const [n, name] of list) el.add(new Option(name, String(n)))
      el.value = String(value)
      row.append(el)
      form.append(row)
      return el
    }
    const size = select(
      'total',
      'Jugadores',
      [8, 16, 24].map((n) => [n, n / 2 + ' vs ' + n / 2]),
      count,
    )
    const gun = select(
      'primary',
      'Principal',
      guns.slice(1).map((g, i) => [i + 1, g.name]),
      kit.primary,
    )
    form.insertAdjacentHTML('beforeend', '<p>Secundaria · Víbora</p><h3>Elige cuatro rachas</h3>')
    const reserve = supportIds.find((i) => !kit.supports.includes(i))!
    let skipped = reserve
    const rows = supportIds.map((i, n) => {
      const b = document.createElement('button')
      b.className = 'perk'
      b.type = 'button'
      b.dataset.id = String(i)
      b.textContent = gear[i].name + ' · ' + thresholds[n] + ' bajas'
      b.setAttribute('aria-pressed', String(i !== reserve))
      b.onclick = () => {
        skipped = i
        rows.forEach((row) => row.setAttribute('aria-pressed', String(b !== row)))
      }
      form.append(b)
      return b
    })
    form.insertAdjacentHTML(
      'beforeend',
      '<p>Toca la racha que quieres dejar en reserva.</p><button class="cta" id="saveKit">Guardar equipo</button>',
    )
    form.onsubmit = (e) => {
      e.preventDefault()
      args.set('total', size.value)
      args.set('arma', gun.value)
      args.set('reserva', String(skipped))
      if (location.href === url.href) panel.close()
      else location.assign(url.href)
    }
    panel.append(close, form)
    panel.showModal()
  }
}
