import { FilaClasificacion } from './clasificacion';

export interface GanadorFinal { id: string; nombre: string }

/** Un premio activo con sus ganadores (varios si hay empate; ninguno si aún no hay datos). */
export interface PremioFinal {
  clave: string;
  titulo: string;
  /** `cifra`: gana quien más suma; `votacion`: media de las notas; `mencion`: por clasificación o elegido a mano. */
  tipo: 'cifra' | 'votacion' | 'mencion';
  ganadores: GanadorFinal[];
  /** Cifra ganadora o media de la votación. */
  valor?: number;
  votos?: number;
  /** Elegido a mano por el organizador. */
  manual?: boolean;
}

export interface PuestoPodio {
  posicion: number;
  jugadorId: string;
  nombre: string;
  ejercito: string;
  bando: 'Aliados' | 'Eje' | '';
  puntos: number;
}

export interface DueloBandos { aliados: number; eje: number; empates: number; espejo: number; total: number }

/** Hoja de resultados finales del torneo activo (zona de organizador). */
export interface ResultadoFinal {
  rondas: number;
  /** Vacío mientras no haya resultados. */
  podio: PuestoPodio[];
  premios: PremioFinal[];
  duelo: DueloBandos;
  clasificacion: FilaClasificacion[];
}

/** Resultado de archivar: `creado` si es un registro nuevo, `false` si actualiza el que ya tenía este torneo. */
export interface ResultadoArchivo { creado: boolean; resumen: import('./historico').ResumenRegistro }
