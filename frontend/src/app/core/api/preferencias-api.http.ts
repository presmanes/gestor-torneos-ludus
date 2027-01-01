import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { Preferencias } from '../models/preferencias';
import { PreferenciasApi, ResultadoPreferencias } from './preferencias-api';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';

const URL = '/api/v1/torneo/preferencias';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';

/** Mensaje del servidor si es un 400 con el cuerpo `{error:{mensaje}}`; si no (red, 5xx, proxy…), uno genérico. */
function mensajeDe(e: unknown): string {
  if (e instanceof HttpErrorResponse && e.status === 400) {
    const mensaje: unknown = e.error?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje) return mensaje;
  }
  return SIN_SERVIDOR;
}

@Injectable()
export class PreferenciasApiHttp extends PreferenciasApi {
  readonly #http = inject(HttpClient);

  override cargar(): Observable<Preferencias> {
    return this.#http.get<Preferencias>(URL, OPCIONES_SIN_AVISO);
  }

  override guardar(preferencias: Preferencias): Observable<ResultadoPreferencias> {
    return this.#http.put<Preferencias>(URL, preferencias, OPCIONES_SIN_AVISO).pipe(
      map((p): ResultadoPreferencias => ({ ok: true, preferencias: p })),
      catchError(e => of<ResultadoPreferencias>({ ok: false, error: mensajeDe(e) })),
    );
  }
}
