import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { EJERCITOS, bandoDe } from '../models/ejercitos';
import { AltaJugador, FilaRechazada, JugadorOrg, MAX_JUGADORES, ResultadoAlta, ResultadoBorrado, ResultadoImportacion } from '../models/jugador-org';
import { parseCsv } from '../util/csv';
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
  /** Provisional: en la API real lo dirá el servidor. Público para poder probar ambos casos. */
  rondasGeneradas = TORNEO_EJEMPLO.rondas.length > 0;

  #jugadores: JugadorOrg[] = TORNEO_EJEMPLO.jugadores.map(j => ({
    id: j.id, nombre: j.nombre, club: j.club, ejercito: j.ejercito, bando: j.bando, baja: false,
  }));

  override listar(): Observable<JugadorOrg[]> {
    return of(this.#jugadores.map(j => ({ ...j })));
  }

  override alta(datos: AltaJugador): Observable<ResultadoAlta> {
    if (datos.ejercito && !EJERCITOS.some(e => e.nombre === datos.ejercito)) return of({ ok: false, error: 'Ejército no reconocido.' });
    return of(this.#insertar(datos));
  }

  override editar(id: string, datos: AltaJugador): Observable<ResultadoAlta> {
    const j = this.#jugadores.find(x => x.id === id);
    if (!j) return of({ ok: false, error: 'El jugador no existe.' });
    const nombre = datos.nombre.trim();
    if (!nombre) return of({ ok: false, error: 'El nombre es obligatorio.' });
    if (datos.ejercito && !EJERCITOS.some(e => e.nombre === datos.ejercito)) return of({ ok: false, error: 'Ejército no reconocido.' });
    const k = normalizar(nombre);
    if (this.#jugadores.some(x => x.id !== id && normalizar(x.nombre) === k)) return of({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    Object.assign(j, { nombre, club: datos.club.trim(), ejercito: datos.ejercito, bando: bandoDe(datos.ejercito) });
    return of({ ok: true, jugador: { ...j } });
  }

  /**
   * Importación provisional: reconoce las columnas Nombre, Club y Ejército/Nacionalidad por su cabecera. Los datos de las
   * listas (dados, pelotones…) y los alias de ejército los trata el motor del servidor.
   */
  override importarCsv(texto: string): Observable<ResultadoImportacion> {
    const filas = parseCsv(texto);
    if (!filas.length) return of({ ok: false, error: 'El fichero no contiene filas.' });
    const claves = Object.keys(filas[0] as Record<string, string>);
    const col = (re: RegExp): string | undefined => claves.find(k => re.test(normalizar(k)));
    const cNombre = col(/nombre/), cClub = col(/club/), cEjercito = col(/naci|ejercito/);
    if (!cNombre) return of({ ok: false, error: 'No encuentro la columna del nombre.' });

    const res = { ok: true as const, anadidos: 0, omitidas: 0, rechazadas: [] as FilaRechazada[], sinReconocer: [] as string[] };
    filas.forEach((f, i) => {
      const nombre = (f[cNombre] ?? '').trim();
      if (!nombre) { res.omitidas++; return; }
      const texto = cEjercito ? (f[cEjercito] ?? '').trim() : '';
      const reconocido = EJERCITOS.find(e => normalizar(e.nombre) === normalizar(texto))?.nombre ?? '';
      const r = this.#insertar({ nombre, club: cClub ? (f[cClub] ?? '') : '', ejercito: reconocido });
      if (!r.ok) { res.rechazadas.push({ fila: i + 1, nombre, motivo: r.error }); return; }
      res.anadidos++;
      if (texto && !reconocido) res.sinReconocer.push(texto);
    });
    return of(res);
  }

  #insertar(datos: AltaJugador): ResultadoAlta {
    const nombre = datos.nombre.trim();
    if (!nombre) return { ok: false, error: 'El nombre es obligatorio.' };
    const k = normalizar(nombre);
    if (this.#jugadores.some(j => normalizar(j.nombre) === k)) return { ok: false, error: 'Ya existe un jugador con ese nombre.' };
    if (this.#jugadores.length >= MAX_JUGADORES) return { ok: false, error: `Se ha alcanzado el máximo de ${MAX_JUGADORES} jugadores.` };
    const siguiente = Math.max(0, ...this.#jugadores.map(j => Number(/^j(\d+)$/.exec(j.id)?.[1] ?? 0))) + 1;
    const jugador: JugadorOrg = { id: `j${siguiente}`, nombre, club: datos.club.trim(), ejercito: datos.ejercito, bando: bandoDe(datos.ejercito), baja: false };
    this.#jugadores.push(jugador);
    return { ok: true, jugador: { ...jugador } };
  }

  override hayRondas(): Observable<boolean> {
    return of(this.rondasGeneradas);
  }

  override borrar(id: string): Observable<ResultadoBorrado> {
    const i = this.#jugadores.findIndex(x => x.id === id);
    if (i < 0) return of({ ok: false, error: 'El jugador no existe.' });
    if (this.rondasGeneradas) return of({ ok: false, error: 'No se puede borrar: hay rondas generadas. Márcalo como baja.' });
    this.#jugadores.splice(i, 1);
    return of({ ok: true });
  }

  override marcarBaja(id: string, baja: boolean): Observable<void> {
    const j = this.#jugadores.find(x => x.id === id);
    if (j) j.baja = baja;
    return of(undefined);
  }
}
