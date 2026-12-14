# Tareas: Zombie Waves

Las tareas se ejecutan en orden. Cada fase termina con una verificación manual. Requisitos en `requirements.md`, diseño en `design.md`.

Las mediciones de rendimiento se hacen en Chrome sobre la GTX 1650 (4 GB), con la oleada de referencia. Los resultados van a `docs/perf-log.md`, dentro del repositorio.

**Orden de ejecución: fase 0, 1, 2, 4, 5 y al final la 3 (multijugador).** Primero se termina el juego de un jugador, con su aspecto y su rendimiento, y después se añade la red. Los números de fase no cambian para no romper las referencias de `design.md`. La tarea 5.5, que necesita la fase 3, se hace cuando esta termine.

**Sobre Blender (tarea 4.1 y 4.2):** el entorno donde trabaja el agente no puede instalarlo, porque su red solo llega al registro de npm. Los assets se crean en código (texturas y mallas procedurales). Si se quieren modelos hechos en Blender, los exporta el usuario a glTF y se integran con el pipeline de la tarea 4.1.

## Fase 0. Base del proyecto y capas

- [x] 0.1 Crear el proyecto en la raíz de `zombiesgame`: Vite, TypeScript estricto y Node 24. Crear las carpetas `src/domain`, `src/application`, `src/infrastructure`, `src/presentation` y `src/main.ts`.
- [x] 0.2 Configurar ESLint con `no-restricted-imports` para las reglas de dependencia de `design.md`, sección 2. Un import prohibido debe fallar el lint.
- [x] 0.3 Arrancar la app PlayCanvas desde `src/infrastructure/playcanvas`. El canvas tiene resolución interna 1280x720 y se muestra a 1920x1080 con CSS. _Requisitos: 9.1_
- [x] 0.4 Mostrar FPS y tiempo por frame en `src/presentation`. _Requisitos: 9.2_
- [x] 0.5 Implementar el pase de post-proceso (fisheye, aberración cromática, grano, viñeteo) en `src/infrastructure/playcanvas`, con parámetros desde configuración. _Requisitos: 8.1_
- [x] 0.6 **Verificación manual:** escena vacía con post-proceso a 60 FPS en la GTX 1650. Confirmar que WebGPU está activo en Chrome. Si no alcanza 60 FPS, reducir efectos antes de seguir.

## Fase 1. Dominio y aplicación

- [x] 1.1 Definir en `src/domain/world` los tipos `World`, `Player`, `Zombie`, `Zone`, `Barrier` y `Weapon` como datos planos con IDs numéricos. _Requisitos: 3.1, 6.2_
- [x] 1.2 Crear `src/domain/config/balance.ts` con valores iniciales de oleadas, armas, puntos y precios. _Requisitos: 3.2, 4.1, 6.2_
- [x] 1.3 Crear `src/domain/rng.ts`: generador con semilla cuyo estado vive dentro de `World`.
- [x] 1.4 Implementar el movimiento con colisión AABB en `src/domain/movement`. _Requisitos: 2.1_
- [x] 1.5 Implementar el disparo con raycast contra hitboxes y el daño por cabeza y cuerpo en `src/domain/combat`. _Requisitos: 6.3, 6.4_
- [x] 1.6 Implementar la máquina de estados de oleadas en `src/domain/waves`: esperando, en curso y pausa. _Requisitos: 3.1, 3.4_
- [x] 1.7 Implementar el grid de navegación generado desde el mapa, A*, persecución y ataque cuerpo a cuerpo con cooldown en `src/domain/ai`. _Requisitos: 7.1, 7.2, 7.3_
- [x] 1.8 Implementar puntos y compras en `src/domain/economy`, con validación y motivo de rechazo. _Requisitos: 4.1, 4.3, 4.4_
- [x] 1.9 Implementar la vida con regeneración tras un tiempo sin daño en `src/domain/world`. _Requisitos: 2.3_
- [x] 1.10 Definir los comandos como datos planos en `src/application/commands` (`move`, `fire`, `reload`, `switch_weapon`, `buy`) y el método `GameSession.submit()` que los aplica. Es la preparación para el multijugador.
- [x] 1.11 Implementar el bucle de tick fijo de 60 Hz en `GameSession`, con el puerto `Clock`. Publica eventos de dominio y un `Snapshot` de solo lectura. _Requisitos: 10.5 (preparación)_
- [x] 1.12 Definir los puertos en `src/application/ports`: `Renderer`, `InputSource`, `Clock` y `AudioPort`.
- [x] 1.13 **Verificación manual:** ejecutar una partida de 60 segundos de tiempo simulado sin render y revisar en consola los eventos de oleada. No se añaden tests automatizados salvo que los pidas. Se ejecuta con `npm run simulate` (`tools/simulate.ts`).

## Fase 2. Un jugador jugable

- [x] 2.1 Definir el laboratorio en `src/domain/map`: 3 zonas, 2 barreras, spawns y wall-buys. _Requisitos: 5.1, 5.3, 8.5_
- [x] 2.2 Generar la geometría provisional del laboratorio en `src/infrastructure/playcanvas` a partir de `src/domain/map`. _Requisitos: 8.5_
- [x] 2.3 Implementar el adaptador de entrada en `src/infrastructure/input`: teclado y ratón a comandos. _Requisitos: 2.1_
- [x] 2.4 Implementar el adaptador `Renderer` en PlayCanvas: sincroniza el snapshot con entidades y usa un pool para los zombies. _Requisitos: 8.4_
- [x] 2.5 Implementar la cámara en primera persona, con balanceo de arma y sacudida al moverse. _Requisitos: 2.1, 2.2_
- [x] 2.6 Crear las cuatro armas provisionales, con retroceso propio y sonido básico en `src/infrastructure/audio`. _Requisitos: 2.2, 6.1_
- [x] 2.7 Implementar el HUD en `src/presentation/hud`: vida, munición, puntos, oleada y mira desactivable. _Requisitos: 8.4_
- [x] 2.8 Implementar las pantallas de menú y resultados en `src/presentation/screens`. _Requisitos: 1.1, 1.6_
- [x] 2.9 Completar el flujo: oleada 1 hasta la muerte del jugador, con pantalla de resultados. _Requisitos: 3.4, 3.5_
- [ ] 2.10 **Verificación manual:** oleada de referencia a 60 FPS en la GTX 1650. Si el tiempo de simulación supera 2 ms, mover `GameSession` a un Web Worker sin cambiar `domain`. Anotar el resultado en `docs/perf-log.md`. _Requisitos: 9.2_

## Fase 3. Multijugador (se hace al final)

Empieza después de cerrar las fases 4 y 5. Antes hay que decidir la autoridad de la sala (opción A o B, en `design.md`, sección 12).

- [ ] 3.1 Decidir la autoridad: opción A (Node en el PC del host) u opción B (navegador del host con WebRTC).
- [ ] 3.2 Definir el puerto `Transport` en `src/application/ports` e implementar el adaptador en `src/infrastructure/network`.
- [ ] 3.3 Crear el protocolo versionado con los comandos y snapshots, que ya son datos planos. _Requisitos: 10.1_
- [ ] 3.4 Ejecutar `GameSession` en la autoridad a 60 Hz y enviar snapshots a 20 Hz. _Requisitos: 10.1, 10.5_
- [ ] 3.5 Implementar la predicción y la reconciliación en la `GameSession` del cliente. _Requisitos: 10.2_
- [ ] 3.6 Implementar la interpolación de jugadores y zombies remotos con retraso de 100 ms en `src/infrastructure/network`. _Requisitos: 10.3_
- [ ] 3.7 Validar comandos en la autoridad: cadencia, munición y origen cercano al jugador. Compensar el lag de hasta 150 ms al validar disparos. Validar también las compras. _Requisitos: 4.5, 10.4_
- [ ] 3.8 Implementar salas en `src/application/rooms`: crear con código de 6 caracteres, unirse, lobby y botón de inicio para el host. Pantallas en `src/presentation`. _Requisitos: 1.2, 1.3, 1.4_
- [ ] 3.9 Manejar desconexiones: si el host sale, la partida termina para todos. Si otro jugador sale, la sala sigue. _Requisitos: 1.5, 1.7, 10.6_
- [ ] 3.10 **Verificación manual:** dos clientes en la misma sala con latencia simulada de 100 ms y 150 ms. Confirmar que el disparo se ve igual en ambos. Anotar el resultado en `docs/perf-log.md`.

## Fase 4. Realismo y contenido

- [ ] 4.1 Crear el pipeline en `tools/`: Blender a glTF 2.0, con compresión meshopt y textura KTX2 (BC7). _Requisitos: 9.3_
- [ ] 4.2 Crear los modelos: 4 armas, zombie animado, escenario de laboratorio por zonas y vitrinas con muestras. Blender no está instalado en el entorno, así que hay que instalarlo antes de empezar esta tarea.
- [ ] 4.3 Crear texturas PBR propias e iluminación horneada por zona, con una luz dinámica con sombra. _Requisitos: 8.2, 8.3_
- [ ] 4.4 Añadir audio: disparos, recargas, pasos, zombies y compras. _Requisitos: 2.2_
- [ ] 4.5 Ajustar los presets de calidad bajo, medio y alto. _Requisitos: 9.4_
- [ ] 4.6 **Verificación manual:** VRAM de assets menor o igual a 2 GB, medida en Chrome. _Requisitos: 9.3_

## Fase 5. Optimización y despliegue

- [ ] 5.1 Perfilar la oleada de referencia en la GTX 1650 y ajustar los presupuestos de draw calls, triángulos y VRAM. _Requisitos: 9.2_
- [ ] 5.2 Implementar el escalado dinámico de resolución, con mínimo de 540p. _Requisitos: 9.5_
- [ ] 5.3 Crear la ruta de WebGL 2 con preset bajo para navegadores sin WebGPU. _Requisitos: 9.6_
- [ ] 5.4 Hacer el build estático del cliente y documentarlo en `docs/deploy.md`. Documentar el despliegue del multijugador cuando se complete la fase 3.
- [ ] 5.5 **Verificación manual:** partida de 4 jugadores con oleadas completas y 60 FPS en la GTX 1650. Requiere la fase 3.
