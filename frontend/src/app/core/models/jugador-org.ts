import { Bando } from './torneo-publico';

/** Máximo de jugadores por torneo, contando las bajas (decidido, AF §10). */
export const MAX_JUGADORES = 16;

/** Jugador tal como lo gestiona el organizador (zona con sesión). No se expone en la vista pública. */
export interface JugadorOrg {
  id: string;
  nombre: string;
  club: string;
  /** Nombre canónico del ejército, o `''` si aún no tiene. */
  ejercito: string;
  bando: Bando | '';
  baja: boolean;
}

export interface AltaJugador {
  nombre: string;
  club: string;
  ejercito: string;
}

/** Los errores de negocio (nombre repetido, tope…) son un valor, no una excepción. */
export type ResultadoAlta = { ok: true; jugador: JugadorOrg } | { ok: false; error: string };

export interface FilaRechazada {
  /** Posición de la fila de datos en el CSV, desde 1 (sin la cabecera; cuenta también las filas sin nombre). */
  fila: number;
  nombre: string;
  motivo: string;
}

/** Importación parcial: se añaden las filas válidas y las demás se informan, sin tocar a los jugadores existentes. */
export type ResultadoImportacion =
  | { ok: true; anadidos: number; omitidas: number; rechazadas: FilaRechazada[]; sinReconocer: string[] }
  | { ok: false; error: string };

export type ResultadoBorrado = { ok: true } | { ok: false; error: string };
