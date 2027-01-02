import { listStats } from '@gestor-torneos/engine';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';

export interface MetricaListaDto {
  clave: string;
  etiqueta: string;
  /** Jugadores que tienen este dato en su lista. */
  n: number;
  /** Pares `[valor, nº de jugadores]`, por valor creciente. */
  histograma: Array<[number, number]>;
  total: number;
  aliados: number;
  eje: number;
  media: number;
}

export interface EstadisticasDto {
  jugadores: number;
  bandos: { Aliados: number; Eje: number; 'Sin ejército': number };
  ejercitos: Array<{ nombre: string; n: number; bando: string }>;
  metricas: MetricaListaDto[];
}

export function crearServicioEstadisticas(repo: RepositorioTorneo) {
  return {
    /**
     * Informe de inicio: el cálculo es `listStats` del motor. Se cuentan también los jugadores de baja (`all = true`, como el
     * prototipo): el informe se imprime antes de empezar. La bandera del ejército no se publica (licencias).
     */
    async obtener(): Promise<EstadisticasDto> {
      const s = listStats(await repo.cargar(), true);
      return {
        jugadores: s.players,
        bandos: s.bando,
        ejercitos: s.armies.map(a => ({ nombre: a.nombre, n: a.n, bando: a.bando })),
        metricas: s.metrics.map(m => ({
          clave: m.key, etiqueta: m.label, n: m.n, histograma: m.hist, total: m.total, aliados: m.aliados, eje: m.eje, media: m.avg,
        })),
      };
    },
  };
}
