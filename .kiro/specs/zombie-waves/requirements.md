# Requisitos: Zombie Waves (FPS de oleadas en navegador)

## Resumen

Juego de disparos en primera persona, con estilo visual realista tipo Bodycam y mecánicas de oleadas tipo Call of Duty Zombies. Corre en el navegador y se ambienta en un laboratorio. Objetivo de rendimiento: 60 FPS en una GTX 1650 (4 GB de VRAM) con 16 GB de RAM, renderizando a 1280x720 y mostrando la salida a 1920x1080.

## Decisiones tomadas

- Modos: un jugador (sin red) y multijugador cooperativo en salas de hasta 4 jugadores.
- Cualquier jugador puede crear una sala y ser su host. El mecanismo del host sigue abierto (ver `design.md`).
- Motor de cliente: PlayCanvas (paquete npm `playcanvas`).
- Lenguaje: TypeScript en todo el proyecto. No se usa Rust.
- Arquitectura: monolito con capas (domain, application, infrastructure, presentation). El multijugador se añade en una fase posterior, como un adaptador de red, sin reescribir las reglas del juego.
- Ambientación: laboratorio.
- Mira en pantalla: activa por defecto, con opción para desactivarla.
- Assets: se crean desde cero (modelos, texturas, sonidos). No hay material previo.

## Glosario

- **Oleada (wave):** grupo de zombies que aparece de una vez. Al eliminarlos, empieza la siguiente.
- **Puntos:** moneda del juego. Se ganan matando y se gastan en barreras, armas y munición.
- **Barrera:** obstáculo que bloquea el paso entre zonas. Se abre comprándola.
- **Zona:** área del mapa delimitada por barreras.
- **Wall-buy:** punto fijo en una pared donde se compra un arma.
- **Sala:** partida multijugador identificada por un código de 6 caracteres.
- **Host:** jugador que crea una sala. Su equipo ejecuta la autoridad de la partida.
- **Autoridad:** la parte del sistema que decide el resultado de cada acción. Los demás equipos solo muestran y predicen.

## Requisitos

### R1. Modos de juego

1.1. Cuando el jugador elige "Un jugador", el sistema inicia una partida local sin conexión de red.
1.2. Cuando el jugador elige "Crear sala", se convierte en host y el sistema genera un código de 6 caracteres. Otros jugadores usan ese código para unirse.
1.3. Una sala admite hasta 4 jugadores, incluido el host.
1.4. Mientras la sala está en lobby, el host puede iniciar la partida.
1.5. Todos los jugadores de una sala comparten oleadas, zonas abiertas y zombies. No hay daño entre jugadores.
1.6. Cuando todos los jugadores mueren, la partida termina y se muestran la oleada alcanzada y la puntuación de cada jugador.
1.7. Si el host abandona la sala, la partida termina para todos. La migración de host queda fuera del MVP.

### R2. Control en primera persona

2.1. La cámara se sitúa a altura de ojos. El ratón controla la mirada, WASD el movimiento, Shift correr, R recargar y E comprar.
2.2. El arma tiene balanceo y el jugador sufre sacudida de cámara al moverse. Cada arma tiene retroceso propio al disparar.
2.3. La vida del jugador se regenera tras un tiempo configurable sin recibir daño.

### R3. Oleadas

3.1. Cada oleada define cuántos zombies aparecen. La cantidad crece por oleada según una fórmula configurable.
3.2. La vida y la velocidad de los zombies aumentan por oleada según valores configurables.
3.3. Los zombies aparecen solo en puntos de spawn de zonas abiertas.
3.4. Cuando mueren todos los zombies de una oleada, hay una pausa corta y luego empieza la siguiente.
3.5. La partida empieza en la zona inicial con la Glock 18, el arma predeterminada.

### R4. Puntos y compras

4.1. Los puntos se ganan por impactos y por muertes, con valores configurables.
4.2. Los puntos son individuales por jugador en multijugador.
4.3. Los puntos se gastan en tres cosas: abrir barreras, comprar armas en wall-buy y comprar munición.
4.4. Si el jugador no tiene puntos suficientes, la compra se rechaza y la interfaz muestra el motivo.
4.5. En multijugador, la autoridad de la sala valida cada compra.

### R5. Zonas y barreras

5.1. El mapa se divide en zonas conectadas por barreras que bloquean el paso.
5.2. Comprar una barrera abre la zona contigua para el resto de la partida.
5.3. Cada zona tiene al menos un wall-buy de arma.

### R6. Armas

6.1. Hay cuatro armas en el MVP: Glock 18 (pistola), escopeta, subfusil y fusil de asalto.
6.2. Cada arma define en configuración su cargador, munición de reserva, daño, cadencia, alcance y tiempo de recarga.
6.3. Un impacto en la cabeza multiplica el daño. El multiplicador es configurable.
6.4. Los disparos se resuelven con un raycast contra los hitboxes de los zombies.
6.5. El jugador lleva como máximo 2 armas: la predeterminada y una extra. La predeterminada nunca se pierde ni se reemplaza.
6.6. Si el jugador compra un arma nueva con el máximo de armas, la extra se reemplaza. Si compra un arma que ya lleva, recibe munición.
6.7. El jugador cambia entre sus armas con un comando de cambio de arma. Cambiar de arma cancela la recarga en curso.
6.8. Cada arma define cuántos perdigones dispara por tiro y su dispersión. Cada perdigón se resuelve con su propio raycast.

### R7. Zombies

7.1. Los zombies persiguen al jugador más cercano. Se mueven sobre una malla de navegación (grid o waypoints) generada desde el mapa.
7.2. Un zombie ataca cuerpo a cuerpo cuando está en alcance, con un cooldown configurable.
7.3. Los zombies no atraviesan barreras cerradas.
7.4. Los zombies no se solapan entre sí ni con las paredes. Un zombie no aparece en un punto de spawn ocupado por otro.

### R8. Estilo visual realista

8.1. El post-proceso en primera persona incluye distorsión de ojo de pez, aberración cromática, grano y viñeteo. Cada efecto tiene intensidad configurable.
8.2. Los materiales son PBR con texturas creadas para el proyecto.
8.3. La iluminación de las zonas está horneada. Solo hay una luz dinámica con sombra.
8.4. El HUD es mínimo: vida, munición, puntos y número de oleada. Incluye una mira en el centro de la pantalla, activa por defecto y desactivable en opciones.
8.5. El escenario es un laboratorio: pasillos metálicos, azulejos, vitrinas con muestras, equipos y luces fluorescentes.

### R9. Rendimiento

9.1. El render interno es 1280x720 y la salida se muestra a 1920x1080.
9.2. El objetivo es 60 FPS sostenidos en una GTX 1650 (4 GB) con Chrome en Windows, en una oleada de referencia definida en configuración, con 4 jugadores.
9.3. Los assets de GPU (texturas y mallas) ocupan como máximo 2 GB de VRAM.
9.4. Al arrancar, el sistema elige un preset de calidad (bajo, medio o alto) según la GPU detectada. El jugador puede cambiarlo.
9.5. Si el tiempo por frame supera el presupuesto durante 2 segundos, el sistema baja la resolución interna en pasos, hasta un mínimo de 540p.
9.6. Con Chrome o Edge, el juego usa WebGPU. Sin WebGPU usa WebGL 2 con el preset bajo.

### R10. Red (multijugador, fase posterior)

10.1. La autoridad de la sala corre en el equipo del host. Simula zombies, vida, puntos, compras y disparos. No se requiere un servidor de juego central operado por el proyecto.
10.2. El cliente predice su propio movimiento y lo reconcilia con las respuestas de la autoridad.
10.3. Los jugadores remotos se muestran con interpolación y un retraso de 100 ms.
10.4. Los disparos se validan en la autoridad con compensación de lag de hasta 150 ms.
10.5. La autoridad simula a 60 Hz y envía snapshots a 20 Hz.
10.6. Si un jugador no-host se desconecta, la sala sigue sin él. La reconexión queda fuera del MVP.

### R11. Fuera de alcance (MVP)

- Mystery box, perks, Pack-a-Punch.
- Revivir a compañeros caídos.
- Cuentas de usuario, matchmaking público y listas de partidas.
- PvP.
- Versión móvil.
- Servidor de juego central operado por el proyecto.
- Migración de host.
