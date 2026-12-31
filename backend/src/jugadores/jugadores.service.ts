import { addPlayer, bandoOf, type Bando, type Jugador } from '@gestor-torneos/engine';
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

const aDto = (p: Jugador): JugadorDto => ({ id: p.id, nombre: p.name, club: p.club, ejercito: p.nacion, bando: bandoOf(p.nacion), baja: p.baja });

export function crearServicioJugadores(repo: RepositorioTorneo) {
  return {
    listar: (): JugadorDto[] => repo.cargar().players.map(aDto),

    alta(datos: AltaJugadorEntrada): JugadorDto {
      const torneo = repo.cargar();
      const r = addPlayer(torneo, { name: datos.nombre, club: datos.club, nacion: datos.ejercito });
      if (!r.ok) throw new ErrorApi(409, 'REGLA_NEGOCIO', r.error);
      repo.guardar(torneo);
      return aDto(r.player);
    },
  };
}

export type ServicioJugadores = ReturnType<typeof crearServicioJugadores>;
