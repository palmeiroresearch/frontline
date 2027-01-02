# Frontline 7.11 · Servidor dedicado

El servidor aloja una sala privada por proceso y una ronda a la vez. Incluye la página del juego. Sirve para partidas informales entre amigos. Los servidores privados no conceden clasificación competitiva.

## Arranque desde el paquete

1. Instala Node.js 24 LTS en el equipo anfitrión y descomprime el ZIP en una carpeta con permisos de escritura. Las dependencias de ejecución están incluidas. Los demás jugadores solo necesitan un navegador.
2. En Windows abre `Iniciar.cmd`. En macOS abre Terminal en la carpeta y ejecuta `sh Iniciar.command`. En Linux ejecuta `sh Iniciar.sh`. En los tres sistemas también funciona `node frontline.cjs config.json`.
3. Abre el **enlace privado** que aparece en la terminal. Puedes repetirlo escribiendo `panel`. El navegador debe estar en el mismo equipo. Deja abierta la terminal mientras juegas.
4. En **Configuración** elige un perfil, ajusta las reglas y pulsa **Guardar cambios**. En **Sala** elige **Esperar** para decidir tú cuándo empezar. **Inicio automático** vuelve a usar el mínimo de personas y la cuenta atrás.
5. Pulsa **Abrir juego** o visita [la sala local](http://127.0.0.1:3030/#sala) con el puerto predeterminado. Escribe tu nombre y pulsa **Unirme a la sala**. El botón **Desplegar** del juego inicia una partida local independiente.
6. Al alcanzar el mínimo, **Iniciar ronda** permite saltar la cuenta atrás. Para apagar el proceso escribe `salir` en la terminal o pulsa Ctrl+C. Cerrar la pestaña del panel deja el servidor funcionando.

Para actualizar desde una versión anterior, detén el proceso y guarda una copia de tu JSON y de la base SQLite. Descomprime el nuevo paquete en otra carpeta y copia allí tu perfil y sus datos, conservando las rutas. La versión 7.11 usa el protocolo 6 para la selección de equipo y las dos ranuras de rachas. Actualiza también los clientes y comprueba que veas v7.11.0 en el menú. Para evitar diferencias en colisiones y botín, un cliente con un protocolo antiguo no puede entrar.

El servidor controla el contenido de cada caja, la caída de los objetos, la recogida y el consumo de placas. Las tiendas y los contratos aparecen en el mapa. El resto del botín se envía por cambios según la proximidad del jugador y el edificio en que se encuentre. Dentro de los complejos se comprueba también la línea de visión. Al reconectar se reconstruye la lista desde el estado actual de la partida.

El servidor valida el arma principal y cuatro rachas distintas al entrar en Dominación. La reconexión conserva el equipo original. En Battle Royale cada compra o recogida la resuelve el servidor. La tercera carga expulsa una de las dos anteriores. El objeto descartado se puede recuperar una vez terminada la caída.

## Panel y consola

El panel muestra el estado de la sala, las plazas ocupadas, los bots previstos, la memoria del proceso y el registro reciente. En Dominación también muestra el marcador y el control de las banderas. La tabla se limita a jugadores humanos. Puedes enviar un aviso o retirar a un jugador con el botón de su fila. El número de plaza cambia al volver a entrar en una sala nueva.

**Configuración** escribe el perfil JSON con el que arrancó el proceso. Los perfiles rápidos cambian el modo, el nombre, la capacidad, el mínimo, los bots y el inicio en avión. Conservan las demás opciones. Guárdate una copia si quieres reutilizar el perfil original. **Restablecer** recupera los últimos valores guardados. Si editas el archivo desde otra aplicación, reinicia antes de guardar desde el panel.

Los cambios se aplican en la sala de espera. Si ya empezó la partida, quedan pendientes hasta que termine o se anule la ronda. Los cambios de `host` y `port` se aplican tras reiniciar el proceso. La ruta de SQLite se configura en el archivo con el servidor detenido. La admisión y el inicio manual son temporales y se conservan entre rondas hasta reiniciar.

La terminal y la vista **Consola** entienden las mismas órdenes de sala. Los números de plaza y de ronda de la tabla son ejemplos.

| Orden | Efecto |
| --- | --- |
| `ayuda`, `estado`, `jugadores` | Consultar órdenes, reglas activas y plazas |
| `esperar`, `auto` | Activar inicio manual o automático mientras se espera |
| `iniciar` | Empezar con los presentes si se alcanza el mínimo |
| `cerrar`, `abrir` | Controlar nuevas entradas y conservar las reconexiones |
| `decir Listos en cinco` | Mostrar un aviso de hasta 60 caracteres |
| `expulsar 2` | Retirar la plaza 2. Durante la ronda cuenta como abandono. La expulsión no impide entrar en rondas posteriores |
| `anular 1` | Interrumpir la ronda 1 y desconectar a los participantes sin otorgar victoria. Se conservan los resultados ya registrados |
| `perfil amigos` | Cargar y guardar un perfil rápido. Opciones disponibles `solo`, `amigos`, `completa` y `dominacion` |
| `ajustar countdown 15` | Guardar un valor del JSON. Para opciones booleanas usa `true` o `false` |
| `panel`, `salir` | Solo en la terminal, mostrar el enlace privado o detener el proceso |

### Acceso privado

El panel escucha únicamente en 127.0.0.1. Intenta usar el puerto 3031 y elige uno libre si está ocupado. `FRONTLINE_ADMIN_PORT` permite fijar otro puerto, usar `0` para elegir uno libre o `off` para desactivar el panel. Cuando se redirige la salida, el enlace solo se imprime al escribir `panel`. Cada arranque genera una credencial nueva y la pestaña la conserva durante su sesión. **No compartas el enlace privado, no publiques el puerto del panel ni lo incluyas en el proxy del juego.** Comparte solo la dirección de juego que termina en `/#sala`.

Para jugar en una red local de confianza elige la IP privada del equipo en **Configuración → Dirección de escucha del juego**, guarda y reinicia. También puedes usar `0.0.0.0` para escuchar en todas las interfaces IPv4. Permite el puerto TCP del juego en el cortafuegos de esa red. Si el equipo tiene varias interfaces, verifica que tus amigos puedan acceder a la IP elegida. Un ejemplo de enlace de juego es `http://192.168.1.20:3030/#sala`. Cada jugador debe usar su propio navegador o perfil. Para proteger la sala, define la variable de entorno `FRONTLINE_PASSWORD` antes de arrancar. No incluyas la clave en la URL ni en el repositorio.

## Perfiles incluidos

| Archivo | Personas para empezar | Participantes |
| --- | ---: | --- |
| `config.json` | 1 | Battle Royale, hasta 40, con bots |
| `dominacion.json` | 1 | Dominación, 6 contra 6, con bots |
| `tres-con-bots.json` | 3 | Hasta 40, con bots |
| `cuarenta-sin-bots.json` | 40 | 40 personas |

Ejecuta por ejemplo `node frontline.cjs tres-con-bots.json`. El anfitrión cuenta si se conecta a jugar. Para esperar a tres amigos además de ti, fija `minHumans` en 4. Durante la cuenta atrás se pueden unir más personas. Si se pierde el mínimo, se anula la cuenta y se reinicia al recuperarlo. Durante una ronda solo se aceptan reconexiones a plazas reservadas. Al terminar queda disponible otra vez la sala. En Battle Royale la ronda termina cuando queda un superviviente o han caído todas las personas.

## Frente táctico · Dominación

Ejecuta `node frontline.cjs dominacion.json` para iniciar Dársena 09. Los perfiles sin campo `mode` siguen abriendo Battle Royale. Los resultados previos de SQLite se conservan y se identifican como Battle Royale automáticamente.

El servidor alterna entre Marea y Ascua al asignar las plazas. Los bots rellenan al final si están activados. Para equipos del mismo tamaño usa cupo par y relleno, o espera a un número par de jugadores. Cada objetivo sin disputa suma un punto cada 2 s. De forma predeterminada gana quien llega a 150 o lleva ventaja a los 300 s. Se admite el empate. Hay reaparición en 5 s, protección inicial y bloqueo del fuego aliado. En una sala sin bots, abandonar todo un equipo concede la victoria al otro.

En la pantalla de redespliegue puedes elegir A, B, C, base o automático (teclas 1, 2, 3, 4 y 0). El servidor acepta la solicitud de sector solo durante la baja que le corresponde al jugador. La orden incluye el número de baja y una secuencia creciente. El servidor calcula las coordenadas y vuelve a comprobar el control de la bandera al terminar la cuenta atrás.

Las posiciones adelantadas requieren una bandera propia estable. Se descartan los lugares con rivales a menos de 280 unidades, línea de tiro enemiga directa a menos de 960, fuego reciente intenso o peligro de impacto. Se valoran las coberturas, las vías de salida y la posición de los compañeros. Si la zona elegida queda bloqueada se busca otra. La base siempre ofrece una última opción, incluso bajo asedio. Durante la espera el radar solo muestra aliados. El mapa de peligro y las posiciones candidatas se mantienen en la simulación del servidor.

Los resultados oficiales de la sala proceden de la simulación del servidor. La tabla de la ronda muestra bajas, muertes, capturas, defensas y puntuación personal. Los totales se consultan por modo y por servidor. El cliente recibe las posiciones aliadas del radar y los contactos enemigos permitidos. El marcador funciona sin exponer las coordenadas de rivales ocultos.

## Opciones de config.json

| Propiedad | Uso |
| --- | --- |
| `name` | Nombre de la sala, hasta 48 caracteres |
| `host`, `port` | Interfaz de escucha y puerto TCP de 1 a 65535 |
| `mode` | `royale` o `domination` |
| `scoreLimit`, `duration` | En Dominación, de 10 a 500 puntos y de 30 a 900 segundos. No se aplican el avión ni el cierre de zona |
| `capacity` | De 1 a 60 en Battle Royale. De 2 a 24 en Dominación |
| `minHumans` | Entre 1 y la capacidad de la sala. En Dominación sin bots se requieren al menos 2 personas |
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

En **Estadísticas → Consultar un servidor** se piden los datos de ese perfil al servidor elegido. La base de datos conserva resultados por ronda, cantidad de humanos y bots, posición, bajas, daño y duración. Una ronda da como máximo un resultado por perfil. El abandono cuenta como derrota en Dominación y como eliminación en Battle Royale. Las partidas con un único participante son entrenamiento. Las partidas locales se guardan en el navegador y quedan fuera del historial del servidor.

El cliente envía movimiento, puntería, acciones y solicitudes de compra. El servidor controla la simulación, las colisiones, visibilidad, inventario, economía, cadencia y resultados. Limita el tamaño y la frecuencia de mensajes, valida el orden y descarta entradas caducadas. Las instantáneas filtran enemigos ocultos y separan los contactos del radar. Esto no detecta todas las formas de automatización de puntería ni impide que un administrador altere su propia base. Antes de introducir emparejamiento por habilidad harán falta cuentas verificadas, servidores de confianza y criterios de elegibilidad separados de estas salas privadas.

## Desarrollo desde el repositorio

Con Node.js 24 ejecuta `npm ci`, `npm run build` y `npm run server`. El código de desarrollo lee `server/config.json`. Para usar un archivo propio ejecuta `npx tsx server/index.ts server/local.json`. Genera la carpeta de distribución con `npm run server:build`. Distribuye solo los archivos de programa, ejemplo, licencias y cliente. Guarda las bases de datos y claves fuera del paquete.

Después de generar el paquete, `npm run test:admin` arranca el servidor en una carpeta temporal, comprueba la separación de puertos y prueba los controles de sala con tres clientes. Ejecuta `npm test` para las pruebas del motor, protocolo y salas. Después de compilar, `npm run test:online` abre dos clientes Chromium, comprueba disparos independientes, salida, victoria y separación del historial. La prueba `npm run test:teams` comprueba la elección de sector, el resultado compartido y la clasificación de Dominación con dos clientes y diez bots. Las conexiones de prueba locales no miden la latencia de Internet.

## Práctica opcional en 2.5D · 8.2

El paquete incluye la ruta `/3d`. Por defecto la simulación se ejecuta en el dispositivo. Para que el servidor calcule la práctica, abre [el ejercicio remoto](http://127.0.0.1:3030/3d?servidor) en ese equipo o sustituye el host y el puerto por los de tu servidor. En una sala con contraseña añade `&clave` para que el navegador la solicite. Usa HTTPS y WSS si hay una red pública de por medio.

Para [Dominación en Dársena 09](http://127.0.0.1:3030/3d?modo=dominacion&servidor) usa la ruta `/3d?modo=dominacion&servidor`. Selecciona el equipo antes de desplegar. El servidor crea una simulación por conexión, con tres guardias en el estadio o con 7, 15 o 23 bots en Dársena. Utiliza el mismo WebSocket y los límites de origen, contraseña, frecuencia y conexiones del servidor. El servidor valida las entradas y calcula posiciones, colisiones, munición y daño. La práctica no ocupa un puesto en la partida de Battle Royale o Dominación ni guarda resultados competitivos. Las conexiones de práctica cuentan en el total de conexiones de red. No se ha añadido una sala compartida en 3D.

La simulación de práctica informa del arma de cada disparo y de los impactos y las bajas visibles. Los campos adicionales de `shots` son `gun`, `impact` y `kill`. La cámara, la animación y el retroceso visual se calculan en cada navegador. Una traza que cruza el humo no identifica la posición de un blanco oculto. Actualiza el cliente y el servidor con el mismo paquete.


En la apertura `training`, el servidor espera una versión compatible y, si está configurada, la clave. La ausencia de modo selecciona el estadio. Para Dársena añade `mode: "domination"`, `count` (8, 16 o 24) y `kit` con una primaria y cuatro rachas distintas permitidas. El servidor fija las reglas de la partida. Acepta la distancia de puntero `range` entre 0 y 80 metros y los comandos de postura, salto, granadas, apoyos y sector. Las coordenadas finales, el daño y las reapariciones se calculan en la simulación. El campo `tactical` de la respuesta incluye los objetivos, el marcador público y las opciones de redespliegue del operador. El UAV comunica contactos aproximados en celdas de 5 m.

Para distribuir la edición sin red entrega `dist/3d.html`. Lleva integrados los dos escenarios, los modelos, el sonido y las fuentes. Las sesiones de práctica con `servidor` sí requieren una conexión al anfitrión.
