import { resolve, dirname } from 'node:path'
import { readConfig } from './config'
import { createGame } from './server'

const file = resolve(process.argv[2] || 'config.json')
const config = readConfig(file)
config.database = resolve(dirname(file), config.database)
const game = createGame(config, resolve(process.argv[3] || 'dist'), process.env.FRONTLINE_PASSWORD)
game.server.listen(config.port, config.host, () => {
  console.log('Frontline · ' + config.name + ' · http://' + config.host + ':' + config.port + '/#sala')
  console.log(
    'Cupo',
    config.capacity,
    '· Mínimo',
    config.minHumans,
    '· Bots',
    config.fillBots ? 'sí' : 'no',
  )
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, game.close)
