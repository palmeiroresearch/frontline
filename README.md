# Frontline · 8.2 en 2.5D y 7.11 clásica

Juego de acción cenital para navegador. En **Battle Royale** gana el último superviviente de Isla Bruma. En **Frente táctico** tienes Dominación, donde dos equipos luchan por mantener los tres puntos de Dársena 09.

![Menú de Frontline con el operador de Isla Bruma](docs/menu.jpg)

## Jugar

[Jugar en PalmeiroMed](https://frontline.palmeiromed.com/) · [Edición ligera](https://frontline.palmeiromed.com/ligero) · [Enlace de Pages](https://frontline-bruma.pages.dev/) · [Enlace de Workers](https://frontline.palmeiro-research.workers.dev/) · [Probar conexión](https://frontline.palmeiromed.com/prueba)

Al abrir el juego, la pantalla de carga muestra el porcentaje y los MB recibidos y restantes del paquete de juego. Son bytes reales del paquete comprimido (1 MB equivale a 1 000 000 bytes). La barra puede avanzar de golpe si la copia ya está guardada. Tras 30 segundos sin recibir datos puedes reintentar la descarga.

**Desplegar** inicia una partida local del modo seleccionado. **Servidor** permite conectarse a una sala privada que esté en marcha. La edición ligera conserva la jugabilidad y sustituye la portada por un mapa generado en el navegador. Usa menos datos al omitir la música y varias grabaciones. Para instalar la PWA elige la versión completa. Cada dominio mantiene su propia caché y su propio almacenamiento local.

### Frontline 8.2 · 2.5D

[Dominación en Dársena 09](https://frontline.palmeiromed.com/3d?modo=dominacion) · [Entrenamiento en Estadio 09](https://frontline.palmeiromed.com/3d)

Estos dos escenarios usan Three.js y WebGL 2. El botón de cambio de mapa está bajo el nombre del sector. Durante la partida puedes cambiar de mapa desde **Controles**. Al cambiar de mapa termina el ejercicio en curso. La portada, la PWA y las salas compartidas de 7.11 siguen disponibles por separado.

![Punto B de Dársena 09](docs/darsena-82.jpg)

**8.0 · Combate.** Explora el estadio o activa a tres guardias con **Iniciar ejercicio**. Salta sobre defensas bajas y agáchate detrás de ellas. Las granadas rebotan y las paredes detienen la onda de choque. El humo usa capas de partículas y corta la visión. El sonido de los pasos cambia al pasar del césped a la escalera o al suelo de madera. Activa el monitor con **P** para ver FPS, resolución interna, llamadas de dibujo, triángulos y texturas.

**8.1 · Interiores.** Las oficinas este y oeste del estadio tienen dos plantas. Entra por cualquiera de las dos puertas y busca la escalera en el lado oriental. Al subir al descansillo se descubre la segunda planta. Los muros se muestran a media altura desde dentro. Los proyectiles, la visión de los rivales y las explosiones respetan los huecos reales de ventanas, puertas y escaleras.

**8.2 · Dominación.** En **Equipo** selecciona 4, 8 o 12 operadores por bando, arma principal y las cuatro rachas que quieras llevar. La secundaria es la Víbora. Juegas para Marea contra Ascua. Cada dos segundos sumas un punto por cada bandera en tu poder sin disputar. Gana el primero en llegar a 150 o quien tenga más puntos a los cinco minutos. Tras una baja puedes escoger base, un sector seguro o redespliegue automático. La tabla muestra bajas, muertes, capturas, defensas y puntos. Las sesiones 2.5D son individuales con bots, sin estadísticas competitivas.

| Acción | Escritorio |
| --- | --- |
| Moverse y correr | WASD y Mayús |
| Disparar y afinar la mira | Botones izquierdo y derecho |
| Cambiar arma, recargar y abrir la caja | Q, R y E |
| Agacharse y saltar | C y Espacio |
| Fragmentación, flash, humo y botiquín | G, F, X y H |
| UAV, mortero, ataque aéreo, enjambre y cortina | 4, 5, 6, 7 y 8 |
| Girar el trazado antes de lanzar una cortina o ataque | T |
| Clasificación y rendimiento | Tab y P |
| Acercar y alejar | Rueda o teclas + y − |
| Ajustar calidad | Esc o botón de ajustes |

En pantalla táctil, arrastra a la izquierda para moverte y a la derecha para apuntar. Mantén el gatillo para disparar. Con el ratón, mantén el botón derecho y dispara con el izquierdo. La cámara se acerca al punto que señalas. Una marca blanca confirma un impacto visible y la naranja una baja. La barra bajo la munición indica cuánto falta para terminar la recarga. Cambiar de arma la cancela.

En **Cámara y gráficos** puedes cambiar la inclinación (28°, 39° o 51°), el seguimiento y la sacudida sin reiniciar el ejercicio. La vista clásica es la predeterminada. Los cinco perfiles gráficos y sus doce parámetros se guardan en el dispositivo. Aplicar cambios de calidad reinicia el ejercicio. Los teléfonos arrancan en Bajo o Mínimo. Estos perfiles omiten las vainas y desactivan la sacudida de inicio. El ajuste de partículas controla las chispas y las vainas, sin modificar la precisión ni el daño.

En **Cámara y gráficos → Tras obstáculos** puedes comparar tres vistas sin reiniciar. En todas ellas los vehículos y las barreras tapan la parte del personaje que queda detrás. **Natural** conserva toda la geometría. **Silueta ámbar** (opción inicial) marca solo la parte oculta del operador local cuando un obstáculo alto tapa el torso. **Apertura local** recorta la superficie que se interpone entre la cámara y el operador para mostrar el suelo y el paso. El recorte del túnel se mantiene en los tres casos. Estas ayudas no cambian las colisiones, el daño ni lo que comunica el servidor sobre los guardias.

Con `npm run dev` abre `/3d.html`. El comando `npm run build:stadium` genera el cliente web y el archivo independiente `portable/3d.html` para abrir sin red. La compilación normal incluye este paso. Para probar el servidor, genera también el paquete con `npm run server:build` y ejecuta `npm run test:stadium` y `npm run test:eight`. Consulta la [guía de práctica remota](docs/servidor.md).

### Frente táctico · Dominación

En **Equipamiento** eliges una de cuatro armas principales y cuatro de cinco rachas. La pistola Víbora se mantiene como secundaria. Desmarca una racha antes de sustituirla. La selección se guarda en este navegador. En **Servidor** puedes editarla antes de entrar.

| Bajas consecutivas | Racha si está equipada |
|---:|---|
| 3 | UAV |
| 4 | Cortina de humo |
| 5 | Mortero |
| 8 | Ataque aéreo |
| 12 | Enjambre |

![Equipo de Dominación](docs/equipamiento.jpg)


Elige **Frente táctico → Desplegar** para jugar 6 contra 6. La tarjeta **Dominación** permite elegir de 3 a 12 personas o bots por equipo, ajustar la dificultad y fijar una meta de 75, 150 o 200 puntos. El primer equipo que llega a la meta gana. A los cinco minutos decide el marcador, con empate si está igualado.

Entra en A, B o C. Una captura individual tarda 3,5 s y se acelera con hasta dos compañeros. Ante un punto enemigo hay que neutralizarlo primero durante 2 s. Con ambos equipos dentro se congelan la captura y la puntuación. Cada objetivo controlado sin disputa suma 1 punto cada 2 s.

Dársena 09 mide ahora 2304 × 1536, un 71 % más de superficie. Los puntos A y C están en naves de cuatro entradas. B queda al sur, entre las grúas. La calle de servicio al norte y la vía del muelle al sur permiten rodear la pelea. Los bots se reparten entre la defensa de la base avanzada, la captura y los flanqueos.

**Al morir tienes cinco segundos para elegir sector.** Toca el mapa o los botones. Con teclado usa **1** para Almacenes (A), **2** para Grúas (B), **3** para Talleres (C), **4** para tu base y **0** para volver al modo automático. Si no eliges nada, el juego busca una posición por ti. La cruz indica dónde caíste y los puntos de color muestran a tus compañeros.

Solo puedes elegir banderas aliadas sin disputa ni intento de neutralización. Si cambia el control o la zona se vuelve peligrosa, puedes aparecer en otra bandera o en la base. Vuelves con fusil, pistola, una placa y equipo. Los 2,25 s de protección terminan al atacar o entrar en un objetivo. El fuego aliado está desactivado. Una muerte reinicia tu racha.

![Mapa táctico de Dársena 09 con Almacenes seleccionado](docs/redespliegue.jpg)

Mantén **Tab** o toca el icono del podio para consultar la clasificación sin detener la acción. Vuelve a aparecer al terminar. Cada captura da 200 puntos personales, una baja da 100 y defender un punto propio con una baja añade 50. Solo el control de objetivos aumenta el marcador de equipo. Los historiales locales y los de cada servidor separan ambos modos.

![Clasificación por equipos de Dominación](docs/dominacion.jpg)

### Battle Royale · Isla Bruma

Pulsa la tarjeta **Isla Bruma** para elegir entre entrenamiento y partidas de 2, 10, 20, 40 o 60 combatientes en total. También puedes cambiar la dificultad, el ritmo de la zona y el inicio en avión. El modo predeterminado incluye 39 bots.

En entrenamiento empiezas con 25 000 créditos y todos los apoyos. Desactiva el avión para aparecer cerca de la estación de Ciudadela. Explora sin límite de tiempo y usa el menú de partida para volver al menú.

La isla mide 8192 × 8192 unidades de juego y tiene 20 distritos conectados por carreteras de 120 unidades de ancho y cinco puentes. Desde Ciudadela, ve al oeste hacia la terminal T1, al suroeste para entrar en el hospital o al sureste, cruzando el Río Azul, para llegar al estadio. Pulsa **M** o toca el minimapa para orientarte.

![Mapa de Isla Bruma y sus veinte distritos](docs/bruma.jpg)

- **Aeródromo**. La pista 18/36 mide 3264 × 272 unidades. La terminal tiene dos alas con cuatro salas cada una, controles de seguridad y seis cofres. Puedes cruzarla por los laterales para evitar exponerte en el vestíbulo.
- **Hospital**. El corredor de admisión divide las ocho habitaciones. Usa los pasos entre habitaciones contiguas para flanquear al rival. Hay un cofre en cada una.
- **Estadio**. El campo queda expuesto al fuego cruzado. Las gradas protegen las rutas laterales. Los cuatro vestuarios comunican con el anillo por dos salidas cada uno.

[Terminal](docs/terminal.jpg) · [Hospital](docs/hospital.jpg) · [Estadio](docs/estadio.jpg)

### Partidas privadas

El [servidor dedicado](docs/servidor.md) usa Node.js 24, WebSocket y SQLite. Incluye el mismo motor de partida que el juego individual. El anfitrión elige el cupo, el mínimo de personas, el relleno con bots, la dificultad, el vuelo, el ritmo y la espera para reconectar.

Puedes configurar el servidor desde el navegador del anfitrión. Escribe `panel` en la terminal para ver el enlace privado. En **Sala** puedes esperar a tus amigos, iniciar una ronda, controlar el acceso, enviar avisos y ver el marcador en directo. **Configuración** incluye perfiles rápidos para ambos modos y guarda cambios para la siguiente ronda. **Consola** admite las órdenes de sala de la terminal. Comparte con los jugadores solo el enlace de juego que termina en `/#sala`.

![Panel local de Frontline con tres participantes en Dominación](docs/servidor.jpg)

Para una prueba en el mismo equipo ejecuta `npm ci`, `npm run build` y `npm run server`. Entra en [la sala](http://127.0.0.1:3030/#sala) desde dos perfiles de navegador. El archivo `server/config.json` escucha solo en el equipo local por defecto. La guía explica cómo alojar una sala para amigos y generar el paquete para Windows, macOS y Linux.

Actualiza cliente y servidor juntos a 7.11 (protocolo 6). El servidor valida las órdenes y calcula los resultados. El menú **Estadísticas** muestra las partidas locales y permite consultar por separado el historial de cada servidor. El entrenamiento queda excluido. No existe todavía clasificación por habilidad.

### Elegir dónde aterrizar

Pulsa **Espacio** o **Saltar** para salir del avión. Dirígete hacia una calle libre con **WASD** o el pulgar izquierdo. El altímetro muestra la velocidad y la altura. Las marcas naranjas del minimapa indican a los demás paracaidistas.

El paracaídas se abre automáticamente a unos 245 m. El salto completo dura cerca de nueve segundos. Para planear más tiempo, vuelve a pulsar **Espacio** o toca **Abrir paracaídas**. A 55 m del suelo, un círculo marca el lugar de aterrizaje. El juego busca un punto despejado cerca de tu trayectoria y evita a los rivales que tiene a la vista.

Al tocar tierra tienes tres segundos de protección frente a otros combatientes. Puedes correr, recoger armas y apuntar. Disparar o lanzar un ataque termina la protección. Los bots también descienden y reciben la misma protección. Las partidas sin avión empiezan directamente en tierra.

![Descenso en paracaídas sobre Ciudadela con la altitud y los rivales en el minimapa](docs/descenso.jpg)

### Instalar y jugar sin red

Abre el enlace de Cloudflare con conexión y espera a que aparezca **Listo sin red**. Pulsa **Instalar** en Chrome o Edge. En Safari para iPhone y iPad usa **Compartir → Añadir a pantalla de inicio**. Abre la aplicación instalada con conexión la primera vez y comprueba que indique **Listo sin red** antes de salir. Si borras los datos del sitio o el dispositivo libera la caché, vuelve a abrir el juego con conexión.

El juego comprueba si hay una versión nueva al iniciarse, al recuperar la red y al volver a la pestaña. Guarda el paquete completo antes de sustituir la copia anterior. Si estás jugando, la actualización se aplica al volver al menú principal. La instalación requiere HTTPS o localhost.

### Victoria, enjambre y mapa

- El último superviviente recibe una extracción en helicóptero. Pulsa **Esc** y elige **Ensayar extracción** en entrenamiento una vez en tierra para verla sin registrar una victoria.
- Activa el enjambre con **7** y confirma con un clic. Los 12 drones reparten objetivos dentro de un radio de 75 m. Cada impacto produce hasta 24 puntos de daño. Aléjate, usa humo o entra en un edificio para cortar el seguimiento. En entrenamiento aparecen blancos de práctica.
- El Faro y el Parque Solar amplían la costa. Ciudadela tiene una nueva vía al oeste. Las pruebas de circulación recorren el trazado y comprueban el espacio libre de cada edificio y obstáculo.

![Extracción de un superviviente con el helicóptero Cuervo 01](docs/extraccion.jpg)

![Los drones se reparten los blancos de entrenamiento](docs/enjambre.jpg)

### Sonido y ataque aéreo

El botón de ondas junto al altavoz reproduce o pausa la música de Isla Bruma. Algunos navegadores esperan a que pulses un botón para habilitar el audio. En **Ajustes** puedes regular la música, los botones y los pasos por separado. Al caminar, las pisadas cambian según el terreno y se amortiguan detrás de los muros.

Para probar el ataque aéreo en entrenamiento, pulsa **6**, apunta lejos de tu posición y gira el recorrido con **T**. Las flechas indican la dirección del caza. Haz clic para confirmar. El contorno marca el alcance de los siete impactos y se acorta a medida que caen las bombas.

![El caza pasa sobre Ciudadela y las bombas impactan en la zona señalada](docs/ataque-aereo.jpg)

### Ejecutar desde el código fuente

Usa Node.js 24 LTS y npm. El servidor utiliza SQLite integrado en Node.js.

```sh
npm ci
npm run dev
```

Para generar el **HTML portátil** ejecuta `npm run build`. Los archivos autónomos `portable/index.html` y `portable/ligero.html` incluyen el juego, las fuentes, las ilustraciones y las licencias de los recursos externos. Puedes copiar cada uno por separado. La pantalla de descarga se usa en la web. Para publicar la PWA sirve todo el directorio `dist/` desde la raíz del dominio. Para probarlo localmente ejecuta `npm run preview`. El `index.html` de la raíz es la entrada de desarrollo y requiere Vite.

### Controles

| Acción | Tecla |
| --- | --- |
| Saltar y abrir el paracaídas | Espacio, una vez por acción |
| Dirigirse durante el descenso y caminar | WASD |
| Correr y deslizarse | Mayús y C |
| Apuntar y disparar con precisión | Mantén el clic derecho y dispara con el izquierdo |
| Recargar o intercambiar armas | R, 1, 2 y Q |
| Abrir puertas, saquear, comprar o aceptar contrato | E |
| Subir o bajar de un vehículo | V |
| Curarse | H |
| Fragmentación, flash y humo | G, F y X, después clic |
| UAV, mortero, ataque aéreo y enjambre | 4, 5, 6 y 7 |
| Desplegar la cortina de humo | 8 y clic |
| Girar el ataque aéreo o la cortina | T |
| Elegir la racha que soltarás al recoger otra | Z |
| Consultar el mapa y colocar una marca | M y clic |
| Elegir destino tras una baja en Dominación | 1, 2, 3, 4 o 0 |
| Ver la clasificación de Dominación | Mantener Tab |
| Cancelar una selección, cerrar el mapa o abrir el menú | Esc |
| Ajustes | O |

### Controles táctiles

- Desliza el pulgar por la mitad izquierda para caminar o dirigir la caída. Aléjalo del centro de la palanca para correr. Puedes mantener el gesto mientras recargas, te deslizas o cambias de arma.
- Arrastra por la derecha para apuntar. Toca la mira para afinar la puntería. Mantén pulsado el gatillo naranja y arrástralo para corregir los disparos. Con tres dedos puedes usar el gatillo izquierdo mientras mueves la mira con el derecho.
- Toca el arma para cambiarla y el minimapa para ampliarlo. Los botones de interacción aparecen cerca de puertas, vehículos, cajas y tiendas. Si llevas dos rachas, **Cambiar** elige cuál vas a soltar y **Tomar** recoge la nueva.
- Para lanzar humo, toca **Humo** o **Cort.** y apunta desde la zona derecha. Usa **Girar** para orientar la cortina y pulsa el gatillo para confirmar. **Cancelar** conserva la carga.
- En **Ajustes → Controles táctiles** cambia sensibilidad, tamaño, opacidad, palanca fija, segundo gatillo y disparo al arrastrar. En **Distribución de botones** arrastra los controles circulares y guarda el diseño. El navegador conserva posiciones independientes para horizontal y vertical.

![Controles táctiles en Dársena 09](docs/mandos.jpg)

La partida sigue en marcha mientras abres la tienda, el mapa o cualquier menú. Busca cobertura antes de comprar. Los paneles muestran la vida, el blindaje y el reloj.

![Ruta de vuelo, veinte distritos y zona de cierre](docs/despliegue.jpg)

### Combate y recursos

**Cortina de humo**. Pulsa 8, apunta y gira la línea con T antes de lanzar. Siete drones cubren el corredor de forma escalonada. Cada emisor dura 16 segundos. La granada de humo (X) dura 14 segundos. Ambos impiden ver a través de la nube y dificultan la adquisición de objetivos del enjambre. Las balas siguen atravesando el humo.

![Despliegue de una cortina de humo](docs/cortina.jpg)


- Hay 110 cofres en interiores y 40 en puntos de interés al aire libre. Queda un suministro suelto por distrito. La primera caja equipa un arma principal. Las siguientes dejan armas que puedes recoger con E. Los suministros se recogen al pasar cerca una vez que han caído.
- Un cofre normal contiene 500 créditos y suministros variables. Uno de élite garantiza 1250 créditos, un botiquín y una placa además del arma. El blindaje tiene tres segmentos y absorbe el 62 % del daño hasta agotarse. Aterrizas con un segmento. Una placa suma un tercio del máximo de 100. Si ya estás al máximo, las placas quedan en el suelo.
- Cada rival abatido en Battle Royale tiene un 45 % de probabilidad de dejar una placa. También puedes comprar una por 250 créditos. Los bots buscan armas, botiquines y placas. Dominación conserva su equipo de reaparición sin botín en el suelo.
- Los casquillos, las chispas de impacto, los destellos de las cajas y los fragmentos de placa se ajustan a la calidad gráfica. La opción de reducir movimiento del sistema limita la cantidad y el brillo de las partículas.
- Las ventanas permiten el paso de balas. Los muros y las puertas cerradas protegen del fuego. El humo oculta a los combatientes.
- Los contratos indican un área de búsqueda que se actualiza cada ocho segundos. El mapa señala las tiendas en verde y los contratos en amarillo.
- Las bajas en Battle Royale dan créditos. Consigue rachas en la tienda o recógelas del suelo con E. La probabilidad de que salga una racha es del 1 % por cofre normal y del 3 % por cofre de élite. Puedes llevar dos cargas en total. La tercera sustituye a la primera y deja la anterior en el suelo. Pulsa Z para cambiar cuál soltar antes de recoger otra. En la tienda elige la ranura directamente. El entrenamiento individual conserva todos los apoyos. El siguiente círculo blanco permite preparar la retirada antes de que se cierre el perímetro azul.
- Los ajustes y las estadísticas de las partidas terminadas se guardan en el navegador cuando admite almacenamiento local. Se excluyen los entrenamientos.

![Vista de Ciudadela con lluvia y una estación de compra](docs/combate.jpg)

## Desarrollo

| Ruta | Responsabilidad |
| --- | --- |
| `src/core/math.ts` | Geometría, intersecciones y números seudoaleatorios con semilla |
| `src/game/match.ts`, `model.ts` | Estado de la partida, despliegue, movimiento y paso de simulación |
| `src/game/descent.ts`, `src/view/descent.ts` | Trayectorias, paracaídas, aproximación y protección al aterrizar |
| `src/game/rules.ts` | Cupos, dificultad, armas, equipamiento y precios |
| `src/game/island.ts`, `zone.ts` | Distritos, colisiones, navegación y zona segura |
| `src/game/landmarks.ts`, `src/view/landmarks.ts` | Geometría y dibujo de la terminal, el hospital y el estadio |
| `src/game/armor.ts`, `src/game/loot.ts` | Blindaje y reparto de suministros |
| `src/view/particles.ts` | Efectos de combate e interacción con memoria reutilizable |
| `src/game/domination.ts`, `src/game/dock.ts` | Captura, puntos, reaparición, reglas de equipo y geometría del puerto |
| `src/game/deployment.ts`, `src/ui/redeploy.ts` | Selección de sector, riesgo de cada posición y pantalla de redespliegue |
| `src/view/dock.ts`, `src/view/port.ts`, `src/ui/scoreboard.ts` | Muelle, radar, objetivos y clasificación de partida |
| `src/loading.html`, `src/loading.js`, `scripts/package.mjs` | Pantalla inicial y paquetes web comprimidos |
| `src/game/bots.ts` | Percepción, reacción, búsqueda de recursos y retirada |
| `src/game/combat.ts`, `inventory.ts`, `airstrike.ts` | Disparos, daños, contratos, economía y apoyos |
| `src/game/swarm.ts`, `src/view/swarm.ts` | Selección de blancos, daño, vuelo y dibujo de los drones |
| `src/view/extraction.ts` | Secuencia de victoria y ensayo |
| `src/ui/install.ts`, `src/sw.js`, `public/` | Instalación, actualizaciones, caché y manifiesto |
| `src/audio/` | Tema del menú, banco de pasos y botones, viento, paracaídas, caza e impactos |
| `src/view/` | Terreno, sprites, efectos, radar, HUD y audio |
| `src/ui/` | Menús, controles y preferencias |
| `server/panel/`, `server/admin.ts`, `server/control.ts` | Panel del anfitrión, acceso local, órdenes y configuración persistente |
| `server/` | Sala, reloj de simulación, validación de mensajes, visibilidad y resultados en SQLite |
| `src/net/`, `src/ui/online.ts` | Protocolo WebSocket, interpolación, acceso y espera |
| `src/main.ts` | Ciclo del navegador, menús en vivo, extracción y reinicio |

Lee el [análisis de la reescritura](docs/diseno.md) y la [guía del servidor dedicado](docs/servidor.md) antes de modificar la simulación.

### Verificación

```sh
npm test
npm run bench
npm run bench:domination
npm run build
npm run server:build
npm run test:admin
npm run test:online
npm run test:teams
npm run test:domination
npm run test:redeploy
npm run test:controls
npm run test:browser
npm run test:island
npm run test:pwa
```

La simulación `npm run bench:domination` juega 12 partidas por tamaño de sala con 6, 12, 16 y 24 bots. Mide victorias, duración, tiempo hasta la primera bandera propia y reapariciones por zona (base, A, B, C). Cuenta las que ocurren a menos de 280 unidades de un rival o con línea de tiro directa a menos de 960. Usa `npm run bench:domination -- 3` para reducir la muestra a tres partidas por tamaño.

Las nueve últimas pruebas usan Playwright. La de administración arranca el paquete generado con un perfil temporal y comprueba la consola, el panel privado y tres clientes conectados. La de redespliegue comprueba la selección con teclado y pantalla táctil y la reasignación al perder un objetivo. Las de equipos y Dominación cubren una sala con dos clientes y bots, la clasificación en pantalla táctil, la persistencia del modo y el reintento tras una descarga incompleta. La prueba multijugador abre dos clientes y contrasta la victoria registrada con el historial local. La de controles inicia Vite y comprueba las combinaciones del ratón, los gestos simultáneos con dos y tres dedos, el descenso, la cortina, la sustitución de rachas y el editor táctil en Chromium. La prueba PWA verifica la instalación, el arranque sin red y los cambios de versión. Con Chromium en otra ubicación define `CHROME_PATH` o instala el navegador con `npx playwright install chromium`. La variable opcional `CAPTURE_DIR` permite guardar capturas en una carpeta existente. La prueba de navegador sirve el HTML compilado por HTTP local, abre partidas y comprueba la reproducción de audio y los recursos integrados. Para probar un despliegue, define `FRONTLINE_URL` con su URL. La simulación del cambio de versión solo se ejecuta en el servidor local.

Después de publicar, ejecuta `npm run test:access` para comprobar el dominio público con Chromium. La prueba simula 512 kbit/s y 180 ms de latencia, entra en la edición ligera y verifica que el diagnóstico de las tres direcciones mide la red incluso con la PWA activa. La simulación no reproduce la ruta de un proveedor concreto.

Las ilustraciones del menú se crearon para Frontline. Los sprites y efectos se dibujan en Canvas 2D. Web Audio mezcla la música y los efectos originales creados con Sound con los sonidos de combate sintetizados en el navegador. Los iconos proceden de Lucide y las fuentes Anton, Barlow, Barlow Condensed e IBM Plex Mono se distribuyen mediante Fontsource.
