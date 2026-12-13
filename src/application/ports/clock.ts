/**
 * Fuente de tiempo. El dominio no lee el reloj del sistema (design.md, sección 7, punto 4): la
 * sesión de juego pregunta la hora a este puerto, y en las pruebas se sustituye por un reloj manual.
 */
export interface Clock {
  /** Tiempo monótono en segundos. Solo importan las diferencias entre dos lecturas. */
  now(): number;
}
