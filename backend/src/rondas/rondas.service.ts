import { BYE, generateRound, type Mesa, type Num, type Resultado, type Ronda } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo, TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import { motorDe } from '../torneo/motor';
import type { MesaEntrada, SorteoEntrada } from './rondas.esquemas';

export interface MesaDto {
  mesa: number;
  a: { id: string; nombre: string };
  /** `null` = descanso (BYE). */
  b: { id: string; nombre: string } | null;
  forzada: boolean;
  /** `''` = sin resultado. */
  resultado: Resultado;
  /** `null` = sin introducir. */
  dados: { a: number | null; b: number | null };
  secundario: { a: boolean; b: boolean };
  /** Estadísticas opcionales por jugador; `null` = sin introducir. */
  estadisticas: {
    oficiales: { a: number | null; b: number | null };
    blindados: { a: number | null; b: number | null };
    fubar: { a: number | null; b: number | null };
  };
}
export interface RondaDto { numero: number; mesas: MesaDto[] }
export interface ResultadoSorteo { ronda: RondaDto; avisos: string[] }

/** Una mesa con rival sin resultado (el descanso no necesita resultado). */
const sinResultado = (r: Ronda): boolean => r.matches.some(m => m.b !== BYE && !m.res);
const conResultado = (r: Ronda): boolean => r.matches.some(m => m.b !== BYE && !!m.res);

/** Valor tecleado del motor (`''`, número o texto numérico) → número o `null`. */
export const numeroODefecto = (v: Num): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const mesaADto = (t: TorneoActivo, m: Mesa, i: number): MesaDto => {
  const nombre = (id: string): string => t.players.find(p => p.id === id)?.name ?? '';
  return {
    mesa: i + 1,
    a: { id: m.a, nombre: nombre(m.a) },
    b: m.b === BYE ? null : { id: m.b, nombre: nombre(m.b) },
    forzada: !!m.forced,
    resultado: m.res,
    dados: { a: numeroODefecto(m.da), b: numeroODefecto(m.db) },
    secundario: { a: !!m.sa, b: !!m.sb },
    estadisticas: {
      oficiales: { a: numeroODefecto(m.oa), b: numeroODefecto(m.ob) },
      blindados: { a: numeroODefecto(m.ba), b: numeroODefecto(m.bb) },
      fubar: { a: numeroODefecto(m.fa), b: numeroODefecto(m.fb) },
    },
  };
};

const aDto = (t: TorneoActivo, r: Ronda, numero: number): RondaDto => ({ numero, mesas: r.matches.map((m, i) => mesaADto(t, m, i)) });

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

    /** Guarda el resultado de una mesa (reemplazo completo). Cualquier ronda es editable; un descanso no tiene resultado. */
    async guardarMesa(numero: number, mesa: number, entrada: MesaEntrada): Promise<MesaDto> {
      const torneo = await repo.cargar();
      const ronda = torneo.rounds[numero - 1];
      if (!ronda) throw new ErrorApi(404, 'NO_ENCONTRADO', 'La ronda no existe.');
      const m = ronda.matches[mesa - 1];
      if (!m) throw new ErrorApi(404, 'NO_ENCONTRADO', 'La mesa no existe.');
      if (m.b === BYE) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'Un descanso no tiene resultado.');
      m.res = entrada.resultado;
      m.da = entrada.dados.a ?? '';
      m.db = entrada.dados.b ?? '';
      m.sa = entrada.secundario.a;
      m.sb = entrada.secundario.b;
      if (entrada.estadisticas) {
        const { oficiales, blindados, fubar } = entrada.estadisticas;
        m.oa = oficiales.a ?? ''; m.ob = oficiales.b ?? '';
        m.ba = blindados.a ?? ''; m.bb = blindados.b ?? '';
        m.fa = fubar.a ?? ''; m.fb = fubar.b ?? '';
      }
      await repo.guardar(torneo);
      return mesaADto(torneo, m, mesa - 1);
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
