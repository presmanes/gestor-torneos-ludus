import { computeStandings, type Bando } from '@gestor-torneos/engine';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import { motorDe } from '../torneo/motor';

export interface FilaClasificacionDto {
  posicion: number;
  jugador: { id: string; nombre: string; club: string; ejercito: string; bando: Bando | '' };
  baja: boolean;
  puntos: number;
  victorias: number;
  empates: number;
  derrotas: number;
  descansos: number;
  dados: { favor: number; contra: number; diferencia: number };
  secundario: number;
  /** Sin redondear; la pantalla lo muestra con 2 decimales. */
  coef: number;
}

/**
 * Clasificación del torneo activo. Las reglas (puntos, dados, coef, orden) viven en `computeStandings` del motor;
 * el orden actual es el del prototipo (puntos, diferencia de dados, coef, nombre) y es provisional hasta cerrar el desempate del Excel.
 */
export function crearServicioClasificacion(repo: RepositorioTorneo, preferencias: RepositorioPreferencias) {
  return {
    async calcular(): Promise<FilaClasificacionDto[]> {
      const torneo = await repo.cargar();
      const motor = motorDe(torneo, await preferencias.cargar(), torneo.rounds);
      return computeStandings(motor).map(x => ({
        posicion: x.rank,
        jugador: { id: x.id, nombre: x.name, club: x.club, ejercito: x.nacion, bando: x.bando },
        baja: x.baja,
        puntos: x.pts,
        victorias: x.w,
        empates: x.d,
        derrotas: x.l,
        descansos: x.byes,
        dados: { favor: x.favor, contra: x.contra, diferencia: x.diff },
        secundario: x.sec,
        coef: x.coef,
      }));
    },
  };
}
