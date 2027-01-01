import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { AltaJugador, FilaRechazada, JugadorOrg, ResultadoAlta, ResultadoBorrado, ResultadoImportacion } from '../models/jugador-org';
import { JugadoresApi } from './jugadores-api';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';

const BASE = '/api/v1';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
/** Estados con los que el servidor informa de un error de negocio o de datos (`{error:{codigo, mensaje}}`). */
const ESTADOS_DE_NEGOCIO: readonly number[] = [400, 404, 409];

interface ResumenImportacion {
  anadidos: number;
  omitidas: number;
  rechazadas: FilaRechazada[];
  sinReconocer: string[];
}

/** Mensaje del servidor si es un error de negocio con el cuerpo esperado; si no (red, 5xx, proxy…), uno genérico. */
function mensajeDe(e: unknown): string {
  if (e instanceof HttpErrorResponse && ESTADOS_DE_NEGOCIO.includes(e.status)) {
    const mensaje: unknown = e.error?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje) return mensaje;
  }
  return SIN_SERVIDOR;
}

const fallo = (e: unknown) => of({ ok: false as const, error: mensajeDe(e) });

/**
 * Implementación contra la API REST del backend. Los errores de negocio llegan como valor (`ok: false`), igual que en la
 * versión en memoria; `listar`, `marcarBaja` y `hayRondas` no tienen tipo de resultado y propagan el error del Observable.
 */
@Injectable()
export class JugadoresApiHttp extends JugadoresApi {
  readonly #http = inject(HttpClient);

  override listar(): Observable<JugadorOrg[]> {
    return this.#http.get<JugadorOrg[]>(`${BASE}/jugadores`);
  }

  override alta(datos: AltaJugador): Observable<ResultadoAlta> {
    return this.#http.post<JugadorOrg>(`${BASE}/jugadores`, datos, OPCIONES_SIN_AVISO).pipe(
      map((jugador): ResultadoAlta => ({ ok: true, jugador })),
      catchError(fallo),
    );
  }

  override editar(id: string, datos: AltaJugador): Observable<ResultadoAlta> {
    return this.#http.put<JugadorOrg>(`${BASE}/jugadores/${encodeURIComponent(id)}`, datos, OPCIONES_SIN_AVISO).pipe(
      map((jugador): ResultadoAlta => ({ ok: true, jugador })),
      catchError(fallo),
    );
  }

  override importarCsv(texto: string): Observable<ResultadoImportacion> {
    return this.#http.post<ResumenImportacion>(`${BASE}/jugadores/importar-csv`, { texto }, OPCIONES_SIN_AVISO).pipe(
      map((r): ResultadoImportacion => ({ ok: true, ...r })),
      catchError(fallo),
    );
  }

  override hayRondas(): Observable<boolean> {
    return this.#http.get<{ hayRondas: boolean }>(`${BASE}/torneo/estado`).pipe(map(e => e.hayRondas));
  }

  override borrar(id: string): Observable<ResultadoBorrado> {
    return this.#http.delete<void>(`${BASE}/jugadores/${encodeURIComponent(id)}`, OPCIONES_SIN_AVISO).pipe(
      map((): ResultadoBorrado => ({ ok: true })),
      catchError(fallo),
    );
  }

  override marcarBaja(id: string, baja: boolean): Observable<void> {
    return this.#http.put<void>(`${BASE}/jugadores/${encodeURIComponent(id)}/baja`, { baja }).pipe(map(() => undefined));
  }
}
