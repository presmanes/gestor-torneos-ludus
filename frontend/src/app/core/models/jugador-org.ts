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
