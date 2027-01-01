import { archiveTournament, histStats, histYears, type RegistroHistorico } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { RepositorioTorneo, TorneoActivo } from '../jugadores/jugadores.repositorio';
import type { Preferencias } from '../preferencias/preferencias';
import type { RepositorioPreferencias } from '../preferencias/preferencias.repositorio';
import { motorDe, premiosDe } from '../torneo/motor';
import type { EditarRegistroEntrada, NuevoTorneoEntrada } from './historico.esquemas';
import type { RepositorioHistorico } from './historico.repositorio';

export interface ResumenRegistroDto {
  id: string;
  nombre: string;
  fecha: string;
  anio: string;
  organizador: string;
  guardadoEn: string;
  jugadores: number;
  /** Primero de la clasificación; `null` si el torneo tenía menos de 2 jugadores. */
  campeon: string | null;
}

export interface EstadisticasHistoricoDto {
  /** Todos los años con registros (no solo el filtrado), del más reciente al más antiguo. */
  anios: string[];
  torneos: number;
  participaciones: number;
  jugadores: number;
  partidas: number;
  bando: { aliados: number; eje: number; empates: number; espejo: number };
  ejercitos: Array<{ nombre: string; bando: string; participaciones: number; victorias: number; empates: number; derrotas: number; porcentaje: number }>;
  palmares: Array<{
    nombre: string; torneos: number; victorias: number; empates: number; derrotas: number; puntos: number;
    titulos: number; podios: number; mejorPuesto: number | null; ejercito: string; porcentaje: number;
  }>;
  ultimo: ResumenRegistroDto | null;
}

const NADA_QUE_ARCHIVAR = 'No hay rondas que archivar.';
const SIN_ARCHIVAR = 'Hay un torneo sin archivar: guárdalo en el histórico o confirma que se descarta.';

export const resumenDe = (r: RegistroHistorico): ResumenRegistroDto => ({
  id: r.id, nombre: r.name, fecha: r.date, anio: r.year, organizador: r.organizer, guardadoEn: r.savedAt,
  jugadores: r.players.length, campeon: r.standings.length >= 2 ? r.standings[0]!.name : null,
});

/** Fecha por la que se ordena: la del torneo o, si no tiene, la de guardado (como el prototipo). */
const clave = (r: RegistroHistorico): string => r.date || r.savedAt;

/** Las reglas (clasificación, archivado, estadísticas) viven en el motor; aquí solo se orquesta. */
export function crearServicioHistorico(
  repo: RepositorioTorneo,
  preferencias: RepositorioPreferencias,
  historico: RepositorioHistorico,
  ahora: () => Date,
) {
  const registroDe = (torneo: TorneoActivo, prefs: Preferencias): RegistroHistorico =>
    archiveTournament({
      ...motorDe(torneo, prefs, torneo.rounds),
      awards: premiosDe(torneo),
      ...(torneo.histId && { histId: torneo.histId }),
      name: prefs.nombre, date: prefs.fecha, report: { organizer: prefs.hoja.organizador },
    }, undefined, ahora());

  const existente = async (id: string): Promise<RegistroHistorico> => {
    const r = await historico.obtener(id);
    if (!r) throw new ErrorApi(404, 'NO_ENCONTRADO', 'Registro del histórico no encontrado.');
    return r;
  };

  return {
    /** Crea el registro del torneo activo o, si ya se archivó, lo actualiza. */
    async archivar(): Promise<{ creado: boolean; resumen: ResumenRegistroDto }> {
      const torneo = await repo.cargar();
      if (!torneo.rounds.length) throw new ErrorApi(409, 'REGLA_NEGOCIO', NADA_QUE_ARCHIVAR);
      const registro = registroDe(torneo, await preferencias.cargar());
      const creado = !(await historico.obtener(registro.id));
      await historico.guardar(registro);
      if (torneo.histId !== registro.id) await repo.guardar({ ...torneo, histId: registro.id });
      return { creado, resumen: resumenDe(registro) };
    },

    /** Vacía el torneo activo. Conserva la configuración del club (puntos, clubes exentos, organizador, lema y condiciones). */
    async nuevoTorneo(entrada: NuevoTorneoEntrada): Promise<void> {
      const torneo = await repo.cargar();
      const prefs = await preferencias.cargar();
      let registro: RegistroHistorico | null = null;
      if (entrada.archivar) {
        if (!torneo.rounds.length) throw new ErrorApi(409, 'REGLA_NEGOCIO', NADA_QUE_ARCHIVAR);
        registro = registroDe(torneo, prefs);
      } else if ((torneo.players.length || torneo.rounds.length) && !entrada.confirmarDescarte) {
        throw new ErrorApi(409, 'REGLA_NEGOCIO', SIN_ARCHIVAR);
      }
      await historico.cerrarTorneo(registro, { ...prefs, nombre: '', fecha: '', hoja: { ...prefs.hoja, fechaLugar: '' } });
    },

    async listar(anio?: string): Promise<ResumenRegistroDto[]> {
      return (await historico.listar())
        .filter(r => !anio || r.year === anio)
        .sort((a, b) => (clave(a) < clave(b) ? 1 : clave(a) > clave(b) ? -1 : b.savedAt < a.savedAt ? -1 : 1))
        .map(resumenDe);
    },

    obtener: existente,

    async editar(id: string, entrada: EditarRegistroEntrada): Promise<ResumenRegistroDto> {
      const r = await existente(id);
      const editado: RegistroHistorico = { ...r, name: entrada.nombre, date: entrada.fecha, year: (entrada.fecha || r.savedAt).slice(0, 4) };
      await historico.guardar(editado);
      return resumenDe(editado);
    },

    async borrar(id: string): Promise<void> {
      if (!(await historico.borrar(id))) throw new ErrorApi(404, 'NO_ENCONTRADO', 'Registro del histórico no encontrado.');
    },

    /** Mismo formato que el prototipo: `{app, version, exportado, torneos}`. */
    async exportar() {
      return { app: 'gestor-torneos', version: 1, exportado: ahora().toISOString(), torneos: await historico.listar() };
    },

    /** Todo o nada: el archivo ya viene validado y el repositorio lo guarda en una sola operación. */
    async importar(registros: RegistroHistorico[]): Promise<{ leidos: number; nuevos: number; actualizados: number }> {
      return { leidos: registros.length, ...(await historico.importar(registros)) };
    },

    async estadisticas(anio?: string): Promise<EstadisticasHistoricoDto> {
      const todos = await historico.listar();
      const s = histStats(anio ? todos.filter(r => r.year === anio) : todos);
      return {
        anios: histYears(todos),
        torneos: s.torneos, participaciones: s.participaciones, jugadores: s.jugadores, partidas: s.partidas,
        bando: { aliados: s.bando.Aliados, eje: s.bando.Eje, empates: s.bando.empates, espejo: s.bando.espejo },
        ejercitos: s.armies.map(a => ({ nombre: a.nombre, bando: a.bando, participaciones: a.n, victorias: a.w, empates: a.d, derrotas: a.l, porcentaje: a.pct })),
        palmares: s.players.map(p => ({
          nombre: p.name, torneos: p.torneos, victorias: p.w, empates: p.d, derrotas: p.l, puntos: p.pts,
          titulos: p.titulos, podios: p.podios, mejorPuesto: p.mejor, ejercito: p.ejercito, porcentaje: p.pct,
        })),
        ultimo: s.last ? resumenDe(s.last) : null,
      };
    },
  };
}
