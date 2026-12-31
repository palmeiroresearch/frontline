# Frontline 7.4 · Servidor dedicado

La primera versión del servidor aloja una sala privada por proceso y una ronda a la vez. Incluye la página del juego. Sirve para partidas informales entre amigos. Los servidores privados no conceden clasificación competitiva.

## Arranque desde el paquete

1. Instala Node.js 24 LTS en el equipo anfitrión y descomprime el ZIP en una carpeta con permisos de escritura. Las dependencias de ejecución están incluidas. Los demás jugadores solo necesitan un navegador.
2. En Windows abre `Iniciar.cmd`. En macOS abre Terminal en la carpeta y ejecuta `sh Iniciar.command`. En Linux ejecuta `sh Iniciar.sh`. En los tres sistemas también funciona `node frontline.cjs config.json`.
3. En el anfitrión abre [la sala local](http://127.0.0.1:3030/#sala), escribe tu nombre y pulsa **Unirme a la sala**. El botón **Desplegar** del menú principal inicia una partida individual sin conexión al servidor.
4. Para detener el proceso pulsa Ctrl+C. Edita el JSON y reinicia para aplicar cambios. Guarda una copia de la base de datos con el proceso detenido si vas a actualizar el paquete.

El archivo inicial escucha solo en el equipo anfitrión. En una red de confianza, cambia `host` por la IP privada del anfitrión o por `0.0.0.0` y permite el puerto TCP en el cortafuegos para esa red. Comparte la IP real con tus amigos, por ejemplo `http://192.168.1.20:3030/#sala`. Cada persona debe usar un navegador o perfil distinto. Para una partida privada puedes definir la variable de entorno `FRONTLINE_PASSWORD` antes de arrancar el proceso. No escribas la clave en la URL ni en el repositorio.

## Perfiles incluidos

| Archivo | Personas para empezar | Participantes |
| --- | ---: | --- |
| `config.json` | 1 | Hasta 40, con bots |
| `tres-con-bots.json` | 3 | Hasta 40, con bots |
| `cuarenta-sin-bots.json` | 40 | 40 personas |

Ejecuta por ejemplo `node frontline.cjs tres-con-bots.json`. El anfitrión cuenta si se conecta a jugar. Para esperar a tres amigos además de ti, fija `minHumans` en 4. Durante la cuenta atrás se pueden unir más personas. Si se pierde el mínimo, se anula la cuenta y se reinicia al recuperarlo. Durante una ronda solo se aceptan reconexiones a plazas reservadas. Al terminar queda disponible otra vez la sala. El servidor finaliza la ronda cuando queda un superviviente o han caído todas las personas.

## Opciones de config.json

| Propiedad | Uso |
| --- | --- |
| `name` | Nombre de la sala, hasta 48 caracteres |
| `host`, `port` | Interfaz de escucha y puerto TCP de 1 a 65535 |
| `capacity` | Entre 1 y 60 participantes en total |
| `minHumans` | Entre 1 y la capacidad de la sala |
| `fillBots` | Con `true` completa el cupo al arrancar. Con `false` juegan solo los presentes |
| `countdown` | Segundos desde alcanzar el mínimo hasta empezar, de 0 a 300 |
| `skill` | Dificultad de los bots de 0 a 3, desde recluta hasta élite |
| `pace` | Factor de duración de la zona, de 0.25 a 4. Con 0.5 los intervalos duran la mitad |
| `flight` | `true` para empezar en avión o `false` para empezar en tierra |
| `snapshotHz` | 10, 12, 15, 20 o 30 actualizaciones por segundo. El motor simula 60 pasos por segundo |
| `reconnectSeconds` | Reserva de 0 a 180 segundos al perder la conexión. Se conserva la vulnerabilidad al daño. Salir desde el menú equivale a abandonar |
| `maxConnections` | Máximo de conexiones simultáneas, desde la capacidad hasta 300 |
| `allowedOrigins` | Direcciones web adicionales autorizadas para abrir un WebSocket. Por defecto se admite la página del propio servidor |
| `database` | Ruta de SQLite relativa a la carpeta de configuración. Usa una base separada por servidor |

## Acceso a través de Internet

El servidor incluye HTTP y WebSocket. Para exponerlo por Internet utiliza un dominio con HTTPS y un proxy inverso que conserve Host, permita la conexión WebSocket en `/play` y proteja el puerto interno. Con Caddy, por ejemplo, una vez que el DNS del dominio apunta al anfitrión, el bloque del sitio puede ser el siguiente.

```caddy
juego.ejemplo.com {
  reverse_proxy 127.0.0.1:3030
}
```

Sustituye el dominio por el tuyo. Los amigos pueden abrir directamente la dirección HTTPS del anfitrión con `/#sala`. El servidor y el cliente comparten origen. Si se conectan desde el menú **Servidor** del cliente público, deben indicar la dirección HTTPS del anfitrión. Agrega en el JSON del anfitrión los orígenes del cliente que decidas aceptar.

```json
"allowedOrigins": [
  "https://frontline.palmeiromed.com",
  "https://frontline-bruma.pages.dev",
  "https://frontline.palmeiro-research.workers.dev"
]
```

El navegador exige WSS cuando el juego se sirve con HTTPS. HTTP deja las credenciales expuestas al tránsito y solo se contempla para pruebas en una red de confianza. Usa HTTPS para proteger el perfil y la clave de sala. El recurso `/health` indica si el proceso responde. Las direcciones públicas de Pages y Workers distribuyen el cliente web. Para jugar en línea tiene que estar en marcha un proceso dedicado.

## Historial y juego limpio

El servidor emite una credencial aleatoria por perfil y guarda su huella en SQLite. El nombre es una etiqueta de sala. Para recuperar la plaza, entra desde la misma dirección del juego y el mismo navegador antes de que expire la reserva. Al borrar los datos del sitio o cambiar el dominio del cliente puedes perder el acceso al perfil. No compartas la credencial.

En **Estadísticas → Consultar un servidor** se piden los datos de ese perfil al servidor elegido. La base de datos conserva resultados por ronda, cantidad de humanos y bots, posición, bajas, daño y duración. Una ronda da como máximo un resultado por perfil. El abandono cuenta como eliminación. Las partidas con un único participante son entrenamiento. Las partidas locales se guardan en el navegador y quedan fuera del historial del servidor.

El cliente envía movimiento, puntería, acciones y solicitudes de compra. El servidor controla la simulación, las colisiones, visibilidad, inventario, economía, cadencia y resultados. Limita el tamaño y la frecuencia de mensajes, valida el orden y descarta entradas caducadas. Las instantáneas filtran enemigos ocultos y separan los contactos del radar. Esto no detecta todas las formas de automatización de puntería ni impide que un administrador altere su propia base. Antes de introducir emparejamiento por habilidad harán falta cuentas verificadas, servidores de confianza y criterios de elegibilidad separados de estas salas privadas.

## Desarrollo desde el repositorio

Con Node.js 24 ejecuta `npm ci`, `npm run build` y `npm run server`. El código de desarrollo lee `server/config.json`. Para usar un archivo propio ejecuta `npx tsx server/index.ts server/local.json`. Genera la carpeta de distribución con `npm run server:build`. Distribuye solo los archivos de programa, ejemplo, licencias y cliente. Guarda las bases de datos y claves fuera del paquete.

Ejecuta `npm test` para las pruebas del motor, protocolo y salas. Después de compilar, `npm run test:online` abre dos clientes Chromium, comprueba disparos independientes, salida, victoria y separación del historial. Las conexiones de prueba locales no miden la latencia de Internet.
