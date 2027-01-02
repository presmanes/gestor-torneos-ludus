import { drawRaffle, type Jugador } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo, TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { SorteoEntrada } from './sorteo.esquemas';

export interface SorteoDto {
  orden: Array<{ posicion: number; id: string; nombre: string; baja: boolean }>;
  /** Si el último sorteo incluyó a los jugadores de baja. */
  incluirBajas: boolean;
  /** La lista de participantes ha cambiado desde el sorteo: conviene repetirlo. */
  desactualizado: boolean;
}

const participantes = (players: Jugador[], incluirBajas: boolean): Jugador[] => players.filter(p => incluirBajas || !p.baja);

/** El orden aleatorio lo calcula `drawRaffle` del motor; aquí solo se orquesta, se guarda y se traduce. */
export function crearServicioSorteo(repo: RepositorioTorneo, rng: () => number) {
  const dtoDe = (t: TorneoActivo): SorteoDto => {
    const s = t.sorteo;
    if (!s) return { orden: [], incluirBajas: true, desactualizado: false };
    const porId = new Map(t.players.map(p => [p.id, p]));
    const vigentes = participantes(t.players, s.incluirBajas).map(p => p.id).sort();
    const guardados = [...s.orden].sort();
    return {
      orden: s.orden.flatMap(id => { const p = porId.get(id); return p ? [{ id, nombre: p.name, baja: p.baja }] : []; }).map((x, i) => ({ posicion: i + 1, ...x })),
      incluirBajas: s.incluirBajas,
      desactualizado: vigentes.length !== guardados.length || vigentes.some((id, i) => id !== guardados[i]),
    };
  };

  return {
    async obtener(): Promise<SorteoDto> {
      return dtoDe(await repo.cargar());
    },

    /** Reemplaza el sorteo anterior. Hacen falta al menos 2 participantes. */
    async sortear(entrada: SorteoEntrada): Promise<SorteoDto> {
      const torneo = await repo.cargar();
      const pool = participantes(torneo.players, entrada.incluirBajas);
      if (pool.length < 2) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'El sorteo necesita al menos 2 participantes.');
      torneo.sorteo = { orden: drawRaffle(pool.map(p => p.id), rng), incluirBajas: entrada.incluirBajas };
      await repo.guardar(torneo);
      return dtoDe(torneo);
    },
  };
}
