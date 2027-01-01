import type { RegistroHistorico } from '@gestor-torneos/engine';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';
import type { Preferencias } from '../preferencias/preferencias';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';

/** Persistencia del histórico de torneos. Hoy en memoria o PostgreSQL con la misma interfaz. */
export interface RepositorioHistorico {
  /** Todos, ordenados por fecha de guardado y, si empatan, por id. Devuelve copias. */
  listar(): Promise<RegistroHistorico[]>;
  obtener(id: string): Promise<RegistroHistorico | undefined>;
  /** Crea el registro o, si el id ya existe, lo reemplaza. */
  guardar(registro: RegistroHistorico): Promise<void>;
  /**
   * Importa un lote en una sola operación (todo o nada): los ids nuevos se crean y los existentes se reemplazan. Si un id se repite
   * en el lote gana el último y cuenta una vez.
   */
  importar(registros: RegistroHistorico[]): Promise<{ nuevos: number; actualizados: number }>;
  /** `true` si existía. */
  borrar(id: string): Promise<boolean>;
  /**
   * Cierra el torneo activo en una sola operación: guarda `registro` (si no es null), deja sin jugadores, rondas ni histId al
   * torneo activo (siguiente id 1) y aplica `preferencias`. Si el guardado del registro falla, no se toca nada.
   */
  cerrarTorneo(registro: RegistroHistorico | null, preferencias: Preferencias): Promise<void>;
}

const orden = (a: RegistroHistorico, b: RegistroHistorico): number => (a.savedAt < b.savedAt ? -1 : a.savedAt > b.savedAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * En memoria. Necesita los repositorios del torneo y de las preferencias para poder cerrar el torneo; a diferencia de
 * PostgreSQL, ahí el cierre no es atómico (no hace falta: no hay fallos a mitad de camino en memoria).
 */
export function crearRepositorioHistoricoMemoria(torneo: RepositorioTorneo, preferencias: RepositorioPreferencias): RepositorioHistorico {
  const registros = new Map<string, RegistroHistorico>();
  const guardar = (r: RegistroHistorico): void => { registros.set(r.id, structuredClone(r)); };
  return {
    listar: () => Promise.resolve([...registros.values()].sort(orden).map(r => structuredClone(r))),
    obtener: id => { const r = registros.get(id); return Promise.resolve(r && structuredClone(r)); },
    guardar: r => { guardar(r); return Promise.resolve(); },
    borrar: id => Promise.resolve(registros.delete(id)),
    importar(lote) {
      const distintos = new Map(lote.map(r => [r.id, r]));
      const actualizados = [...distintos.keys()].filter(id => registros.has(id)).length;
      distintos.forEach(guardar);
      return Promise.resolve({ nuevos: distintos.size - actualizados, actualizados });
    },
    async cerrarTorneo(registro, prefs) {
      if (registro) guardar(registro);
      await torneo.guardar({ players: [], nextId: 1, rounds: [] });
      await preferencias.guardar(prefs);
    },
  };
}
