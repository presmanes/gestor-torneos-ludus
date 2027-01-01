/** Rondas del torneo (zona de organizador). Misma forma que la API `/api/v1/torneo/rondas`. */
export interface JugadorMesa { id: string; nombre: string }

/** `''` = sin resultado. «A» y «B» son el jugador 1 y el jugador 2 de la mesa. El abandono no está contemplado todavía. */
export type Resultado = '' | 'A' | 'B' | 'E';

/** Cifra por jugador de la mesa (`a` = jugador 1, `b` = jugador 2); `null` = sin introducir. */
export type Pareja = { a: number | null; b: number | null };

/** Estadísticas opcionales de la mesa: oficiales enemigos muertos, blindados destruidos y malas tiradas (FUBAR). */
export interface EstadisticasMesa { oficiales: Pareja; blindados: Pareja; fubar: Pareja }

/** Lo que se anota de una mesa. `dados` a `null` = sin introducir. */
export interface DatosMesa {
  resultado: Resultado;
  dados: Pareja;
  secundario: { a: boolean; b: boolean };
  estadisticas: EstadisticasMesa;
}

export const SIN_ESTADISTICAS: Readonly<EstadisticasMesa> = { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } };
export const SIN_RESULTADO: Readonly<DatosMesa> = { resultado: '', dados: { a: null, b: null }, secundario: { a: false, b: false }, estadisticas: SIN_ESTADISTICAS };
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
