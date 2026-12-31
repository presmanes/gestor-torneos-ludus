import { addPlayer, bandoOf, editPlayer, importPlayers, parseCSV, type Bando, type Jugador } from '@gestor-torneos/engine';
import { ErrorApi } from '../errores';
import type { AltaJugadorEntrada } from './jugadores.esquemas';
import type { RepositorioTorneo } from './jugadores.repositorio';

/** Forma que consume el cliente (misma que `JugadorOrg` del frontend). */
export interface JugadorDto {
  id: string;
  nombre: string;
  club: string;
  ejercito: string;
  bando: Bando | '';
  baja: boolean;
}

export interface FilaRechazadaDto { fila: number; nombre: string; motivo: string }
export interface ResumenImportacion { anadidos: number; omitidas: number; rechazadas: FilaRechazadaDto[]; sinReconocer: string[] }

const aDto = (p: Jugador): JugadorDto => ({ id: p.id, nombre: p.name, club: p.club, ejercito: p.nacion, bando: bandoOf(p.nacion), baja: p.baja });
const noExiste = (): ErrorApi => new ErrorApi(404, 'NO_ENCONTRADO', 'El jugador no existe.');

export function crearServicioJugadores(repo: RepositorioTorneo) {
  return {
    async listar(): Promise<JugadorDto[]> {
      return (await repo.cargar()).players.map(aDto);
    },

    async alta(datos: AltaJugadorEntrada): Promise<JugadorDto> {
      const torneo = await repo.cargar();
      const r = addPlayer(torneo, { name: datos.nombre, club: datos.club, nacion: datos.ejercito });
      if (!r.ok) throw new ErrorApi(409, 'REGLA_NEGOCIO', r.error);
      await repo.guardar(torneo);
      return aDto(r.player);
    },

    async editar(id: string, datos: AltaJugadorEntrada): Promise<JugadorDto> {
      const torneo = await repo.cargar();
      if (!torneo.players.some(p => p.id === id)) throw noExiste();
      const r = editPlayer(torneo, id, { name: datos.nombre, club: datos.club, nacion: datos.ejercito });
      if (!r.ok) throw new ErrorApi(409, 'REGLA_NEGOCIO', r.error);
      await repo.guardar(torneo);
      return aDto(r.player);
    },

    /** Con rondas generadas no se puede borrar a nadie (rompería las mesas): hay que marcarlo como baja. */
    async borrar(id: string): Promise<void> {
      const torneo = await repo.cargar();
      const i = torneo.players.findIndex(p => p.id === id);
      if (i < 0) throw noExiste();
      if (torneo.rounds.length > 0) throw new ErrorApi(409, 'REGLA_NEGOCIO', 'No se puede borrar: hay rondas generadas. Márcalo como baja.');
      torneo.players.splice(i, 1);
      await repo.guardar(torneo);
    },

    async marcarBaja(id: string, baja: boolean): Promise<void> {
      const torneo = await repo.cargar();
      const p = torneo.players.find(x => x.id === id);
      if (!p) throw noExiste();
      p.baja = baja;
      await repo.guardar(torneo);
    },

    /** Importación parcial: lo válido se añade y lo rechazado se informa. Solo es error un CSV inutilizable. */
    async importarCsv(texto: string): Promise<ResumenImportacion> {
      const filas = parseCSV(texto);
      if (filas.length === 0) throw new ErrorApi(400, 'VALIDACION', 'El fichero no contiene filas.');
      const torneo = await repo.cargar();
      const r = importPlayers(filas, torneo);
      if (r.error) throw new ErrorApi(400, 'VALIDACION', r.error);
      await repo.guardar(torneo);
      return { anadidos: r.added, omitidas: r.skipped, rechazadas: r.rejected ?? [], sinReconocer: r.unmatched };
    },
  };
}

export type ServicioJugadores = ReturnType<typeof crearServicioJugadores>;
