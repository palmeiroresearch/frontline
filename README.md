# Frontline 7.1 · Isla Bruma

Battle royale cenital de navegador. Salta sobre la isla, consigue equipo y busca una ruta hasta la próxima zona segura. Gana el último combatiente en pie.

![Menú de Frontline con el operador de Isla Bruma](docs/menu.jpg)

## Jugar

[Abrir Frontline en Cloudflare](https://frontline.palmeiro-research.workers.dev/)

La versión 7 funciona **en local, con una persona por partida**. En el menú, pulsa la tarjeta **Isla Bruma** para elegir entre entrenamiento y partidas de 2, 10, 20, 40 o 60 combatientes en total. También puedes cambiar la dificultad, el ritmo de la zona y el inicio en avión. El modo predeterminado incluye 39 bots.

En entrenamiento empiezas con 25 000 créditos y todos los apoyos. Desactiva el avión para aparecer cerca de la estación de Ciudadela. Explora sin límite de tiempo y usa la pausa para volver al menú.

### Sonido y ataque aéreo

El botón de ondas junto al altavoz reproduce o pausa la música de Isla Bruma. Algunos navegadores esperan a que pulses un botón para habilitar el audio. En **Ajustes** puedes regular la música, los botones y los pasos por separado. Al caminar, las pisadas cambian según el terreno y se amortiguan detrás de los muros.

Para probar el ataque aéreo en entrenamiento, pulsa **6**, apunta lejos de tu posición y gira el recorrido con **T**. Las flechas indican la dirección del caza. Haz clic para confirmar. El contorno marca el alcance de los siete impactos y se acorta a medida que caen las bombas.

![El caza pasa sobre Ciudadela y las bombas impactan en la zona señalada](docs/ataque-aereo.jpg)

### Ejecutar desde el código fuente

Usa Node.js 22.12 o superior y npm. El desarrollo y las pruebas se realizaron con Node.js 24.

```sh
npm ci
npm run dev
```

Para generar el **HTML portátil** ejecuta `npm run build`. El archivo `dist/index.html` incluye el juego, las fuentes, las ilustraciones y las licencias de los recursos externos. Puedes copiarlo por separado. Para servirlo por HTTP ejecuta `npm run preview`. El `index.html` de la raíz es la entrada de desarrollo y requiere Vite.

### Controles

| Acción | Tecla |
| --- | --- |
| Saltar y abrir el paracaídas | Espacio, una vez por acción |
| Dirigirse durante el descenso y caminar | WASD |
| Correr y deslizarse | Mayús y C |
| Apuntar, disparar y afinar puntería | Ratón, clic izquierdo y clic derecho |
| Recargar o intercambiar armas | R, 1, 2 y Q |
| Abrir puertas, saquear, comprar o aceptar contrato | E |
| Subir o bajar de un vehículo | V |
| Curarse | H |
| Fragmentación, flash y humo | G, F y X, después clic |
| UAV, mortero, ataque aéreo y enjambre | 4, 5, 6 y 7 |
| Girar el ataque aéreo | T |
| Consultar el mapa y colocar una marca | M y clic |
| Cancelar una selección, cerrar el mapa o pausar | Esc |
| Ajustes | O |

En pantalla táctil arrastra el pulgar izquierdo para moverte y el derecho para apuntar y disparar. Los botones inferiores activan acciones. La experiencia más completa se obtiene con teclado y ratón. El mapa táctico mantiene la partida en marcha. La tienda y el menú de pausa detienen la simulación local.

![Ruta de vuelo, diez distritos y zona de cierre](docs/despliegue.jpg)

### Combate y recursos

- La primera caja equipa un arma principal. Las siguientes dejan armas que puedes recoger con E. Munición, dinero, placas y botiquines se recogen al pasar cerca.
- Las ventanas permiten el paso de balas. Los muros y las puertas cerradas protegen del fuego. El humo oculta a los combatientes.
- Los contratos indican un área de búsqueda que se actualiza cada ocho segundos. El mapa señala las tiendas en verde y los contratos en amarillo.
- Las bajas otorgan créditos. Las rachas de 3, 5, 8 y 12 bajas desbloquean apoyos. El siguiente círculo blanco permite preparar la retirada antes de que se cierre el perímetro azul.
- Los ajustes y las estadísticas de las partidas terminadas se guardan en el navegador cuando admite almacenamiento local. Se excluyen los entrenamientos.

![Vista de Ciudadela con lluvia y una estación de compra](docs/combate.jpg)

## Desarrollo

| Ruta | Responsabilidad |
| --- | --- |
| `src/core/math.ts` | Geometría, intersecciones y números seudoaleatorios con semilla |
| `src/game/match.ts`, `model.ts` | Estado de la partida, despliegue, movimiento y paso de simulación |
| `src/game/rules.ts` | Cupos, dificultad, armas, equipamiento y precios |
| `src/game/island.ts`, `zone.ts` | Distritos, colisiones, navegación y zona segura |
| `src/game/bots.ts` | Percepción, reacción, búsqueda de recursos y retirada |
| `src/game/combat.ts`, `inventory.ts`, `airstrike.ts` | Disparos, daños, contratos, economía y apoyos |
| `src/audio/` | Tema del menú, banco de pasos y botones, caza e impactos |
| `src/view/` | Terreno, sprites, efectos, radar, HUD y audio |
| `src/ui/` | Menús, controles y preferencias |
| `src/main.ts` | Ciclo del navegador, pausa y reinicio |

Lee el [análisis de la reescritura](docs/diseno.md) y el [plan de servidor dedicado](docs/servidor.md) antes de modificar la simulación.

### Verificación

```sh
npm test
npm run bench
npm run build
npm run test:browser
```

La última prueba usa Playwright. Con Chromium en otra ubicación define `CHROME_PATH` o instala el navegador con `npx playwright install chromium`. La variable opcional `CAPTURE_DIR` permite guardar capturas en una carpeta existente. La prueba sirve el HTML compilado por HTTP local, abre partidas y comprueba la reproducción de audio y los recursos integrados. Para probar un despliegue, define `FRONTLINE_URL` con su URL.

Las ilustraciones del menú se crearon para Frontline. Los sprites y efectos se dibujan en Canvas 2D. Web Audio mezcla la música y los efectos originales creados con Sound con los sonidos de combate sintetizados en el navegador. Los iconos proceden de Lucide y las fuentes Anton, Barlow, Barlow Condensed e IBM Plex Mono se distribuyen mediante Fontsource.
