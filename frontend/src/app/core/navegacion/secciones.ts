/** Secciones sin contenido todavía: ruta (sin «/» inicial) y título. Única fuente para rutas y migas de pan. */
export interface Seccion {
  readonly ruta: string;
  readonly titulo: string;
}

export const SECCIONES_PUBLICAS: readonly Seccion[] = [
  { ruta: 'cartel', titulo: 'Cartel del torneo' },
  { ruta: 'escenarios', titulo: 'Escenarios' },
  { ruta: 'ayuda', titulo: 'Ayuda' },
];

export const SECCIONES_ORGANIZADOR: readonly Seccion[] = [
  { ruta: 'org/jugadores', titulo: 'Jugadores' },
  { ruta: 'org/rondas', titulo: 'Rondas' },
  { ruta: 'org/clasificacion', titulo: 'Clasificación completa' },
  { ruta: 'org/estadisticas', titulo: 'Estadísticas de inicio' },
  { ruta: 'org/hoja-inicio', titulo: 'Hoja de inicio' },
  { ruta: 'org/final', titulo: 'Final' },
  { ruta: 'org/diplomas', titulo: 'Diplomas' },
  { ruta: 'org/premios', titulo: 'Sorteo de premios y deportividad' },
  { ruta: 'org/historico', titulo: 'Histórico' },
  { ruta: 'org/preferencias', titulo: 'Preferencias' },
];
