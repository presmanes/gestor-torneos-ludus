/** Rondas del torneo (zona de organizador). Misma forma que la API `/api/v1/torneo/rondas`. */
export interface JugadorMesa { id: string; nombre: string }

export interface MesaRonda {
  mesa: number;
  a: JugadorMesa;
  /** `null` = descanso (BYE). */
  b: JugadorMesa | null;
  /** Emparejamiento fijado a mano. */
  forzada: boolean;
}

export interface Ronda { numero: number; mesas: MesaRonda[] }

/** Emparejamiento fijado: `[idA, idB]`, o `[idA, null]` para fijar un descanso. */
export type Fijado = [string, string | null];

export interface OpcionesSorteo {
  fijados: Fijado[];
  /** Permite sortear aunque la ronda anterior tenga mesas sin resultado. */
  confirmarSinResultados: boolean;
}

export const MAX_RONDAS = 15;
export const MAX_FIJADOS = 8;
