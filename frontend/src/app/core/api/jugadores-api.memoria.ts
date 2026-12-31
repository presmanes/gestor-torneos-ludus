import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { EJERCITOS, bandoDe } from '../models/ejercitos';
import { AltaJugador, JugadorOrg, MAX_JUGADORES, ResultadoAlta } from '../models/jugador-org';
import { TORNEO_EJEMPLO } from './datos-ejemplo';
import { JugadoresApi } from './jugadores-api';

/** Mayúsculas, tildes y espacios no cuentan: «ya existe» = mismo nombre normalizado (decidido, AF §10). */
const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Implementación provisional en memoria: los datos se pierden al recargar. Las reglas (nombre, duplicado, tope de 16) se
 * reimplementan aquí solo hasta que exista la API; la fuente de verdad será el motor del servidor.
 */
@Injectable()
export class JugadoresApiMemoria extends JugadoresApi {
  #jugadores: JugadorOrg[] = TORNEO_EJEMPLO.jugadores.map(j => ({
    id: j.id, nombre: j.nombre, club: j.club, ejercito: j.ejercito, bando: j.bando, baja: false,
  }));

  override listar(): Observable<JugadorOrg[]> {
    return of(this.#jugadores.map(j => ({ ...j })));
  }

  override alta(datos: AltaJugador): Observable<ResultadoAlta> {
    const nombre = datos.nombre.trim();
    if (!nombre) return of({ ok: false, error: 'El nombre es obligatorio.' });
    if (datos.ejercito && !EJERCITOS.some(e => e.nombre === datos.ejercito)) return of({ ok: false, error: 'Ejército no reconocido.' });
    const k = normalizar(nombre);
    if (this.#jugadores.some(j => normalizar(j.nombre) === k)) return of({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    if (this.#jugadores.length >= MAX_JUGADORES) return of({ ok: false, error: `Se ha alcanzado el máximo de ${MAX_JUGADORES} jugadores.` });
    const siguiente = Math.max(0, ...this.#jugadores.map(j => Number(/^j(\d+)$/.exec(j.id)?.[1] ?? 0))) + 1;
    const jugador: JugadorOrg = { id: `j${siguiente}`, nombre, club: datos.club.trim(), ejercito: datos.ejercito, bando: bandoDe(datos.ejercito), baja: false };
    this.#jugadores.push(jugador);
    return of({ ok: true, jugador: { ...jugador } });
  }

  override marcarBaja(id: string, baja: boolean): Observable<void> {
    const j = this.#jugadores.find(x => x.id === id);
    if (j) j.baja = baja;
    return of(undefined);
  }
}
