# Partidas privadas y servidor dedicado

## Qué está implementado

La versión local ejecuta una persona y entre cero y 59 bots. El módulo `src/game/rules.ts` contiene una función pura que decide si se puede iniciar una sala y calcula sus bots. Las pruebas cubren las combinaciones propuestas.

| Capacidad total | Mínimo humano | Humanos conectados | Rellenar con bots | Resultado |
| ---: | ---: | ---: | --- | --- |
| 40 | 1 | 1 | Sí | 1 persona y 39 bots |
| 40 | 3 | 2 | Sí | Esperar a una persona más |
| 40 | 3 | 3 | Sí | 3 personas y 37 bots |
| 40 | 40 | 39 | No | Esperar a una persona más |
| 40 | 40 | 40 | No | 40 personas |
| 1 | 1 | 1 | No | Entrenamiento individual |

El anfitrión cuenta como una persona. Para esperar al anfitrión y a tres amigos se configura un mínimo de cuatro. Si una sala admite más personas que su mínimo y el relleno está desactivado, empieza con las personas presentes.

```ts
import { planLobby } from '../src/game/rules'

const rules = { capacity: 40, minHumans: 3, fillBots: true }
const decision = planLobby(rules, 3)
// { ready: true, waiting: 0, bots: 37 }
```

El código de sala aún no gestiona conexiones, identidad, invitaciones ni sincronización. El juego sigue siendo individual. El alojamiento de archivos estáticos permite descargar el cliente y cada navegador mantiene una sesión independiente.

## Próxima fase propuesta

1. **Separar el estado de cada participante.** Actualmente `Match.player` identifica al actor cero, `Match.step` recibe una única entrada y la partida local termina cuando muere ese actor. Mover la selección de apoyo, el contrato, el UAV, la tienda y los avisos al estado individual. Procesar entradas por identificador y mantener la ronda hasta que quede un superviviente.
2. **Crear salas en Node.js.** Admitir una invitación privada y configuración de plazas, umbral de inicio, relleno, dificultad y ritmo. Al completarse la cuenta atrás, volver a evaluar `planLobby` para considerar desconexiones de última hora. Reservar las plazas humanas antes de generar los bots.
3. **Ejecutar el combate en el servidor.** El cliente envía intenciones de movimiento, puntería y acciones numeradas. El servidor valida compras, colisiones, impactos y cadencia. La tienda y el mapa de un jugador deben permitir que la simulación continúe para el resto.
4. **Sincronizar.** Probar primero WebSocket con instantáneas a 15–20 Hz y simulación a 60 Hz. Interpolar posiciones remotas y reconciliar la predicción local con la última entrada confirmada. Enviar solo información visible y señales de radar permitidas.
5. **Validar antes del despliegue.** Ensayar tres clientes con 37 bots, 40 clientes sin bots, abandono durante la espera, pérdida de conexión y reconexión. Medir latencia, ancho de banda y coste por sala con carga real antes de elegir el servidor.
