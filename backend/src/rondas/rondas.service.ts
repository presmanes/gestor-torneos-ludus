import { BYE, generateRound, type Ronda, type TorneoMotor } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo, TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { Preferencias } from '../preferencias/preferencias';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import type { SorteoEntrada } from './rondas.esquemas';

export interface MesaDto {
  mesa: number;
  a: { id: string; nombre: string };
  /** `null` = descanso (BYE). */
  b: { id: string; nombre: string } | null;
  forzada: boolean;
}
export interface RondaDto { numero: number; mesas: MesaDto[] }
export interface ResultadoSorteo { ronda: RondaDto; avisos: string[] }

/** Una mesa con rival sin resultado (el descanso no necesita resultado). */
const sinResultado = (r: Ronda): boolean => r.matches.some(m => m.b !== BYE && !m.res);
const conResultado = (r: Ronda): boolean => r.matches.some(m => m.b !== BYE && !!m.res);

/** Motor de emparejamiento con los ajustes de las preferencias (las reglas viven en el motor). */
const motorDe = (t: TorneoActivo, p: Preferencias, rounds: Ronda[]): TorneoMotor => ({
  players: t.players,
  rounds,
  settings: {
    ptsWin: p.puntos.victoria, ptsDraw: p.puntos.empate, ptsLoss: p.puntos.derrota, ptsSec: p.puntos.secundario, byePts: p.puntos.descanso,
    avoidClubLater: p.evitarMismoClubEnSiguientes,
  },
  clubExceptions: p.clubesExentos,
});

const aDto = (t: TorneoActivo, r: Ronda, numero: number): RondaDto => {
  const nombre = (id: string): string => t.players.find(p => p.id === id)?.name ?? '';
  return {
    numero,
    mesas: r.matches.map((m, i): MesaDto => ({
      mesa: i + 1,
      a: { id: m.a, nombre: nombre(m.a) },
      b: m.b === BYE ? null : { id: m.b, nombre: nombre(m.b) },
      forzada: !!m.forced,
    })),
  };
};

const sinRondas = (): ErrorApi => new ErrorApi(404, 'NO_ENCONTRADO', 'No hay rondas generadas.');

export function crearServicioRondas(repo: RepositorioTorneo, preferencias: RepositorioPreferencias, rng: () => number) {
  /** Genera una ronda con el motor sobre `rondasPrevias`. Si no cubre a todos los jugadores activos, no es válida. */
  async function generar(torneo: TorneoActivo, rondasPrevias: Ronda[], fijados: SorteoEntrada['fijados']): Promise<{ ronda: Ronda; avisos: string[] }> {
    const locks = fijados.map(([a, b]): [string, string] => [a, b ?? BYE]);
    const r = generateRound(motorDe(torneo, await preferencias.cargar(), rondasPrevias), locks, rng);
    const cubiertos = new Set(r.matches.flatMap(m => (m.b === BYE ? [m.a] : [m.a, m.b])));
    if (r.matches.length === 0 || cubiertos.size !== torneo.players.filter(p => !p.baja).length) {
      throw new ErrorApi(409, 'REGLA_NEGOCIO', r.warnings[0] ?? 'No se pudo sortear la ronda.');
    }
    return { ronda: { matches: r.matches, locks }, avisos: r.warnings };
  }

  return {
    async listar(): Promise<RondaDto[]> {
      const t = await repo.cargar();
      return t.rounds.map((r, i) => aDto(t, r, i + 1));
    },

    async sortear(entrada: SorteoEntrada): Promise<ResultadoSorteo> {
      const torneo = await repo.cargar();
      const ultima = torneo.rounds.at(-1);
      if (ultima && sinResultado(ultima) && !entrada.confirmarSinResultados) {
        throw new ErrorApi(409, 'RONDA_ANTERIOR_SIN_RESULTADOS', `La ronda ${torneo.rounds.length} tiene mesas sin resultado.`);
      }
      const { ronda, avisos } = await generar(torneo, torneo.rounds, entrada.fijados);
      torneo.rounds.push(ronda);
      await repo.guardar(torneo);
      return { ronda: aDto(torneo, ronda, torneo.rounds.length), avisos };
    },

    /** Vuelve a sortear la última ronda, conservando los emparejamientos fijados que tenía. */
    async resortearUltima(): Promise<ResultadoSorteo> {
      const torneo = await repo.cargar();
      const ultima = torneo.rounds.at(-1);
      if (!ultima) throw sinRondas();
      if (conResultado(ultima)) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'La ronda ya tiene resultados: no se puede volver a sortear.');
      const previas = torneo.rounds.slice(0, -1);
      const { ronda, avisos } = await generar(torneo, previas, (ultima.locks ?? []).map(([a, b]) => [a, b === BYE ? null : b]));
      torneo.rounds = [...previas, ronda];
      await repo.guardar(torneo);
      return { ronda: aDto(torneo, ronda, torneo.rounds.length), avisos };
    },

    async borrarUltima(): Promise<void> {
      const torneo = await repo.cargar();
      const ultima = torneo.rounds.at(-1);
      if (!ultima) throw sinRondas();
      if (conResultado(ultima)) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'La ronda ya tiene resultados: no se puede borrar.');
      torneo.rounds.pop();
      await repo.guardar(torneo);
    },
  };
}
