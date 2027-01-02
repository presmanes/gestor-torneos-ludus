import type { PremiosEntrada, Ronda, TorneoJugadores } from '@gestor-torneos/engine';

/** Estado del torneo activo que necesita la API: jugadores (motor) y rondas generadas. */
export interface TorneoActivo extends TorneoJugadores {
  rounds: Ronda[];
  /** Registro del histórico al que corresponde este torneo (tras archivarlo); archivar de nuevo lo actualiza. */
  histId?: string;
  /** Premios activos, elecciones y votaciones (forma del motor). Ausente = valores por defecto. Se reinicia con el torneo. */
  premios?: PremiosEntrada;
  /** Orden sorteado de elección de premios (ids de jugador) y si el sorteo incluyó a los de baja. Ausente = sin sorteo. Se reinicia con el torneo. */
  sorteo?: SorteoPremios;
}

export interface SorteoPremios {
  orden: string[];
  incluirBajas: boolean;
}

/** Persistencia del torneo activo. Hoy en memoria; en U3 la sustituye PostgreSQL con la misma interfaz. */
export interface RepositorioTorneo {
  /** Devuelve una copia: modificarla no cambia el estado guardado hasta llamar a `guardar`. */
  cargar(): Promise<TorneoActivo>;
  /** Reemplaza el estado completo del torneo activo. */
  guardar(torneo: TorneoActivo): Promise<void>;
}

/** `inicial` permite sembrar estado (p. ej. rondas ya generadas) en los tests. */
export function crearRepositorioMemoria(inicial: Partial<TorneoActivo> = {}): RepositorioTorneo {
  let estado: TorneoActivo = { players: [], nextId: 1, rounds: [], ...structuredClone(inicial) };
  return {
    cargar: () => Promise.resolve(structuredClone(estado)),
    guardar: t => { estado = structuredClone(t); return Promise.resolve(); },
  };
}
