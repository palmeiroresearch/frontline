# De Frontline 6.2.1 a Isla Bruma

## Diagnóstico y decisiones

La versión 6.2.1 concentraba estilos, estado global, eventos, simulación y renderizado en un HTML de 80 779 bytes. Ya incluía índices espaciales, cachés de terreno, combate con cobertura, contratos, vehículos y apoyos. Se conservaron esas ideas y se reescribieron los sistemas con módulos de TypeScript.

TypeScript permite comprobar que el cliente y la simulación usan las mismas estructuras de datos. Las reglas se pueden ejecutar con Node.js para las pruebas y para el servidor dedicado. Canvas 2D cubre la vista cenital y los efectos sin descargar un motor adicional. Vite genera un único HTML transportable.

| Hallazgo en 6.2.1 | Decisión actual |
| --- | --- |
| El combate esperaba hasta el segundo 19 incluso al aterrizar antes | Cada actor entra en combate al tocar tierra. Los bots conceden un breve margen al recién llegado si aún no ha disparado. |
| El cierre gravitaba siempre hacia el centro del mundo | Siete etapas con centros desplazados y un perímetro futuro visible |
| Los bots corregían choques mediante giros y cambios de dirección | Rutas en cuadrícula, enlaces transitables en caché, pausas para saquear y reacción escalonada según dificultad |
| Se mezclaban temporizadores del navegador y tiempo de partida | El núcleo avanza en pasos de 1/60 s. Desde 7.2 la tienda y los menús bloquean la entrada del jugador y mantienen activos los temporizadores, los bots y los daños. |
| El terreno partía de una superficie de 6000 × 6000 y se dividía en teselas | Una superficie estática de 3584 × 3584 para una isla de 8192 unidades de lado y un radar reducido, reutilizados entre partidas |
| El campo de juego tenía proporción fija de 3 a 2 | Cámara adaptable, interfaz de pantalla completa y controles táctiles |

Bruma 7.8 tiene veinte distritos y cinco cruces de río. Las posiciones de las paredes, puertas, muebles y cofres interiores proceden del mismo módulo de geometría que utiliza el servidor. La terminal, el hospital y los vestuarios se dibujan a resolución nativa al entrar por primera vez. El radar y el terreno se reutilizan al volver al menú. Los índices espaciales limitan las consultas a edificios y puertas próximos. Los rayos largos descartan las columnas que no atraviesan.

Los bots de Bruma priorizan el avance al destino con una cola de prioridad. Cada consulta visita como máximo 840 nodos antes de devolver un tramo parcial y continuar la marcha. Dársena conserva la búsqueda en anchura. La simulación y los efectos de pantalla usan generadores aleatorios independientes. Se reutilizan las partículas con límites de 78, 190 y 360 según la calidad.

## Rendimiento y alcance de las pruebas

`npm run bench` simula los primeros 30 segundos de cuatro partidas por configuración. El observador recupera vida en cada paso para evitar una salida prematura. Se miden 7200 pasos por configuración. Una ejecución de referencia bajo Node.js 24 arrojó estos tiempos.

| Combatientes | Media por paso | Percentil 95 |
| --- | ---: | ---: |
| 20 | 0,149 ms | 0,476 ms |
| 40 | 0,105 ms | 0,275 ms |
| 60 | 0,183 ms | 0,526 ms |

Estas cifras cubren únicamente la simulación en la máquina de prueba. La generación inicial de terreno, el dibujo, el sonido y el coste de red quedan fuera de la medición. El rendimiento varía según equipo y carga. En el navegador se pueden consultar los FPS desde Ajustes y reducir la calidad para limitar resolución, sombras y partículas.

Los ensayos en navegador usan Chromium de escritorio y emulación táctil. Queda pendiente comprobar Safari, Firefox, dispositivos móviles físicos y sesiones largas entre equipos físicos.

## Añadir funciones

- **Arma nueva.** Añade su ficha al final de `guns` en `rules.ts`. Revisa la selección de cajas de `inventory.ts`, el dibujo y la longitud del arma en `sprites.ts`, y su perfil en `sound.ts`. Amplía las pruebas de munición y daño. Los identificadores actuales corresponden a posiciones del catálogo.
- **Otro mapa.** Extrae la geometría y el estilo de Isla Bruma en una definición de mapa. Usa su identificador para la caché de terreno de `terrain.ts`. Actualmente hay una única isla fija y se reutiliza su dibujo.
- **Nuevo apoyo.** Define coste, alcance, tecla y límite. Añade el comportamiento en `combat.ts`, la reserva del actor, el aviso visual en `renderer.ts`, los controles y una prueba de consumo. El inventario actual emplea índices numéricos y las primeras filas de la tienda comparten esos índices.
- **Otro cliente.** Mantén el DOM, el audio y las partículas fuera de `src/game`. Procesa los eventos generados durante cada paso antes del siguiente, que vacía la cola.

Las configuraciones de 6.2.1 y las estadísticas nuevas usan claves de almacenamiento distintas. Esta versión cambia el mapa, el balance y los niveles gráficos. La resolución se adapta al dispositivo según el perfil seleccionado.
