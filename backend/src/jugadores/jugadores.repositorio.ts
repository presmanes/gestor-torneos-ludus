import type { TorneoJugadores } from '@gestor-torneos/engine';

/** Persistencia del torneo activo. Hoy en memoria; en U3 la sustituye PostgreSQL con la misma interfaz. */
export interface RepositorioTorneo {
  /** Devuelve una copia: modificarla no cambia el estado guardado hasta llamar a `guardar`. */
  cargar(): TorneoJugadores;
  guardar(torneo: TorneoJugadores): void;
}

export function crearRepositorioMemoria(): RepositorioTorneo {
  let estado: TorneoJugadores = { players: [], nextId: 1 };
  return {
    cargar: () => structuredClone(estado),
    guardar: t => { estado = structuredClone(t); },
  };
}
