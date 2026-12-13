# Diseño: Zombie Waves

Ver los requisitos en `requirements.md`. Este documento describe la arquitectura, las decisiones y los puntos pendientes.

## 1. Decisiones de arquitectura

- **Monolito:** una sola aplicación web estática. No hay servidor en el MVP.
- **Arquitectura por capas:** `domain`, `application`, `infrastructure` y `presentation`.
- **Multijugador en una fase posterior:** las capas se diseñan desde ahora para que el multijugador sea un adaptador de red más, sin reescribir las reglas del juego.

Repositorio: `OscarArielManzano/zombiesgame`, clonado en `/projects/sandbox/zombiesgame`.

## 2. Capas

```
presentation     HUD, menús, pantallas, mira
      │
      ▼
application      GameSession, comandos, eventos, puertos, bucle de tick
      │
      ▼
domain           reglas puras: mundo, oleadas, combate, economía, zonas, IA

infrastructure   PlayCanvas, teclado y ratón, audio, carga de assets
                 implementa los puertos definidos en application
```

Reglas de dependencia:

- `domain` no importa nada fuera de `domain`. No usa PlayCanvas, el DOM, la red, `Date.now()` ni `Math.random()`.
- `application` importa `domain` y sus propios puertos. No importa `infrastructure` ni `presentation`.
- `infrastructure` implementa los puertos de `application`. Puede usar PlayCanvas y las APIs del navegador.
- `presentation` lee snapshots y envía comandos. Usa `application` y los tipos de `domain`.
- `main.ts` es la raíz de composición: crea los adaptadores, los inyecta y arranca la sesión.

Las reglas se verifican con ESLint y `no-restricted-imports` (tarea 0.2), para que una importación incorrecta falle en el editor y en el build.

## 3. Estructura de carpetas

```
zombiesgame/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.js
├── index.html
├── src/
│   ├── domain/
│   │   ├── world/        World, Player, Zombie, Zone, Barrier, Weapon (datos planos, IDs numéricos)
│   │   ├── movement/     Movimiento con colisión AABB
│   │   ├── combat/       Raycast, hitboxes, daño
│   │   ├── waves/        Máquina de estados de oleadas y fórmulas
│   │   ├── economy/      Puntos y compras
│   │   ├── ai/           Grid de navegación, A*, persecución
│   │   ├── map/          Definición del laboratorio (datos)
│   │   ├── config/       balance.ts
│   │   └── rng.ts        RNG con semilla
│   ├── application/
│   │   ├── commands/     Tipos de comando (datos)
│   │   ├── session/      GameSession: aplica comandos y avanza ticks fijos
│   │   ├── ports/        Renderer, InputSource, Clock, AudioPort
│   │   └── snapshot.ts   Vista de solo lectura del estado
│   ├── infrastructure/
│   │   ├── playcanvas/   Renderer, cámara, post-proceso, pool de entidades
│   │   ├── input/        Teclado y ratón a comandos
│   │   ├── audio/        WebAudio
│   │   └── assets/       Carga de glTF, texturas y configuración
│   ├── presentation/
│   │   ├── hud/          Vida, munición, puntos, oleada, mira
│   │   └── screens/      Menú, resultados, opciones
│   └── main.ts           Raíz de composición
├── assets/               Fuentes .blend, texturas originales, audio fuente
├── tools/                Scripts de Blender y pipeline de assets
└── docs/                 perf-log.md, architecture.md, deploy.md
```

## 4. Dominio

- **Datos planos:** el estado es un objeto con arrays de datos planos (números, cadenas, booleanos). No tiene métodos ni referencias a objetos del motor. Las entidades se referencian por ID numérico estable.
- **Funciones puras:** `applyCommand(world, command)` aplica una acción del jugador. `tick(world, dt)` avanza movimiento, IA, oleadas y combate. Devuelven el nuevo estado y una lista de eventos de dominio.
- **Eventos:** `hit`, `kill`, `wave_start`, `wave_end`, `purchase_result`, `player_down`, `game_over`. Son datos, no llamadas a otras capas.
- **RNG:** el estado del generador vive dentro de `World`. Con la misma semilla y los mismos comandos, el resultado es idéntico.
- **Balance:** todos los números de oleadas, daño, puntos y precios están en `domain/config/balance.ts`.

### Mapa de laboratorio (propuesta inicial)

Tres zonas para el bloqueo de la fase 2:

1. **Recepción y pasillo principal:** zona inicial, con un wall-buy de munición para la Glock 18.
2. **Sala de experimentos:** detrás de la primera barrera. Tiene escopeta y subfusil.
3. **Almacén de muestras:** detrás de la segunda barrera. Tiene el fusil de asalto y munición.

Los nombres y la distribución son propuestas. Se ajustan cuando haya planos.

## 5. Aplicación

- **`GameSession`:** guarda el `World`, recibe comandos con `submit(command)` y avanza la simulación a paso fijo de 60 Hz usando el puerto `Clock`. Después de cada tick publica un `Snapshot` y los eventos.
- **Comandos:** datos planos, por ejemplo `{ type: "fire", weaponId, dirX, dirY, dirZ }`. Ninguno contiene funciones.
- **Snapshot:** copia de solo lectura del estado que necesitan el renderer y el HUD. No expone objetos internos del dominio.
- **Interpolación:** la simulación va a 60 Hz y la pantalla puede ir a otra frecuencia. `GameSession.renderSnapshot` mezcla las posiciones del tick anterior y del actual según la fracción de tick transcurrida. La mirada del jugador no se interpola, para no retrasar el ratón.
- **Puertos:**
  - `Renderer`: recibe snapshots y los dibuja.
  - `InputSource`: entrega comandos de la acción del jugador.
  - `Clock`: entrega el tiempo, para que el dominio no lo lea del sistema.
  - `AudioPort`: reproduce efectos a partir de eventos.

## 6. Infraestructura y presentación

- **`infrastructure/playcanvas`:** implementa `Renderer`. Crea entidades una vez y las reutiliza con un pool. Los zombies no se crean ni destruyen durante la partida.
- **Resolución:** el canvas tiene resolución interna de 1280x720 y se muestra a 1920x1080 si la ventana lo permite. En ventanas más pequeñas se reduce conservando la proporción 16:9, sin recortar. El navegador hace el escalado. Un shader de escalado se puede añadir después si la imagen se ve blanda.
- **Post-proceso:** pase final con fisheye, aberración cromática, grano y viñeteo. Cada efecto tiene un parámetro en configuración.
- **`presentation`:** lee el snapshot y dibuja el HUD con DOM. La mira se puede desactivar en opciones y la preferencia se guarda en `localStorage`. El HUD avisa de lo que se puede comprar al alcance y explica por qué se rechaza una compra.
- **Efectos de un instante:** el puerto `Renderer` recibe también los eventos de cada tick (`handleEvents`) para el retroceso y el fogonazo del arma, que no se deducen del estado. El retroceso de cada arma está en `infrastructure/playcanvas/weapon-view-config.ts` y es solo visual.
- **Audio:** `infrastructure/audio` sintetiza los sonidos con WebAudio (ruido filtrado y tonos), sin archivos. El contexto se crea al primer gesto del usuario, al capturar el ratón.
- **Ciclo de la aplicación:** `AppFlow` gestiona cinco estados: menú, partida, pausa, final y resultados. Cada partida es un `Match` que crea la sesión, la entrada, el renderer y el HUD, y los libera al terminar. Soltar el ratón (Esc, Alt+Tab) pausa la partida y congela la simulación. Al reanudar, `GameSession.resync` descarta el tiempo parado. Cuando cae el último jugador, la escena sigue 1,8 s y salen los resultados.
- **Resultados:** `MatchStats` cuenta muertes, muertes a la cabeza y puntos ganados a partir de los eventos. Muestra los puntos ganados en total porque el saldo baja al comprar. El evento `hit` lleva sus puntos para que la cuenta no repita el balance.
- **Opciones de depuración:** con `?debug` en la URL, `?debug&points=5000&weapons=shotgun` da puntos y armas al empezar, y se muestra una línea de diagnóstico. Sin `debug` se ignoran.

## 7. Preparación para el multijugador

Estas reglas se cumplen desde la fase 1. Así el multijugador no obliga a reescribir el dominio.

1. Los comandos son datos serializables.
2. Los snapshots son datos serializables. El renderer y el HUD solo leen snapshots.
3. Las entidades tienen IDs numéricos estables.
4. El reloj y el RNG se inyectan. El dominio no lee el tiempo ni genera aleatoriedad por su cuenta.
5. Los eventos de dominio son datos.
6. Toda acción del jugador entra por `GameSession.submit(command)`. En un jugador, el comando se aplica en local. En multijugador, el mismo comando se envía a la autoridad.

Lo que se añade después, sin tocar `domain`:

- Puerto `Transport` en `application/ports` y adaptador en `infrastructure/network`.
- Una `GameSession` que corre en la autoridad, con los mismos comandos.
- Predicción y reconciliación en la `GameSession` del cliente.
- Interpolación de jugadores remotos en `infrastructure`.
- Módulo `application/rooms` (salas, códigos, lobby) y pantallas nuevas en `presentation`.

## 8. Simulación fuera del hilo principal

En la fase 2 la `GameSession` corre en el hilo principal. Se mide con la oleada de referencia. Si el tiempo de simulación supera el presupuesto de la sección 9, la sesión se mueve a un Web Worker. Como `domain` no depende del navegador, ese cambio solo afecta a la capa de aplicación e infraestructura.

## 9. Presupuesto de rendimiento

Estas cifras son puntos de partida. Se validan con medición en la GTX 1650.

| Recurso | Presupuesto inicial |
|---|---|
| Tiempo por frame | 16,6 ms (60 FPS) |
| Tiempo de simulación por tick | Menos de 2 ms con 30 zombies |
| VRAM para assets | 2 GB como máximo |
| Draw calls por frame | Menos de 1000 |
| Zombies en pantalla (oleada de referencia) | 30 |

## 10. Decisiones

| Tema | Decisión | Alternativa descartada | Motivo |
|---|---|---|---|
| Estructura | Monolito con capas | Monorepo con servidor desde el inicio | Un solo juego en navegador no necesita servidor. Las capas dejan el multijugador como adaptador. |
| Motor de cliente | PlayCanvas (npm), código primero | Three.js | WebGPU con respaldo a WebGL 2, licencia MIT y física disponible si hiciera falta. |
| Editor | Opcional. La escena se construye en código y glTF | Editor de PlayCanvas como fuente de verdad | Mantiene todo en el repositorio y en TypeScript. |
| Lenguaje | TypeScript en todo el proyecto | Rust | Decisión del usuario. |
| Simulación | En el hilo principal, con mudanza a Worker si el perfilado lo exige | Worker desde el inicio | Menos complejidad en la fase 1. El dominio no cambia al mudarla. |
| Física | Colisiones propias (AABB) | Motor físico en WASM | El juego no necesita cuerpos rígidos. |
| Persistencia | Ninguna | Base de datos | No hay cuentas en el MVP. |
| Autoridad del multijugador | Pendiente (sección 12) | Decidida ahora | Se decide al empezar la fase 3. |

## 11. Riesgos

- **VRAM:** cuatro armas con texturas 2K y un zombie animado pueden superar 2 GB. Se mitiga con texturas 1K o 512 px en zombies, compresión KTX2 (BC7) y atlas de texturas.
- **Draw calls con zombies animados:** cada zombie animado es una llamada de dibujo. Se mitiga con LOD, animaciones de pocos huesos y, si hace falta, instancing de zombies lejanos.
- **WebGPU en Windows con drivers antiguos:** la GTX 1650 necesita drivers recientes. Hay que probarlo en la fase 0.
- **Assets creados desde cero:** el arte es el cuello de botella de tiempo. Se empieza con geometría de bloqueo y se reemplaza por assets finales en la fase 4.
- **Disciplina de capas:** es fácil que el dominio acabe importando PlayCanvas por comodidad. La regla de ESLint lo impide.

## 12. Pendiente (fase 3, multijugador)

¿Quién es la autoridad de la sala?

- **Opción A:** programa Node en el equipo del host, expuesto con un túnel o reenvío de puertos. Los clientes se conectan por WebSocket.
- **Opción B:** el navegador del host es la autoridad. Los clientes se conectan por WebRTC con un servicio pequeño de señalización. Recomendación: B, porque cualquier jugador puede crear una sala sin instalar nada.

La decisión afecta solo a dónde corre la `GameSession` de la autoridad y al adaptador de `Transport`. El dominio no cambia.
