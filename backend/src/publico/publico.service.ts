import { BYE, bandoOf, type Bando } from '@gestor-torneos/engine';
import type { RepositorioTorneo } from '../jugadores/jugadores.repositorio';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import type { crearServicioClasificacion } from '../clasificacion/clasificacion.service';
import { numeroODefecto } from '../rondas/rondas.service';

/** Lo único que ve cualquiera con la URL (sin login). Cualquier campo nuevo aquí requiere confirmar que es público. */
export interface TorneoPublicoDto {
  torneo: { nombre: string; fecha: string; rondaActual: number; totalRondas: number };
  jugadores: Array<{ id: string; nombre: string; club: string; ejercito: string; bando: Bando | '' }>;
  rondas: Array<{ numero: number; mesas: MesaPublicaDto[] }>;
  clasificacion: FilaPublicaDto[];
}

export interface MesaPublicaDto {
  jugadorA: string;
  /** `null` = descanso. */
  jugadorB: string | null;
  resultado: '' | 'A' | 'B' | 'E';
  dadosA?: number;
  dadosB?: number;
}

export interface FilaPublicaDto {
  posicion: number;
  jugadorId: string;
  nombre: string;
  club: string;
  ejercito: string;
  bando: Bando | '';
  puntos: number;
  victorias: number;
  empates: number;
  derrotas: number;
  difDados: number;
  coef: number;
}

/** Vista pública de solo lectura del torneo activo: una selección explícita de campos, nunca el estado entero. */
export function crearServicioPublico(
  repo: RepositorioTorneo,
  preferencias: RepositorioPreferencias,
  clasificacion: ReturnType<typeof crearServicioClasificacion>,
) {
  return {
    async torneo(): Promise<TorneoPublicoDto> {
      const [torneo, prefs, filas] = await Promise.all([repo.cargar(), preferencias.cargar(), clasificacion.calcular()]);
      return {
        torneo: { nombre: prefs.nombre, fecha: prefs.fecha, rondaActual: torneo.rounds.length, totalRondas: prefs.rondasPrevistas },
        jugadores: torneo.players.map(p => ({ id: p.id, nombre: p.name, club: p.club, ejercito: p.nacion, bando: bandoOf(p.nacion) })),
        rondas: torneo.rounds.map((r, i) => ({
          numero: i + 1,
          mesas: r.matches.map((m): MesaPublicaDto => {
            if (m.b === BYE) return { jugadorA: m.a, jugadorB: null, resultado: '' };
            const a = numeroODefecto(m.da), b = numeroODefecto(m.db);
            return { jugadorA: m.a, jugadorB: m.b, resultado: m.res, ...(a !== null && { dadosA: a }), ...(b !== null && { dadosB: b }) };
          }),
        })),
        clasificacion: filas.map(f => ({
          posicion: f.posicion, jugadorId: f.jugador.id, nombre: f.jugador.nombre, club: f.jugador.club, ejercito: f.jugador.ejercito, bando: f.jugador.bando,
          puntos: f.puntos, victorias: f.victorias, empates: f.empates, derrotas: f.derrotas, difDados: f.dados.diferencia, coef: f.coef,
        })),
      };
    },
  };
}
