import { gear, guns } from '../game/rules'
import { supportIds, thresholds, type Kit } from '../game/support'
import { weapons } from '../view/sprites'

// El mismo selector se usa para partidas individuales y para entrar en una sala.
export function editor(kit: Kit, save: (kit: Kit) => void) {
  const root = document.getElementById('kitEditor')!
  const draft = { primary: kit.primary, supports: kit.supports.slice() }
  const ok = document.getElementById('saveKit') as HTMLButtonElement
  root.innerHTML =
    '<h3>Principal <small>+ Víbora de reserva</small></h3><div class="primaries">' +
    guns
      .slice(1)
      .map(
        (w, i) =>
          '<button type="button" data-gun="' +
          (i + 1) +
          '"><img alt="" src="' +
          weapons[i + 1].toDataURL() +
          '"><strong>' +
          w.name +
          '</strong><small>' +
          w.type +
          '</small></button>',
      )
      .join('') +
    '</div><h3>Rachas <small id="kitCount"></small></h3><div class="rewards">' +
    supportIds
      .map(
        (v, i) =>
          '<button type="button" data-streak="' +
          v +
          '"><em>' +
          thresholds[i] +
          ' bajas</em><strong>' +
          gear[v].name +
          '</strong></button>',
      )
      .join('') +
    '</div><p id="kitHelp" role="status"></p>'
  const update = () => {
    const size = draft.supports.length
    ok.disabled = size !== 4
    root.querySelector('#kitCount')!.textContent = size + ' / 4'
    root.querySelector('#kitHelp')!.textContent =
      size === 4
        ? 'Desmarca una racha para elegir otra. Las bajas deben ser consecutivas.'
        : 'Selecciona ' + (4 - size) + ' más para completar tu equipo.'
    root.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      const id = Number(button.dataset.streak),
        gun = Number(button.dataset.gun)
      button.setAttribute(
        'aria-pressed',
        String(gun ? gun === draft.primary : draft.supports.includes(id)),
      )
      button.onclick = () => {
        if (gun) draft.primary = gun
        else if (draft.supports.includes(id)) draft.supports = draft.supports.filter((n) => n !== id)
        else if (size < 4) draft.supports.push(id)
        else {
          root.querySelector('#kitHelp')!.textContent =
            'Primero desmarca la racha que quieres sustituir.'
          return
        }
        update()
      }
    })
  }
  update()
  ok.onclick = () => {
    if (draft.supports.length === 4) save(draft)
  }
}
