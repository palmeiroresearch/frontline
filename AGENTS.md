# Frontline

## Directrices permanentes del proyecto

- Cada cambio de jugabilidad debe funcionar en la partida local sin red y en el servidor dedicado en macOS, Windows y Linux. Usa una sola simulación en `src/game`, independiente del navegador, del sistema operativo y del transporte.
- Al cambiar mecánicas, revisa las entradas permitidas, la simulación, la información que se puede revelar por jugador, la sincronización y la interfaz. Actualiza protocolo, pruebas y documentación cuando proceda. Mantén compatibles las configuraciones de salas con personas y bots.
- El servidor decide el tiempo, la identidad de la sesión, los movimientos, colisiones, compras, impactos, daño y resultados. Valida todas las entradas, limita su frecuencia y evita transmitir información oculta que pueda aprovechar un cliente modificado. No confíes en datos de combate aportados por el cliente.
- Mantén separados el entrenamiento, las estadísticas locales y los resultados de cada servidor. Solo un servicio de confianza con identidad verificada podrá aportar resultados al futuro emparejamiento por habilidad. Nunca importes el historial del navegador a una clasificación.
- Comprueba la compilación, las pruebas locales, el multijugador y el arranque sin red. Distribuye también el cliente actualizado con el servidor. Mantén las direcciones públicas de Pages y Workers en la misma versión y comprueba el acceso con conexiones lentas.
