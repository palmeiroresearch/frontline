import { dist2 } from '../src/core/math'
import type { Actor, Event, Item } from '../src/game/model'
import type { Match } from '../src/game/match'
import { scoreboard, sameTeam } from '../src/game/domination'
import { visible } from '../src/game/combat'

// El renderizador siempre ve al jugador local en el índice cero.
export function snapshot(m: Match, id: number, events: Event[], ack: number, board = true) {
  const a = m.actors[id],
    seat = m.seats[id]
  const index = (n: number) => (n === id ? 0 : n === 0 ? id : n)
  const nearby = (b: { x: number; y: number }) => dist2(a, b) < 1250 ** 2
  const actors = [],
    radar = [],
    seen = new Set([id])
  const waiting = !!m.dom && !a.hp
  const air = a.flight !== 'ground'
  for (const b of m.actors) {
    if (waiting && !sameTeam(a, b)) continue
    if (!b.hp || b === a || b.flight === 'plane') continue
    const flying = b.flight !== 'ground'
    if (sameTeam(a, b) || (air && flying) || seat.uav > 0 || m.time - b.shotAt < 1.2)
      radar.push([Math.round(b.x), Math.round(b.y), sameTeam(a, b) ? 2 : +flying])
    if (waiting || !nearby(b) || b.car) continue
    if (
      flying
        ? b.altitude > a.altitude + 420
        : air
          ? a.altitude > 365 || m.map.room(b)
          : !visible(m, a, b)
    )
      continue
    seen.add(b.id)
    actors.push({
      id: index(b.id),
      team: b.team,
      safeUntil: b.safeUntil,
      x: b.x,
      y: b.y,
      angle: b.angle,
      gun: b.current.id,
      hp: m.time - b.hitAt < 2 ? b.hp : 100,
      slide: b.slide,
      stride: b.stride,
      speed: b.speed,
      shotAt: b.shotAt,
      hitAt: b.hitAt,
      flight: b.flight,
      air: flying ? fall(b) : undefined,
    })
  }
  const mission = seat.mission
  const zone = m.zone
  return {
    type: 'frame' as const,
    ack,
    time: m.time,
    alive: m.alive,
    finished: m.finished || (!m.dom && !a.hp),
    dom: m.dom,
    standings: m.dom && board ? scoreboard(m).map((row) => ({ ...row, id: index(row.id) })) : undefined,
    zone: {
      x: zone.x,
      y: zone.y,
      r: zone.r,
      stage: zone.stage,
      left: zone.left,
      closing: zone.closing,
      next: zone.next,
    },
    seat: {
      rank: seat.rank,
      shopping: seat.shopping,
      message: seat.message,
      until: seat.until,
      uav: seat.uav,
      selected: seat.selected,
      rotation: seat.rotation,
    },
    mission: mission
      ? {
          target: { name: mission.target.name },
          left: mission.left,
          point: mission.point,
          pay: mission.pay,
        }
      : null,
    leader: m.leader ? { name: m.leader.name, kills: m.leader.kills } : null,
    feed: m.feed,
    self: {
      team: a.team,
      respawnAt: a.respawnAt,
      preference: a.preference,
      spawnSector: a.spawnSector,
      deaths: a.deaths,
      captures: a.captures,
      defenses: a.defenses,
      x: a.x,
      y: a.y,
      name: a.name,
      hp: a.hp,
      armor: a.armor,
      angle: a.angle,
      heal: a.heal,
      blind: a.blind,
      slot: a.slot,
      speed: a.speed,
      stride: a.stride,
      slide: a.slide,
      slideCd: a.slideCd,
      stamina: a.stamina,
      cash: a.cash,
      med: a.med,
      kills: a.kills,
      damage: a.damage,
      guns: a.guns,
      inventory: a.inventory,
      kit: a.kit,
      belt: a.belt,
      hitAt: a.hitAt,
      hitFrom: a.hitFrom,
      shotAt: a.shotAt,
      flight: a.flight,
      landedAt: a.landedAt,
      safeUntil: a.safeUntil,
      altitude: a.altitude,
      car: a.car ? { boat: a.car.boat, hp: a.car.hp } : null,
      ...(air ? fall(a) : {}),
    },
    actors,
    radar,
    doors: m.map.doors.flatMap((d, i) => (d.open ? [i] : [])),
    cars: m.cars
      .filter((v) => v.hp && nearby(v) && (!v.driver || v.driver === a || visible(m, a, v)))
      .map((v) => ({ x: v.x, y: v.y, a: v.a, hp: v.hp, boat: v.boat, busy: !!v.driver })),
    shots: waiting ? [] : m.shots.filter(nearby).map(({ x, y, vx, vy }) => ({ x, y, vx, vy })),
    strikes: waiting
      ? []
      : m.strikes.map((s) => ({
          kind: s.kind,
          x: s.x,
          y: s.y,
          angle: s.angle,
          age: s.age,
          count: s.count,
          delay: s.delay,
          start: s.owner === a || visible(m, a, s.start) ? s.start : { x: s.x, y: s.y },
          flight: s.flight
            ? {
                dives: s.flight.dives.map(({ time, id, point }) => ({ time, id, point })),
                dummies: s.flight.dummies,
              }
            : undefined,
        })),
    events: waiting
      ? []
      : events
          .filter((e) =>
            e.kind === 'kill'
              ? e.source === id
              : nearby(e) &&
                (e.kind !== 'crate' || visible(m, a, e)) &&
                (e.source < 0 || seen.has(e.source) || e.kind === 'shot'),
          )
          .map((e) => ({
            ...e,
            source: index(e.source),
            value: e.kind === 'hit' ? index(e.value) : e.value,
          })),
  }
}
function fall(a: Actor) {
  return {
    altitude: a.altitude,
    airX: a.airX,
    airY: a.airY,
    jumpedAt: a.jumpedAt,
    openedAt: a.openedAt,
    openingTurn: a.openingTurn,
    jumpHeading: a.jumpHeading,
    sink: a.sink,
    finalApproach: a.finalApproach,
    landing: a.finalApproach ? a.landing : undefined,
  }
}
// Las estaciones y contratos son públicos en el mapa. Para el resto, cada
// conexión solo recibe altas y bajas del botín que puede ver en su entorno.
function pack(item: Item, key: number, m: Match, a: Actor) {
  const { x, y, kind, rare, gun, amount, drop } = item
  return {
    key,
    x,
    y,
    kind,
    rare,
    amount,
    support: item.support,
    gun: gun ? { id: gun.id } : undefined,
    drop: drop && m.time - drop.at < 1 && visible(m, a, drop) ? drop : undefined,
  }
}
export function items(m: Match, id: number, known: Set<number>) {
  const a = m.actors[id],
    home = m.map.room(a)
  const added: ReturnType<typeof pack>[] = [],
    removed: number[] = []
  for (let key = 0; key < m.loot.length; key++) {
    const item = m.loot[key]
    const show =
      !item.used &&
      (item.kind === 'shop' ||
        item.kind === 'contract' ||
        (a.hp > 0 &&
          a.altitude < 255 &&
          dist2(a, item) < 1050 ** 2 &&
          m.map.room(item) === home &&
          (!home || home.style < 4 || visible(m, a, item))))
    if (show && !known.has(key)) {
      known.add(key)
      added.push(pack(item, key, m, a))
    } else if (!show && known.delete(key)) removed.push(key)
  }
  return { type: 'items' as const, added, removed }
}
