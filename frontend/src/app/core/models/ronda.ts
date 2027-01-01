/** Rondas del torneo (zona de organizador). Misma forma que la API `/api/v1/torneo/rondas`. */
export interface JugadorMesa { id: string; nombre: string }

/** `''` = sin resultado. «A» y «B» son el jugador 1 y el jugador 2 de la mesa. El abandono no está contemplado todavía. */
export type Resultado = '' | 'A' | 'B' | 'E';

/** Lo que se anota de una mesa. `dados` a `null` = sin introducir. */
export interface DatosMesa {
  resultado: Resultado;
  dados: { a: number | null; b: number | null };
  secundario: { a: boolean; b: boolean };
}

export const SIN_RESULTADO: Readonly<DatosMesa> = { resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false } };
/** Máximo de dados que acepta el servidor. */
export const MAX_DADOS = 99;

export interface MesaRonda extends DatosMesa {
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
