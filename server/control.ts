import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { isIP } from 'node:net'
import { networkInterfaces } from 'node:os'
import { configure, type Config } from './config'
import type { Room } from './room'
import { protocol } from '../src/net/protocol'
import { version } from '../package.json'

const profiles = {
  solo: { name: 'Isla Bruma', mode: 'royale', capacity: 40, minHumans: 1, fillBots: true, flight: true },
  amigos: {
    name: 'Isla Bruma',
    mode: 'royale',
    capacity: 40,
    minHumans: 3,
    fillBots: true,
    flight: true,
  },
  completa: {
    name: 'Isla Bruma',
    mode: 'royale',
    capacity: 40,
    minHumans: 40,
    fillBots: false,
    flight: true,
  },
  dominacion: {
    name: 'Dársena 09',
    mode: 'domination',
    capacity: 12,
    minHumans: 1,
    fillBots: true,
    flight: false,
  },
}
const help = [
  'estado · jugadores · ayuda',
  'esperar / auto     Inicio manual o automático',
  'abrir / cerrar     Admisión de nuevos jugadores',
  'iniciar            Empezar con el mínimo de personas',
  'decir <texto>      Enviar un aviso de hasta 60 caracteres',
  'expulsar <plaza>   Retirar a un jugador',
  'anular <ronda>     Interrumpir la ronda indicada',
  'perfil <nombre>    solo, amigos, completa o dominacion',
  'ajustar <campo> <valor>   Ejemplo: ajustar countdown 15',
].join('\n')
const copy = (c: Config) => {
  const { database, ...publicConfig } = c
  return publicConfig
}
function links(host: string, port: number) {
  const all = host === '0.0.0.0' || host === '::'
  const local = all ? '127.0.0.1' : host
  const url = (ip: string) =>
    'http://' + (ip.includes(':') ? '[' + ip + ']' : ip) + ':' + port + '/#sala'
  const lan = all
    ? Object.values(networkInterfaces())
        .flat()
        .filter((n) => n?.family === 'IPv4' && !n.internal)
        .map((n) => url(n!.address))
    : []
  return { game: url(local), lan }
}

export class Control {
  private raw: string
  private saved: Config
  private revision = 1
  private links
  constructor(
    private file: string,
    private active: Config,
    private room: Room,
    private privateRoom = false,
  ) {
    this.raw = readFileSync(file, 'utf8')
    this.saved = configure(JSON.parse(this.raw))
    this.links = links(active.host, active.port)
    this.room.record('Servidor iniciado · ' + active.name)
  }
  state() {
    const live = this.active
    return {
      ...this.room.inspect(),
      version,
      protocol,
      settings: copy(this.saved),
      active: copy(live),
      profiles,
      revision: this.revision,
      restart: live.host !== this.saved.host || live.port !== this.saved.port,
      privateRoom: this.privateRoom,
      ...this.links,
      uptime: Math.floor(process.uptime()),
      memory: Math.round(process.memoryUsage.rss() / 1048576),
      log: this.room.log,
    }
  }
  save(values: unknown, revision: number) {
    if (revision !== this.revision)
      throw Error('La configuración ha cambiado. Recarga los valores guardados.')
    if (
      !values ||
      typeof values !== 'object' ||
      Array.isArray(values) ||
      Object.hasOwn(values, 'database')
    )
      throw Error('Configuración no permitida.')
    const candidate = { ...this.saved, ...values }
    if (
      typeof candidate.host !== 'string' ||
      (!isIP(candidate.host) &&
        candidate.host !== 'localhost' &&
        !/^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(candidate.host))
    )
      throw Error('Utiliza una IP o nombre de equipo válido.')
    if (typeof candidate.name !== 'string' || /[\u0000-\u001f\u007f]/.test(candidate.name))
      throw Error('Nombre de sala no válido.')
    candidate.name = candidate.name.trim()
    if (candidate.minHumans > candidate.capacity) throw Error('El mínimo de personas supera el cupo.')
    if (candidate.mode === 'domination' && candidate.capacity > 24)
      throw Error('Dominación admite hasta 24 participantes.')
    if (candidate.mode === 'domination' && !candidate.fillBots && candidate.minHumans < 2)
      throw Error('Dominación sin bots requiere dos personas como mínimo.')
    const next = configure(candidate)
    this.room.checkCapacity(next)
    if (readFileSync(this.file, 'utf8') !== this.raw)
      throw Error('El archivo fue editado por fuera del panel. Reinicia el servidor para cargarlo.')
    const raw = JSON.stringify(next, null, 2) + '\n'
    const tmp = this.file + '.' + randomUUID() + '.tmp'
    try {
      writeFileSync(tmp, raw, { flag: 'wx', mode: 0o600, flush: true })
      renameSync(tmp, this.file)
    } catch {
      try {
        unlinkSync(tmp)
      } catch {}
      throw Error('No se pudo guardar. Revisa los permisos de la carpeta del perfil.')
    }
    this.saved = next
    this.raw = raw
    this.revision++
    const { host, port, database } = this.active
    this.room.schedule({ ...next, host, port, database })
    const result =
      (this.room.inspect().pending
        ? 'Reglas guardadas para la próxima ronda.'
        : 'Configuración aplicada.') +
      (next.host !== host || next.port !== port
        ? ' Reinicia el proceso para cambiar la dirección de escucha.'
        : '')
    this.room.record(result)
    return result
  }
  command(line: string) {
    if (typeof line !== 'string' || line.length > 512 || /[\u0000-\u001f\u007f]/.test(line))
      throw Error('Orden no válida.')
    const [word, ...args] = line.trim().split(/\s+/)
    const value = args.join(' ')
    const op = word.toLowerCase()
    const r = this.room,
      c = this.active,
      s = r.inspect()
    if (value && !['ajustar', 'perfil', 'expulsar', 'anular', 'decir'].includes(op))
      throw Error('Esta orden no admite argumentos.')
    let message = ''
    switch (op) {
      case 'ayuda':
        return help
      case 'estado':
        return [
          c.name,
          c.mode === 'domination' ? 'Dominación' : 'Battle Royale',
          'Ronda ' + s.round,
          s.phase === 'playing'
            ? 'En juego'
            : s.phase === 'countdown'
              ? 'Inicio en ' + s.seconds + ' s'
              : 'En espera',
          s.players.filter((p) => p.status !== 'out' && p.status !== 'offline').length +
            '/' +
            c.capacity +
            ' conectados',
          'Mínimo ' + c.minHumans,
          s.manual ? 'Inicio manual' : 'Inicio automático',
          s.locked ? 'Cerrada' : 'Abierta',
          s.pending ? 'Cambios pendientes' : '',
        ]
          .filter(Boolean)
          .join(' · ')
      case 'jugadores':
        return (
          s.players
            .map(
              (p) =>
                '#' +
                p.slot +
                '  ' +
                p.name +
                '  ' +
                {
                  out: 'Fuera',
                  offline: 'Sin conexión',
                  deploy: 'Redespliegue',
                  playing: 'En juego',
                  waiting: 'En espera',
                }[p.status] +
                '  ' +
                p.kills +
                ' bajas',
            )
            .join('\n') || 'Sin jugadores.'
        )
      case 'iniciar':
        return r.startNow()
      case 'esperar':
        message = r.setAutomatic(false)
        break
      case 'auto':
        message = r.setAutomatic(true)
        break
      case 'abrir':
        message = r.setAccess(true)
        break
      case 'cerrar':
        message = r.setAccess(false)
        break
      case 'expulsar':
        message = r.kick(Number(value))
        break
      case 'anular':
        message = r.abort(Number(value))
        break
      case 'decir':
        message = r.broadcast(value)
        break
      case 'perfil': {
        if (!Object.hasOwn(profiles, value))
          throw Error('Perfiles disponibles · solo, amigos, completa y dominacion.')
        return this.save(profiles[value as keyof typeof profiles], this.revision)
      }
      case 'ajustar': {
        const key = args.shift() as keyof Config
        if (!Object.hasOwn(this.saved, key) || key === 'database' || !args.length)
          throw Error('Usa ajustar <campo> <valor>.')
        let data: unknown = args.join(' ')
        if (typeof this.saved[key] !== 'string') {
          try {
            data = JSON.parse(String(data))
          } catch {
            throw Error('Escribe un número, true, false o una lista JSON.')
          }
        }
        return this.save({ [key]: data }, this.revision)
      }
      default:
        throw Error('Orden desconocida. Escribe ayuda.')
    }
    r.record(message)
    return message
  }
}
