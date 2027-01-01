// DTOs de la vista pública (copia mínima a mano; se generarán desde OpenAPI cuando exista el contrato, ADR-2).
// Solo datos ya decididos como públicos (docs/analisis-funcional.md §10): no incluyen las listas de ejército detalladas.

export type Bando = 'Aliados' | 'Eje';

/** `''` = sin resultado aún. */
export type ResultadoMesa = '' | 'A' | 'B' | 'E';

export interface TorneoResumen {
  nombre: string;
  /** Fecha ISO (AAAA-MM-DD). */
  fecha: string;
  /** Última ronda generada (0 si aún no hay ninguna). */
  rondaActual: number;
  /** Rondas previstas del torneo (Preferencias del organizador). */
  totalRondas: number;
}

export interface JugadorPublico {
  id: string;
  nombre: string;
  club: string;
  ejercito: string;
  bando: Bando | '';
}

export interface MesaPublica {
  jugadorA: string;
  /** `null` = descanso (BYE). */
  jugadorB: string | null;
  resultado: ResultadoMesa;
  dadosA?: number;
  dadosB?: number;
}

export interface RondaPublica {
  numero: number;
  mesas: MesaPublica[];
}

export interface FilaClasificacion {
  posicion: number;
  jugadorId: string;
  nombre: string;
  club: string;
  ejercito: string;
  bando: Bando | '';
  puntos: number;
  victorias: number;
  empates: number;
  derrotas: number;
  difDados: number;
  coef: number;
}

export interface TorneoPublico {
  torneo: TorneoResumen;
  jugadores: JugadorPublico[];
  rondas: RondaPublica[];
  clasificacion: FilaClasificacion[];
}
